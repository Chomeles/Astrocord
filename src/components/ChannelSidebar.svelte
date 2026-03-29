<script lang="ts">
  interface Channel {
    id: string;
    name: string;
    type: string;
    isUnread?: boolean;
  }

  let { 
    serverName = '', 
    serverId = '',
    channels = [], 
    activeChannelId = '',
    username = '',
    userId = '',
    isOwner = false,
    isAdmin = false,
  }: {
    serverName: string;
    serverId: string;
    channels: Channel[];
    activeChannelId: string;
    username: string;
    userId: string;
    isOwner?: boolean;
    isAdmin?: boolean;
  } = $props();

  async function deleteServer() {
    if (!confirm('Bist du sicher, dass du den GESAMTEN SERVER löschen möchtest? Dies kann nicht rückgängig gemacht werden.')) return;
    try {
      const res = await fetch(`/api/servers/${serverId}`, { method: 'DELETE' });
      if (res.ok) {
        window.location.href = '/app';
      } else {
        alert('Fehler beim Löschen des Servers.');
      }
    } catch (err) {
      console.error(err);
    }
  }

  import { presenceStore } from '../core/presence.svelte';
  import { onMount } from 'svelte';

  let showModal = $state(false);
  let newChannelName = $state('');
  let newChannelType = $state('text' as 'text' | 'voice');
  let creating = $state(false);

  onMount(() => {
    // Initialize unread store from props
    channels.forEach(c => {
      if (c.isUnread) presenceStore.handleMessageAlert(c.id, activeChannelId);
    });
    // Mark current as read
    if (activeChannelId) presenceStore.markRead(activeChannelId);
  });

  // Watch for channel changes and mark read
  $effect(() => {
    if (activeChannelId) presenceStore.markRead(activeChannelId);
  });

  async function deleteChannel(id: string) {
    if (!confirm('Bist du sicher, dass du diesen Kanal löschen möchtest?')) return;
    try {
      const res = await fetch(`/api/channels/${id}`, { method: 'DELETE' });
      if (res.ok) {
        window.location.href = `/app/${serverId}`;
      } else {
        alert('Fehler beim Löschen des Kanals.');
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function createChannel(e: Event) {
    e.preventDefault();
    if (!newChannelName || creating) return;
    creating = true;
    try {
      const res = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newChannelName, type: newChannelType, serverId }),
      });
      if (res.ok) {
        showModal = false;
        newChannelName = '';
        window.location.reload(); 
      }
    } catch (err) {
      console.error(err);
    } finally {
      creating = false;
    }
  }
</script>

<aside style="
  width: 240px;
  min-width: 240px;
  background: var(--color-bg-secondary);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
