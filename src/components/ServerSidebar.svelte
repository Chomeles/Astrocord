<script lang="ts">
  interface Server {
    id: string;
    name: string;
    iconText: string;
  }

  let { servers = [], activeServerId = '', onSelect }: {
    servers: Server[];
    activeServerId: string;
    onSelect?: (id: string) => void;
  } = $props();

  let showModal = $state(false);
  let newName = $state('');
  let newIcon = $state('');
  let creating = $state(false);

  async function createServer(e: Event) {
    e.preventDefault();
    if (!newName || creating) return;
    creating = true;
    try {
      const res = await fetch('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, iconText: newIcon || newName.charAt(0).toUpperCase() }),
      });
      if (res.ok) {
        const data = await res.json();
        showModal = false;
        newName = '';
        newIcon = '';
        window.location.href = `/app/${data.id}/${data.firstChannelId}`;
      }
    } catch (err) {
      console.error(err);
    } finally {
      creating = false;
    }
  }
</script>

<nav style="
  width: 72px;
  min-width: 72px;
  background: var(--color-bg-primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 0;
  gap: 8px;
  overflow-y: auto;
">
  {#each servers as server}
    <a
      href="/app/{server.id}"
      style="
        width: 48px;
        height: 48px;
        border-radius: {activeServerId === server.id ? '16px' : '50%'};
        background: {activeServerId === server.id ? 'var(--color-bg-accent)' : 'var(--color-bg-tertiary)'};
        color: var(--color-text-primary);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 600;
        font-size: 18px;
        text-decoration: none;
        transition: border-radius 0.15s ease, background 0.15s ease;
        cursor: pointer;
        position: relative;
      "
      title={server.name}
    >
      {server.iconText}
    </a>
  {/each}

  <!-- Separator -->
  <div style="width: 32px; height: 2px; background: var(--color-divider); border-radius: 1px; margin: 4px 0;"></div>

  <!-- Add Server -->
  <button
    onclick={() => showModal = true}
    style="
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: var(--color-bg-tertiary);
      color: var(--color-bg-positive);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      font-weight: 300;
      border: none;
      cursor: pointer;
      transition: border-radius 0.15s ease, background 0.15s ease, color 0.15s ease;
    "
    title="Server erstellen"
  >
    +
  </button>
</nav>

<!-- Create Server Modal -->
{#if showModal}
  <div style="
    position: fixed; inset: 0; background: rgba(0,0,0,0.85);
    display: flex; align-items: center; justify-content: center; z-index: 2000;
    backdrop-filter: blur(4px);
  ">
    <div style="
      background: var(--color-bg-primary); padding: 32px; border-radius: 8px;
      width: 100%; max-width: 440px; box-shadow: 0 8px 16px rgba(0,0,0,0.4);
      text-align: center;
    ">
      <h2 style="margin: 0 0 8px 0; color: #f2f3f5; font-size: 24px; font-weight: 700;">Deinen Server personalisieren</h2>
      <p style="color: #b5bac1; font-size: 16px; margin-bottom: 24px;">Gib deinem Server einen Namen und ein Kürzel. Du kannst das später jederzeit ändern.</p>
      
      <form onsubmit={createServer} style="text-align: left;">
        <label style="display: block; font-size: 12px; font-weight: 700; color: #b5bac1; text-transform: uppercase; margin-bottom: 8px;">
          Servername
        </label>
        <input 
          type="text" 
          bind:value={newName} 
          placeholder="Mein coolster Server" 
          autofocus
          required
          style="
            width: 100%; padding: 12px; background: #1e1f22; border: none;
            color: white; border-radius: 3px; font-size: 15px; outline: none; box-sizing: border-box;
            margin-bottom: 16px;
          "
        />

        <label style="display: block; font-size: 12px; font-weight: 700; color: #b5bac1; text-transform: uppercase; margin-bottom: 8px;">
          Server-Kürzel (z.B. MS)
        </label>
        <input 
          type="text" 
          bind:value={newIcon} 
          placeholder={newName.charAt(0).toUpperCase() || 'S'} 
          maxlength="3"
          style="
            width: 80px; padding: 12px; background: #1e1f22; border: none;
            color: white; border-radius: 3px; font-size: 15px; outline: none; box-sizing: border-box;
            text-align: center;
          "
        />

        <div style="margin-top: 32px; display: flex; justify-content: flex-end; gap: 12px; align-items: center;">
          <button type="button" onclick={() => showModal = false} style="background: none; border: none; color: white; cursor: pointer; font-size: 14px; font-weight: 500;">Abbrechen</button>
          <button 
            type="submit" 
            disabled={creating || !newName}
            style="
              background: #5865f2; color: white; border: none; padding: 12px 24px; 
              border-radius: 3px; cursor: pointer; font-size: 14px; font-weight: 600;
              transition: background 0.2s;
            "
          >
            {creating ? 'Wird erstellt...' : 'Server erstellen'}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
