<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { 
    Room, 
    RoomEvent, 
    RemoteParticipant, 
    RemoteTrack, 
    RemoteTrackPublication, 
    Track,
    createLocalAudioTrack,
    LocalAudioTrack
  } from 'livekit-client';
  import { socketStore } from '../core/socket';

  let { channelId = '', channelName = '' } = $props();

  let room = $state<Room | null>(null);
  let participants = $state<RemoteParticipant[]>([]);
  let connected = $state(false);
  let activeSpeakerSids = $state<Set<string>>(new Set());
  let error = $state('');

  // Professional Controls State
  let isMuted = $state(false);
  let isDeafened = $state(false);
  let studioMode = $state(false);
  let remoteVolumes = $state<Record<string, number>>({}); // sid -> 0.0 to 1.0

  let localAudioTrack: LocalAudioTrack | null = null;
  let isLocallySpeaking = $state(false);

  async function toggleMute() {
    if (!room?.localParticipant) return;
    isMuted = !isMuted;
    await room.localParticipant.setMicrophoneEnabled(!isMuted);
  }

  function toggleDeafen() {
    isDeafened = !isDeafened;
    if (room) {
      participants.forEach(p => {
        p.getTrackPublications().forEach(pub => {
          if (pub.track?.kind === Track.Kind.Audio) {
            if (isDeafened) (pub.track as any).detach();
            else (pub.track as any).attach();
          }
        });
      });
    }
  }

  async function toggleStudioMode() {
    studioMode = !studioMode;
    if (connected) {
      // Re-publish with new settings
      if (localAudioTrack) {
        await room?.localParticipant.unpublishTrack(localAudioTrack);
        localAudioTrack.stop();
      }
      await publishAudio();
    }
  }

  async function publishAudio() {
    if (!room) return;
    
    // Standard processing for most users, RAW for Studio Mode
    localAudioTrack = await createLocalAudioTrack({
      echoCancellation: !studioMode,
      noiseSuppression: !studioMode,
      autoGainControl: !studioMode,
      channelCount: studioMode ? 2 : 1, 
    });

    await room.localParticipant.publishTrack(localAudioTrack);
    if (isMuted) await room.localParticipant.setMicrophoneEnabled(false);
  }

  function setRemoteVolume(sid: string, volume: number) {
    remoteVolumes[sid] = volume;
    const p = participants.find(part => part.sid === sid);
    if (p) {
      p.getTrackPublications().forEach(pub => {
        if (pub.track?.kind === Track.Kind.Audio) {
          (pub.track as any).setVolume(volume);
        }
      });
    }
  }

  async function connect() {
    try {
      const resp = await fetch(`/api/voice/token?channelId=${channelId}`);
      if (!resp.ok) throw new Error('Failed to get token');
      const { token } = await resp.json();

      room = new Room({
        adaptiveStream: true,
        dynacast: true,
        publishDefaults: {
          audioBitrate: studioMode ? 510000 : 128000,
          red: !studioMode, 
        }
      });

      room.on(RoomEvent.ParticipantConnected, (p) => {
        participants = [...participants, p];
      });

      room.on(RoomEvent.ParticipantDisconnected, (p) => {
        participants = participants.filter((part) => part.sid !== p.sid);
        activeSpeakerSids.delete(p.sid);
        activeSpeakerSids = new Set(activeSpeakerSids);
      });

      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const sids = new Set(speakers.map(s => s.sid));
        activeSpeakerSids = sids;
        
        // Broadcast local speaking status to the sidebar
        const currentlySpeaking = room?.localParticipant ? sids.has(room.localParticipant.sid) : false;
        if (currentlySpeaking !== isLocallySpeaking) {
          isLocallySpeaking = currentlySpeaking;
          socketStore.send({ type: 'voice_speaking', isSpeaking: isLocallySpeaking });
        }
      });

      room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind === Track.Kind.Audio) {
          if (!isDeafened) track.attach();
          // Apply custom volume if set
          if (remoteVolumes[participant.sid] !== undefined) {
             (track as any).setVolume(remoteVolumes[participant.sid]);
          }
        }
      });

      const url = `wss://voice.sharko.icu`;
      await room.connect(url, token);
      connected = true;

      socketStore.send({ type: 'voice_enter', channelId });
      await publishAudio();
      
      participants = Array.from(room.remoteParticipants.values());
    } catch (e: any) {
      console.error(e);
      error = e.message;
    }
  }

  onDestroy(() => {
    socketStore.send({ type: 'voice_exit' });
    room?.disconnect();
  });
</script>