">
  <!-- Server name header -->
  <div style="
    height: 48px;
    padding: 0 16px;
    display: flex;
    align-items: center;
    font-weight: 600;
    font-size: 15px;
    color: var(--color-text-primary);
    border-bottom: 1px solid var(--color-border);
  ">
    <span class="truncate-text" style="flex: 1;">{serverName}</span>
    {#if isOwner}
      <button 
        onclick={deleteServer}
        style="background: none; border: none; font-size: 14px; color: var(--color-text-muted); cursor: pointer; padding: 4px;"
        title="Server löschen"
        class="delete-btn-server"
      >🗑️</button>
    {/if}
  </div>

  <!-- Channel list -->
  <div style="flex: 1; overflow-y: auto; padding: 8px 8px;">
    <!-- Text Channels -->
    <div style="
      padding: 6px 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      color: var(--color-text-muted);
    ">
      <span>Textkanäle</span>
      <button 
        onclick={() => { newChannelType = 'text'; showModal = true; }}
        style="background: none; border: none; color: inherit; cursor: pointer; font-size: 18px; line-height: 1; padding: 0 4px;"
        title="Kanal erstellen"
      >+</button>
    </div>

    {#each channels.filter(c => c.type === 'text') as channel}
      <a
        href="/app/{serverId}/{channel.id}"
        style="
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 8px;
          margin: 1px 0;
          border-radius: 4px;
          color: {activeChannelId === channel.id ? 'var(--color-text-primary)' : 'var(--color-text-muted)'};
          background: {activeChannelId === channel.id ? 'var(--color-bg-active)' : 'transparent'};
          text-decoration: none;
          font-size: 15px;
          font-weight: {activeChannelId === channel.id ? '500' : '400'};
        "
      >
        <span style="font-size: 18px; opacity: 0.6;">#</span>
        <span class="truncate-text" style="flex: 1;">{channel.name}</span>
        {#if presenceStore.unreadChannels.has(channel.id) && activeChannelId !== channel.id}
          <div style="
            width: 8px; height: 8px; background: white; 
            border-radius: 50%; margin-left: auto; flex-shrink: 0;
            box-shadow: 0 0 4px rgba(255,255,255,0.4);
          "></div>
        {/if}
        <button 
          onclick={(e) => { e.preventDefault(); e.stopPropagation(); deleteChannel(channel.id); }}
          style="background: none; border: none; font-size: 14px; color: var(--color-text-muted); cursor: pointer; padding: 2px; display: flex; opacity: 0; transition: opacity 0.2s;"
          class="delete-btn"
          title="Kanal löschen"
        >🗑️</button>
      </a>
    {/each}

    <!-- Voice Channels -->
    <div style="
      padding: 6px 8px;
      margin-top: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      color: var(--color-text-muted);
    ">
      <span>Sprachkanäle</span>
      <button 
        onclick={() => { newChannelType = 'voice'; showModal = true; }}
        style="background: none; border: none; color: inherit; cursor: pointer; font-size: 18px; line-height: 1; padding: 0 4px;"
        title="Kanal erstellen"
      >+</button>
    </div>

    {#each channels.filter(c => c.type === 'voice') as channel}
      <div style="margin-bottom: 2px;">
        <a
          href="/app/{serverId}/{channel.id}"
          style="
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 6px 8px;
            border-radius: 4px;
            color: {activeChannelId === channel.id ? 'var(--color-text-primary)' : 'var(--color-text-muted)'};
            background: {activeChannelId === channel.id ? 'var(--color-bg-active)' : 'transparent'};
            text-decoration: none;
            font-size: 15px;
            font-weight: {activeChannelId === channel.id ? '500' : '400'};
          "
        >
          <span style="font-size: 16px; opacity: 0.6;">🔊</span>
          <span class="truncate-text" style="flex: 1;">{channel.name}</span>
          <button 
            onclick={(e) => { e.preventDefault(); e.stopPropagation(); deleteChannel(channel.id); }}
            style="background: none; border: none; font-size: 14px; color: var(--color-text-muted); cursor: pointer; padding: 2px; display: flex; opacity: 0; transition: opacity 0.2s;"
            class="delete-btn"
            title="Kanal löschen"
          >🗑️</button>
        </a>

        <!-- Voice Participants List -->
        {#if presenceStore.voiceParticipants.has(channel.id)}
          <div style="padding-left: 32px; display: flex; flex-direction: column; gap: 4px; margin: 4px 0 8px 0;">
            {#each presenceStore.voiceParticipants.get(channel.id) || [] as participant}
              <div style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--color-text-secondary);">
                <div style="
                  width: 20px; height: 20px; border-radius: 50%; 
                  background: var(--color-bg-accent); display: flex; 
                  align-items: center; justify-content: center; 
                  font-size: 10px; font-weight: 700; color: white;
                  border: 2px solid {presenceStore.speakingUsers.has(participant.userId) ? '#23a559' : 'transparent'};
                  box-shadow: {presenceStore.speakingUsers.has(participant.userId) ? '0 0 4px #23a559' : 'none'};
                  transition: all 0.15s ease-in-out;
                ">
                  {participant.username.charAt(0).toUpperCase()}
                </div>
                <span class="truncate-text">{participant.username}</span>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/each}
  </div>

  <!-- Create Channel Modal -->
  {#if showModal}
    <div style="
      position: fixed; inset: 0; background: rgba(0,0,0,0.8);
      display: flex; align-items: center; justify-content: center; z-index: 1000;
    ">
      <div style="
        background: var(--color-bg-primary); padding: 24px; border-radius: 4px;
        width: 100%; max-width: 440px; box-shadow: 0 8px 16px rgba(0,0,0,0.24);
      ">
        <h2 style="margin: 0 0 16px 0; color: #f2f3f5; font-size: 20px;">Kanal erstellen</h2>
        <form onsubmit={createChannel}>
          <label style="display: block; font-size: 12px; font-weight: 700; color: #b5bac1; text-transform: uppercase; margin-bottom: 8px;">
            Kanalname
          </label>
          <input 
            type="text" 
            bind:value={newChannelName} 
            placeholder="neuer-kanal" 
            autofocus
            style="
              width: 100%; padding: 10px; background: #1e1f22; border: none;
              color: white; border-radius: 3px; font-size: 15px; outline: none; box-sizing: border-box;
            "
          />
          <div style="margin-top: 16px; padding: 16px; background: #2b2d31; display: flex; justify-content: flex-end; gap: 12px; border-radius: 4px;">
            <button type="button" onclick={() => showModal = false} style="background: none; border: none; color: white; cursor: pointer; font-size: 14px;">Abbrechen</button>
            <button 
              type="submit" 
              disabled={creating}
              style="background: #5865f2; color: white; border: none; padding: 8px 16px; border-radius: 3px; cursor: pointer; font-size: 14px; font-weight: 500;"
            >
              {creating ? 'Erstellt...' : 'Kanal erstellen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  {/if}

  <!-- User bar -->
  <div style="
    height: 52px;
    padding: 0 8px;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--color-bg-primary);
  ">
    <div style="
      width: 32px; height: 32px; border-radius: 50%;
      background: var(--color-bg-accent); display: flex;
      align-items: center; justify-content: center;
      font-size: 14px; font-weight: 600; flex-shrink: 0;
    ">
      {username.charAt(0).toUpperCase()}
    </div>
    <div style="flex: 1; min-width: 0;">
      <div style="font-size: 13px; font-weight: 600; line-height: 1.2;">{username}</div>
      <div style="font-size: 11px; color: var(--color-text-muted); line-height: 1.2; display: flex; align-items: center; gap: 4px;">
        <div style="width: 8px; height: 8px; border-radius: 50%; background: #23a55a;"></div>
        Online
      </div>
    </div>
    
    <div style="display: flex; align-items: center; gap: 4px;">
      {#if isAdmin}
        <a 
          href="/admin" 
          style="color: #5865f2; text-decoration: none; font-size: 18px; padding: 4px; display: flex;" 
          title="Admin Panel"
        >
          🛡️
        </a>
      {/if}
      <a 
        href="/app/settings" 
        style="color: var(--color-text-muted); text-decoration: none; font-size: 18px; padding: 4px; display: flex;" 
        title="Einstellungen"
      >
        ⚙️
      </a>
      <form method="POST" action="/api/auth/logout" style="display: flex;">
        <button type="submit" style="background: none; border: none; color: var(--color-text-muted); cursor: pointer; font-size: 16px; padding: 4px; display: flex;" title="Abmelden">⏻</button>
      </form>
    </div>
  </div>
</aside>

<style>
  .truncate-text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  
  a:hover .delete-btn {
    opacity: 1 !important;
  }
  
  .delete-btn:hover {
    color: #ff4747 !important;
  }
</style>
