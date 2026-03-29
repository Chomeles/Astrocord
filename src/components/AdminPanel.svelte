<script lang="ts">
  import { toastStore } from '../core/toasts.svelte';

  interface User {
    id: string;
    username: string;
    role: string;
    lastSeen: string | null;
  }

  interface Invite {
    id: string;
    code: string;
    isUsed: boolean;
    usedBy: string | null;
    createdAt: string;
  }

  interface Stats {
    totalUsers: number;
    availableInvites: number;
    activeToday: number;
  }

  let { 
    users = [], 
    invites = [], 
    stats,
    currUserId 
  }: { 
    users: User[]; 
    invites: Invite[]; 
    stats: Stats;
    currUserId: string;
  } = $props();

  let userSearch = $state('');
  let copied = $state('');
  let processing = $state(false);

  const filteredUsers = $derived(
    users.filter(u => u.username.toLowerCase().includes(userSearch.toLowerCase()))
  );

  function copyCode(code: string) {
    navigator.clipboard.writeText(code);
    copied = code;
    setTimeout(() => copied = '', 1500);
  }

  async function toggleRole(userId: string, currentRole: string) {
    if (processing) return;
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    if (!confirm(`Nutzer zum ${newRole.toUpperCase()} machen?`)) return;

    processing = true;
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      });
      if (res.ok) {
        window.location.reload();
      } else {
        toastStore.add('Fehler beim Ändern der Rolle', 'error');
      }
    } catch (e) {
      toastStore.add('Netzwerkfehler', 'error');
    } finally {
      processing = false;
    }
  }

  async function deleteUser(userId: string) {
    if (processing) return;
    if (!confirm('Bist du sicher? Alle Nachrichten und Daten dieses Nutzers werden gelöscht!')) return;

    processing = true;
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
      if (res.ok) {
        window.location.reload();
      } else {
        toastStore.add('Fehler beim Löschen', 'error');
      }
    } catch (e) {
      toastStore.add('Netzwerkfehler', 'error');
    } finally {
      processing = false;
    }
  }

  async function revokeInvite(inviteId: string) {
    if (processing) return;
    processing = true;
    try {
      const res = await fetch(`/api/admin/invites/${inviteId}`, { method: 'DELETE' });
      if (res.ok) {
        window.location.reload();
      } else {
        toastStore.add('Fehler beim Widerrufen', 'error');
      }
    } catch (e) {
      toastStore.add('Netzwerkfehler', 'error');
    } finally {
      processing = false;
    }
  }
</script>

<!-- Metrics Section -->
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 40px;">
  <div class="stat-card">
    <span class="stat-label">Mitglieder</span>
    <span class="stat-value">{stats.totalUsers}</span>
  </div>
  <div class="stat-card">
    <span class="stat-label">Heute aktiv</span>
    <span class="stat-value" style="color: #23a559;">{stats.activeToday}</span>
  </div>
  <div class="stat-card">
    <span class="stat-label">Offene Invites</span>
    <span class="stat-value" style="color: #5865f2;">{stats.availableInvites}</span>
  </div>
</div>