<div style="flex: 1; display: flex; flex-direction: column; background: #313338;">
  <div style="height: 48px; padding: 0 16px; display: flex; align-items: center; border-bottom: 1px solid #1f2124; justify-content: space-between;">
    <div style="display: flex; align-items: center; gap: 8px;">
      <span style="color: #949ba4; font-size: 20px;">🔊</span>
      <span style="font-weight: 600; font-size: 15px; color: #f2f3f5;">{channelName}</span>
    </div>
    
    <div style="display: flex; gap: 12px; align-items: center;">
      <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #949ba4; cursor: pointer;">
        <input type="checkbox" checked={studioMode} onchange={toggleStudioMode} />
        Studio Mode (HQ)
      </label>
    </div>
  </div>

  <div style="flex: 1; padding: 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; overflow-y: auto;">
    {#if !connected}
      <div style="text-align: center; color: #949ba4;">
        <h2 style="color: #f2f3f5; margin-bottom: 8px;">Bereit beizutreten?</h2>
        <p style="margin-bottom: 24px;">Klicke auf den Button, um den Sprach-Chat zu starten.</p>
        <button 
          onclick={connect}
          style="background: #23a559; color: white; border: none; padding: 12px 24px; border-radius: 4px; font-weight: 600; cursor: pointer; font-size: 16px;"
        >
          Kanal beitreten
        </button>
      </div>
    {:else}
      <div style="width: 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 140px)); gap: 24px; align-content: flex-start; justify-content: center;">
        <!-- Local Participant -->
        <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
          <div style="
            width: 80px; height: 80px; border-radius: 50%; background: #5865f2;
            display: flex; align-items: center; justify-content: center;
            border: 2px solid {room?.localParticipant && activeSpeakerSids.has(room.localParticipant.sid) ? '#23a559' : '#313338'};
            transition: all 0.15s ease-in-out;
            box-shadow: {room?.localParticipant && activeSpeakerSids.has(room.localParticipant.sid) ? '0 0 12px #23a559' : 'none'};
            position: relative;
          ">
            <span style="font-size: 32px; font-weight: 600; color: white;">YOU</span>
            {#if isMuted}
              <div style="position: absolute; bottom: 0; right: 0; background: #f23f43; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid #313338;">
                <span style="font-size: 12px;">🎙️❌</span>
              </div>
            {/if}
          </div>
          <span style="font-size: 14px; color: #f2f3f5;">Du</span>
        </div>
 
        <!-- Remote Participants -->
        {#each participants as p}
          <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
            <div style="
              width: 80px; height: 80px; border-radius: 50%; background: #4e5058;
              display: flex; align-items: center; justify-content: center;
              border: 2px solid {activeSpeakerSids.has(p.sid) ? '#23a559' : '#313338'};
              transition: all 0.15s ease-in-out;
              box-shadow: {activeSpeakerSids.has(p.sid) ? '0 0 12px #23a559' : 'none'};
            ">
              <span style="font-size: 32px; font-weight: 600; color: white;">{p.identity.charAt(0).toUpperCase()}</span>
            </div>
            <span style="font-size: 14px; color: #f2f3f5; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">{p.name || p.identity}</span>
            
            <input 
              type="range" min="0" max="1" step="0.1" 
              value={remoteVolumes[p.sid] ?? 1} 
              oninput={(e) => setRemoteVolume(p.sid, parseFloat(e.currentTarget.value))}
              style="width: 60px; height: 4px; cursor: pointer;"
              title="Lautstärke anpassen"
            />
          </div>
        {/each}
      </div>
    {/if}

    {#if error}
      <div style="padding: 16px; background: #f23f43; color: white; border-radius: 4px; margin-top: 16px;">
        Fehler beim Verbinden: {error}
      </div>
    {/if}
  </div>

  {#if connected}
    <div style="padding: 16px 24px; background: #232428; display: flex; justify-content: space-between; align-items: center;">
      <div style="display: flex; gap: 8px;">
        <button 
          onclick={toggleMute}
          style="background: {isMuted ? '#f23f43' : '#4e5058'}; color: white; border: none; padding: 10px 16px; border-radius: 4px; font-weight: 500; cursor: pointer; display: flex; align-items: center; gap: 8px;"
        >
          {isMuted ? '🎙️ Unmute' : '🎙️ Mute'}
        </button>
        <button 
          onclick={toggleDeafen}
          style="background: {isDeafened ? '#f23f43' : '#4e5058'}; color: white; border: none; padding: 10px 16px; border-radius: 4px; font-weight: 500; cursor: pointer; display: flex; align-items: center; gap: 8px;"
        >
          {isDeafened ? '🎧 Undeafen' : '🎧 Deafen'}
        </button>
      </div>

      <button 
        onclick={() => { room?.disconnect(); connected = false; }}
        style="background: #f23f43; color: white; border: none; padding: 10px 24px; border-radius: 4px; font-weight: 600; cursor: pointer;"
      >
        Anruf beenden
      </button>
    </div>
  {/if}
</div>
v>
