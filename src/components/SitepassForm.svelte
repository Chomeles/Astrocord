<script lang="ts">
  let password = $state('');
  let error = $state(false);

  function handleSubmit(e: Event) {
    e.preventDefault();
    if (password.trim()) {
      document.cookie = `sitepass=${password}; path=/; max-age=31536000`;
      window.location.href = '/';
    }
  }
</script>

<div style="
  width: 100%;
  max-width: 480px;
  padding: 32px;
  background: var(--color-bg-secondary, #2b2d31);
  border-radius: 4px;
">
  <div style="text-align: center; margin-bottom: 24px;">
    <h1 style="font-size: 24px; font-weight: 600; color: #f2f3f5; margin-bottom: 8px;">Astrocord</h1>
    <p style="font-size: 14px; color: #949ba4;">Gib das Site-Passwort ein um fortzufahren.</p>
  </div>

  <form onsubmit={handleSubmit} style="display: flex; flex-direction: column; gap: 20px;">
    <div>
      <input
        type="password"
        bind:value={password}
        placeholder="Passwort"
        autofocus
        style="
          width: 100%;
          padding: 10px 12px;
          background: var(--color-bg-primary, #1e1f22);
          border: {error ? '1px solid #da373c' : 'none'};
          border-radius: 3px;
          color: #f2f3f5;
          font-size: 15px;
          outline: none;
          box-sizing: border-box;
        "
      />
      {#if error}
        <p style="color: #da373c; font-size: 13px; margin-top: 8px;">Falsches Passwort</p>
      {/if}
    </div>

    <button type="submit" style="
      width: 100%; padding: 10px 16px;
      background: #5865f2; color: white;
      font-size: 15px; font-weight: 500;
      border: none; border-radius: 3px;
      cursor: pointer;
    ">
      Eintreten
    </button>
  </form>
</div>
