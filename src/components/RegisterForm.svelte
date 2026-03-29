<script lang="ts">
  export let error = '';
</script>

<div style="
  width: 100%;
  max-width: 480px;
  padding: 32px;
  background: var(--color-bg-secondary, #2b2d31);
  border-radius: 4px;
">
  <div style="text-align: center; margin-bottom: 24px;">
    <h1 style="font-size: 24px; font-weight: 600; color: #f2f3f5; margin-bottom: 8px;">Account erstellen</h1>
    <p style="font-size: 14px; color: #949ba4;">Du brauchst einen Invite-Code.</p>
  </div>

  <form method="POST" style="display: flex; flex-direction: column; gap: 20px;">
    <div>
      <label for="inviteCode" style="
        display: block; font-size: 12px; font-weight: 700;
        text-transform: uppercase; color: #b5bac1;
        margin-bottom: 8px; letter-spacing: 0.02em;
      ">Invite Code</label>
      <input id="inviteCode" name="inviteCode" type="text" required
        placeholder="ASTRO-XXXXXX"
        style="
          width: 100%; padding: 10px 12px;
          background: var(--color-bg-primary, #1e1f22);
          border: none; border-radius: 3px;
          color: #f2f3f5; font-size: 15px; outline: none; box-sizing: border-box;
        "
      />
    </div>

    <div>
      <label for="username" style="
        display: block; font-size: 12px; font-weight: 700;
        text-transform: uppercase; color: #b5bac1;
        margin-bottom: 8px; letter-spacing: 0.02em;
      ">Benutzername</label>
      <input id="username" name="username" type="text" required minlength="3"
        style="
          width: 100%; padding: 10px 12px;
          background: var(--color-bg-primary, #1e1f22);
          border: none; border-radius: 3px;
          color: #f2f3f5; font-size: 15px; outline: none; box-sizing: border-box;
        "
      />
    </div>

    <div>
      <label for="password" style="
        display: block; font-size: 12px; font-weight: 700;
        text-transform: uppercase; color: #b5bac1;
        margin-bottom: 8px; letter-spacing: 0.02em;
      ">Passwort</label>
      <input id="password" name="password" type="password" required minlength="6"
        style="
          width: 100%; padding: 10px 12px;
          background: var(--color-bg-primary, #1e1f22);
          border: none; border-radius: 3px;
          color: #f2f3f5; font-size: 15px; outline: none; box-sizing: border-box;
        "
      />
      {#if error}
        <p style="color: #da373c; font-size: 13px; margin-top: 8px;">{error}</p>
      {/if}
    </div>

    <button type="submit" style="
      width: 100%; padding: 10px 16px;
      background: #5865f2; color: white;
      font-size: 15px; font-weight: 500;
      border: none; border-radius: 3px;
      cursor: pointer; margin-top: 4px;
    ">
      Registrieren
    </button>
  </form>

  <p style="font-size: 13px; color: #949ba4; margin-top: 16px;">
    Schon einen Account?
    <a href="/login" style="color: #00a8fc; text-decoration: none;">Anmelden</a>
  </p>
</div>