<!-- Users Section -->
<div style="margin-bottom: 48px;">
  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
    <h2 style="font-size: 20px; font-weight: 700; margin: 0;">Benutzer-Verwaltung</h2>
    <input 
      type="text" 
      bind:value={userSearch} 
      placeholder="Suchen..." 
      style="
        background: #1e1f22; border: 1px solid #3f4147; color: white;
        padding: 8px 16px; border-radius: 4px; font-size: 14px; outline: none; width: 240px;
      "
    />
  </div>

  <div class="glass-container">
    <table style="width: 100%; border-collapse: collapse;">
      <thead>
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
          <th class="th-cell">Benutzer</th>
          <th class="th-cell">Rolle</th>
          <th class="th-cell" style="text-align: right;">Aktionen</th>
        </tr>
      </thead>
      <tbody>
        {#each filteredUsers as user}
          <tr class="tr-row">
            <td class="td-cell">
              <div style="display: flex; align-items: center; gap: 12px;">
                <div class="avatar">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div style="font-weight: 600; color: #f2f3f5;">{user.username}</div>
                  <div style="font-size: 12px; color: #949ba4;">ID: {user.id.slice(0,8)}...</div>
                </div>
              </div>
            </td>
            <td class="td-cell">
              <span class="role-badge" style="background: {user.role === 'admin' ? 'rgba(88,101,242,0.2)' : 'rgba(78,80,88,0.3)'}; color: {user.role === 'admin' ? '#5865f2' : '#b5bac1'};">
                {user.role}
              </span>
            </td>
            <td class="td-cell" style="text-align: right;">
              {#if user.id !== currUserId}
                <div style="display: flex; justify-content: flex-end; gap: 8px;">
                  <button 
                    onclick={() => toggleRole(user.id, user.role)}
                    class="action-btn"
                    title={user.role === 'admin' ? 'Zu User degradieren' : 'Zu Admin befördern'}
                  >
                    {user.role === 'admin' ? '👤' : '🛠️'}
                  </button>
                  <button 
                    onclick={() => deleteUser(user.id)}
                    class="action-btn" 
                    style="color: #da373c; border-color: rgba(218,55,60,0.2);"
                    title="Löschen"
                  >
                    🗑️
                  </button>
                </div>
              {:else}
                <span style="font-size: 12px; color: #949ba4; font-style: italic;">Du</span>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<!-- Invites Section -->
<div>
  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
    <h2 style="font-size: 20px; font-weight: 700; margin: 0;">Einladungen</h2>
    <form method="POST">
      <input type="hidden" name="action" value="generate_invite" />
      <button type="submit" class="primary-btn">+ Neuer Code</button>
    </form>
  </div>

  <div class="glass-container">
    <table style="width: 100%; border-collapse: collapse;">
      <thead>
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
          <th class="th-cell">Code</th>
          <th class="th-cell">Status</th>
          <th class="th-cell" style="text-align: right;">Aktion</th>
        </tr>
      </thead>
      <tbody>
        {#each invites as invite}
          <tr class="tr-row">
            <td class="td-cell" style="font-family: 'JetBrains Mono', monospace; font-size: 15px; letter-spacing: 0.1em; color: #f2f3f5;">
              {invite.code}
            </td>
            <td class="td-cell">
              {#if invite.isUsed}
                <span style="color: #949ba4; font-size: 13px;">Benutzt</span>
              {:else}
                <span style="color: #23a559; font-size: 13px; font-weight: 600;">Verfügbar</span>
              {/if}
            </td>
            <td class="td-cell" style="text-align: right;">
              <div style="display: flex; justify-content: flex-end; gap: 8px;">
                {#if !invite.isUsed}
                  <button
                    onclick={() => copyCode(invite.code)}
                    class="action-btn"
                    style="color: {copied === invite.code ? '#23a559' : '#b5bac1'};"
                  >
                    {copied === invite.code ? '✓' : '📋'}
                  </button>
                  <button 
                    onclick={() => revokeInvite(invite.id)}
                    class="action-btn"
                    style="color: #da373c; border-color: rgba(218,55,60,0.2);"
                  >
                    ✕
                  </button>
                {/if}
              </div>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .stat-card {
    background: rgba(43, 45, 49, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.06);
    padding: 24px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    backdrop-filter: blur(8px);
    transition: transform 0.2s;
  }
  .stat-card:hover {
    transform: translateY(-2px);
    border-color: rgba(255, 255, 255, 0.1);
  }
  .stat-label {
    font-size: 12px;
    color: #949ba4;
    text-transform: uppercase;
    font-weight: 700;
    letter-spacing: 0.05em;
  }
  .stat-value {
    font-size: 32px;
    font-weight: 800;
    color: #fff;
  }
  .glass-container {
    background: rgba(43, 45, 49, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 12px;
    overflow: hidden;
    backdrop-filter: blur(8px);
  }
  .th-cell {
    text-align: left;
    padding: 12px 16px;
    color: #949ba4;
    font-weight: 600;
    font-size: 12px;
    text-transform: uppercase;
  }
  .td-cell {
    padding: 14px 16px;
    font-size: 14px;
    vertical-align: middle;
  }
  .tr-row {
    border-bottom: 1px solid rgba(255, 255, 255, 0.03);
    transition: background 0.15s;
  }
  .tr-row:hover {
    background: rgba(255, 255, 255, 0.02);
  }
  .avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #5865f2;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    color: white;
    box-shadow: 0 4px 12px rgba(88, 101, 242, 0.2);
  }
  .role-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 4px;
    text-transform: uppercase;
  }
  .action-btn {
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: #b5bac1;
    width: 32px;
    height: 32px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.2s;
  }
  .action-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    transform: scale(1.05);
  }
  .primary-btn {
    background: #5865f2;
    color: white;
    border: none;
    padding: 8px 20px;
    border-radius: 6px;
    font-weight: 600;
    font-size: 14px;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 12px rgba(88, 101, 242, 0.3);
  }
  .primary-btn:hover {
    background: #4752c4;
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(88, 101, 242, 0.4);
  }
</style>
