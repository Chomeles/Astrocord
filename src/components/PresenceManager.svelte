<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { presenceStore } from '../core/presence.svelte';
  import { socketStore } from '../core/socket';

  let { userId = '', channelId = '' } = $props();

  let heartbeatInterval: any = null;

  function setupWebsocket() {
    if (typeof window === 'undefined') return;
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${window.location.host}`);
    socketStore.socket = socket;

    socket.onopen = () => {
      // Initial join if we are already in a channel
      if (channelId) {
        socketStore.send({ type: 'join', channelId });
      }
      
      // Start heartbeat
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      heartbeatInterval = setInterval(() => {
        socketStore.send({ type: 'heartbeat' });
      }, 30000); // 30 seconds
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'presence') {
          if (data.status === 'online') {
            presenceStore.setOnline(data.userId);
          } else {
            presenceStore.setOffline(data.userId);
          }
        }

        if (data.type === 'voice_presence') {
          presenceStore.handleVoiceUpdate(data.action, data.userId, data.username, data.channelId);
        }

        if (data.type === 'voice_speaking') {
          presenceStore.setSpeaking(data.userId, data.isSpeaking);
        }

        if (data.type === 'message_alert') {
          presenceStore.handleMessageAlert(data.channelId, channelId);
        }
        
        // Dispatch custom event for ChatArea or other components
        window.dispatchEvent(new CustomEvent('astrocord:ws', { detail: data }));
      } catch (e) {
        console.error('WS Message Parse Error:', e);
      }
    };

    socket.onclose = () => {
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      socketStore.socket = null;
      setTimeout(setupWebsocket, 2000); // Reconnect
    };
  }

  // Reactive channel switching
  $effect(() => {
    if (socketStore.socket?.readyState === WebSocket.OPEN && channelId) {
      socketStore.send({ type: 'join', channelId });
    }
  });

  onMount(() => {
    setupWebsocket();
    presenceStore.fetchInitialPresence();
  });

  onDestroy(() => {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    socketStore.socket?.close();
    socketStore.socket = null;
  });
</script>

<span style="display: none;"></span>
