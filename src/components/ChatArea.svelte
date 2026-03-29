<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { marked } from 'marked';
  import DOMPurify from 'dompurify';
  import { presenceStore } from '../core/presence.svelte';
  import { socketStore } from '../core/socket';
  import { toastStore } from '../core/toasts.svelte';

  interface Message {
    id: string;
    content: string;
    authorId: string;
    authorName: string;
    createdAt: string;
    editedAt?: string | null;
  }

  let { channelId = '', channelName = '', initialMessages = [], currUserId = '', userRole = '' } = $props();

  let typingUsers = $state<Set<string>>(new Set());
  let typingTimeout: any = null;

  let messages = $state<Message[]>(initialMessages);
  let newMessage = $state('');
  let chatContainer = $state<HTMLDivElement | null>(null);
  let topSentinel = $state<HTMLDivElement | null>(null);
  let sending = $state(false);
  let loadingMore = $state(false);
  let uploading = $state(false);
  let hasMore = $state(initialMessages.length >= 50);
  let fileInput = $state<HTMLInputElement | null>(null);

  marked.setOptions({ gfm: true, breaks: true });

  function renderMarkdown(content: string) {
    const rawHtml = marked.parse(content) as string;
    return DOMPurify.sanitize(rawHtml);
  }

  function extractImages(content: string) {
    const regex = /(https?:\/\/.*\.(?:png|jpg|jpeg|gif|webp))/gi;
    return content.match(regex) || [];
  }

  function scrollToBottom() {
    if (chatContainer) chatContainer.scrollTop = chatContainer.scrollHeight;
  }

  function handleWsEvent(event: any) {
    const data = event.detail;
    if (data.type === 'message') {
      if (!messages.find(m => m.id === data.id)) {
        const wasAtBottom = chatContainer && (chatContainer.scrollHeight - chatContainer.scrollTop - chatContainer.clientHeight < 100);
        messages = [...messages, data];
        if (wasAtBottom) setTimeout(scrollToBottom, 50);
      }
    }
    if (data.type === 'message_update') {
      const idx = messages.findIndex(m => m.id === data.id);
      if (idx !== -1) {
        messages[idx] = { ...messages[idx], ...data };
        messages = [...messages];
      }
    }
    if (data.type === 'message_delete') {
      messages = messages.filter(m => m.id !== data.id);
    }
    if (data.type === 'typing' && data.authorId !== currUserId) {
      if (data.isTyping) typingUsers.add(data.authorName);
      else typingUsers.delete(data.authorName);
      typingUsers = new Set(typingUsers);
    }
  }

  async function loadMore() {
    if (loadingMore || !hasMore || messages.length === 0) return;
    loadingMore = true;
    const oldestMessage = messages[0];
    const prevHeight = chatContainer?.scrollHeight || 0;

    try {
      const res = await fetch(`/api/messages/${channelId}?before=${oldestMessage.createdAt}&limit=50`);
      if (res.ok) {
        const olderMessages = await res.json();
        if (olderMessages.length < 50) hasMore = false;
        messages = [...olderMessages, ...messages];
        await tick();
        if (chatContainer) chatContainer.scrollTop = chatContainer.scrollHeight - prevHeight;
      }
    } catch (err) { console.error(err); } finally { loadingMore = false; }
  }

  onMount(() => {
    scrollToBottom();
    // Mark channel as read globally
    presenceStore.markRead(channelId);
    
    window.addEventListener('astrocord:ws', handleWsEvent);
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) loadMore();
    }, { root: chatContainer, threshold: 0.1 });
    if (topSentinel) observer.observe(topSentinel);
    return () => {
      window.removeEventListener('astrocord:ws', handleWsEvent);
      observer.disconnect();
    };
  });

  let isTyping = false;
  function sendTypingStatus(status: boolean) {
    if (isTyping === status) return;
    isTyping = status;
    socketStore.send({ type: 'typing', isTyping });
  }

  async function handleFileUpload(e: Event) {
    const target = e.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    uploading = true;
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const { url } = await res.json();
        newMessage = (newMessage + ' ' + url).trim();
      } else {
        const error = await res.text();
        toastStore.add(`Upload fehlgeschlagen: ${error}`, 'error');
      }
    } catch (err) {
      toastStore.add('Fehler beim Upload.', 'error');
    } finally {
      uploading = false;
      if (fileInput) fileInput.value = '';
    }
  }

  async function sendMessage(e: Event) {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content || sending) return;
    sending = true;
    
    // Stop typing immediately
    if (typingTimeout) clearTimeout(typingTimeout);
    sendTypingStatus(false);

    try {
      const res = await fetch(`/api/messages/${channelId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': window.location.origin, 
        },
        body: JSON.stringify({ content }),
      });
      
      if (res.ok) {
        const msg = await res.json();
        // Optimistic check (though WS will likely handle this too)
        if (!messages.find(m => m.id === msg.id)) {
          messages = [...messages, msg];
          setTimeout(scrollToBottom, 50);
        }
        newMessage = '';
      }
    } catch (err) { toastStore.add('Fehler beim Senden.', 'error'); } finally { sending = false; }
  }

  async function deleteMessage(id: string) {
    if (!confirm('Löschen?')) return;
    try {
      const res = await fetch(`/api/messages/${id}`, { method: 'DELETE' });
      if (res.ok) messages = messages.filter(m => m.id !== id);
    } catch (e) { toastStore.add('Fehler beim Löschen.', 'error'); }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { 
      e.preventDefault(); 
      sendMessage(e); 
    } else {
      sendTypingStatus(true);
      if (typingTimeout) clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => {
        sendTypingStatus(false);
      }, 3000);
    }
  }

  function formatTime(dateStr: string) {
    const d = new Date(dateStr);
    const now = new Date();
    const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return `Heute um ${time}`;
    return `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${time}`;
  }

  function shouldShowHeader(idx: number): boolean {
    if (idx === 0) return true;
    const prev = messages[idx - 1];
    const curr = messages[idx];
    return (prev.authorId !== curr.authorId) || ((new Date(curr.createdAt).getTime() - new Date(prev.createdAt).getTime()) > 300000);
  }
</script>

<main style="flex: 1; display: flex; flex-direction: column; background: var(--color-bg-chat); min-width: 0;">
  <div style="height: 48px; padding: 0 16px; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid var(--color-border); flex-shrink: 0;">
    <span style="color: var(--color-text-muted); font-size: 20px;">#</span>
    <span style="font-weight: 600; font-size: 15px;">{channelName}</span>
  </div>

  <div bind:this={chatContainer} style="flex: 1; overflow-y: auto; padding: 16px 0; scroll-behavior: auto;">
    <div bind:this={topSentinel} style="height: 1px;"></div>
    
    {#if loadingMore}
      <!-- Loading Skeletons -->
      {#each Array(3) as _}
        <div style="padding: 12px 16px 12px 72px; position: relative;">
          <div style="position: absolute; left: 16px; top: 12px; width: 40px; height: 40px; border-radius: 50%; background: var(--color-bg-input); animation: pulse 1.5s infinite;"></div>
          <div style="height: 14px; width: 100px; background: var(--color-bg-input); border-radius: 4px; margin-bottom: 8px; animation: pulse 1.5s infinite;"></div>
          <div style="height: 12px; width: 200px; background: var(--color-bg-input); border-radius: 4px; animation: pulse 1.5s infinite;"></div>
        </div>
      {/each}
    {/if}

    {#each messages as message, i}
      <div class="message-row" style="padding: {shouldShowHeader(i) ? '12px 16px 2px 72px' : '1px 16px 1px 72px'}; position: relative; content-visibility: auto; contain-intrinsic-size: 0 40px;">
        {#if shouldShowHeader(i)}
          <div style="position: absolute; left: 16px; top: 12px; width: 40px; height: 40px; border-radius: 50%; background: var(--color-bg-accent); display: flex; align-items: center; justify-content: center; font-weight: 600; color: white;">
            {message.authorName.charAt(0).toUpperCase()}
          </div>
          <div style="display: flex; align-items: baseline; gap: 8px;">
            <span style="font-weight: 600; font-size: 15px; color: var(--color-text-primary);">{message.authorName}</span>
            <span style="font-size: 12px; color: var(--color-text-muted);">{formatTime(message.createdAt)}</span>
          </div>
        {/if}

        <div class="message-actions" style="position: absolute; right: 16px; top: -10px; background: var(--color-bg-secondary); border: 1px solid var(--color-border); border-radius: 4px; display: none; gap: 4px; padding: 2px; z-index: 10;">
          {#if message.authorId === currUserId || userRole === 'admin'}
            <button onclick={() => deleteMessage(message.id)} title="Löschen" style="background: none; border: none; cursor: pointer;">🗑️</button>
          {/if}
        </div>

        <div class="message-content" style="font-size: 15px; color: var(--color-text-secondary); line-height: 1.4; word-break: break-word;">
          {@html renderMarkdown(message.content)}
          
          <!-- Image Previews -->
          {#each extractImages(message.content) as imgUrl}
            <div style="margin-top: 8px; max-width: 400px; max-height: 300px; overflow: hidden; border-radius: 8px; border: 1px solid var(--color-border);">
              <img src={imgUrl} alt="Vorschau" style="width: 100%; height: auto; display: block;" onload={scrollToBottom} />
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </div>

  <div style="height: 24px; padding: 0 16px; font-size: 13px; color: var(--color-text-secondary);">
    {#if typingUsers.size > 0}
      <strong>{Array.from(typingUsers).join(', ')}</strong> {typingUsers.size === 1 ? 'schreibt...' : 'schreiben...'}
    {/if}
  </div>

  <div style="padding: 0 16px 24px 16px; flex-shrink: 0; position: relative;">
    {#if uploading}
      <div style="position: absolute; top: -40px; left: 16px; padding: 4px 12px; background: var(--color-bg-secondary); border-radius: 4px; font-size: 12px; border: 1px solid var(--color-border); display: flex; align-items: center; gap: 8px;">
        <span class="spinner"></span> Lade Datei hoch...
      </div>
    {/if}

    <form onsubmit={sendMessage} style="background: var(--color-bg-input); border-radius: 8px; display: flex; align-items: center; padding: 2px 16px; gap: 12px;">
      <input type="file" bind:this={fileInput} onchange={handleFileUpload} style="display: none;" />
      
      <button type="button" onclick={() => fileInput?.click()} title="Datei anhängen" style="background: none; border: none; cursor: pointer; font-size: 20px; color: var(--color-text-muted); padding: 4px;">
        📎
      </button>

      <input type="text" bind:value={newMessage} onkeydown={handleKeydown} placeholder="Nachricht an #{channelName}" disabled={sending || uploading} style="flex: 1; background: none; border: none; outline: none; color: var(--color-text-primary); padding: 12px 0;" />
    </form>
  </div>
</main>

<style>
  .message-content :global(p) { margin: 4px 0; }
  .message-content :global(pre) { background: #1e1f22; padding: 8px; border-radius: 4px; overflow-x: auto; }
  .message-content :global(a) { color: var(--color-text-link); text-decoration: none; }
  .message-row:hover { background: rgba(0, 0, 0, 0.05); }
  .message-row:hover .message-actions { display: flex !important; }

  @keyframes pulse {
    0% { opacity: 1; }
    50% { opacity: 0.5; }
    100% { opacity: 1; }
  }

  .spinner {
    width: 12px;
    height: 12px;
    border: 2px solid var(--color-text-muted);
    border-top: 2px solid var(--color-text-primary);
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
</style>
