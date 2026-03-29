<script lang="ts">
  let { user }: { user: { id: string; username: string; avatarUrl?: string; status?: string } } = $props();

  let username = $state(user.username);
  let avatarUrl = $state(user.avatarUrl || '');
  let status = $state(user.status || '');
  let loading = $state(false);
  let message = $state('');
  let isError = $state(false);

  async function updateProfile(e: Event) {
    e.preventDefault();
    if (loading) return;
    loading = true;
    message = '';
    try {
      const res = await fetch('/api/user/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, avatarUrl, status }),
      });
      if (res.ok) {
        message = 'Profil erfolgreich aktualisiert!';
        isError = false;
        // Optionally reload to update everywhere
        setTimeout(() => window.location.reload(), 1000);
      } else {
        message = 'Fehler beim Aktualisieren des Profils.';
        isError = true;
      }
    } catch (err) {
      console.error(err);
      message = 'Ein Netzwerkfehler ist aufgetreten.';
      isError = true;
    } finally {
      loading = false;
    }
  }
</script>

<div style="max-width: 600px; width: 100%; margin: 64px auto; padding: 40px; background: var(--color-bg-secondary); border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,0.3);">
  <h1 style="font-size: 24px; font-weight: 700; margin-bottom: 24px; color: var(--color-text-primary);">Benutzerprofil</h1>
  
  <form onsubmit={updateProfile}>
    <div style="margin-bottom: 24px;">
      <label style="display: block; font-size: 12px; font-weight: 700; color: var(--color-text-muted); text-transform: uppercase; margin-bottom: 8px;">
        Benutzername
      </label>
      <input 
        type="text" 
        bind:value={username} 
        style="width: 100%; padding: 12px; background: var(--color-bg-primary); border: none; color: white; border-radius: 4px; font-size: 16px; outline: none;"
      />
    </div>

    <div style="margin-bottom: 24px;">
      <label style="display: block; font-size: 12px; font-weight: 700; color: var(--color-text-muted); text-transform: uppercase; margin-bottom: 8px;">
        Avatar-URL
      </label>
      <input 
        type="text" 
        bind:value={avatarUrl} 
        placeholder="https://..."
        style="width: 100%; padding: 12px; background: var(--color-bg-primary); border: none; color: white; border-radius: 4px; font-size: 16px; outline: none;"
      />
    </div>

    <div style="margin-bottom: 32px;">
      <label style="display: block; font-size: 12px; font-weight: 700; color: var(--color-text-muted); text-transform: uppercase; margin-bottom: 8px;">
        Status-Nachricht
      </label>
      <input 
        type="text" 
        bind:value={status} 
        placeholder="Was machst du gerade?"
        style="width: 100%; padding: 12px; background: var(--color-bg-primary); border: none; color: white; border-radius: 4px; font-size: 16px; outline: none;"
      />
    </div>

    {#if message}
      <div style="margin-bottom: 24px; padding: 12px; border-radius: 4px; background: {isError ? '#f23f43' : '#23a559'}; color: white; font-size: 14px; text-align: center;">
        {message}
      </div>
    {/if}

    <div style="display: flex; justify-content: space-between; align-items: center;">
      <a href="/app" style="color: var(--color-text-link); text-decoration: none; font-size: 14px;">← Zurück zur App</a>
      <button 
        type="submit" 
        disabled={loading}
        style="
          background: var(--color-bg-accent); 
          color: white; border: none; padding: 12px 24px; 
          border-radius: 4px; cursor: pointer; font-size: 16px; font-weight: 600;
          transition: background 0.2s;
        "
      >
        {loading ? 'Speichern...' : 'Änderungen speichern'}
      </button>
    </div>
  </form>
</div>
