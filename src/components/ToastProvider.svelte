<script lang="ts">
  import { toastStore } from '../core/toasts.svelte';
  import { fly } from 'svelte/transition';
</script>

<div class="toast-container">
  {#each toastStore.toasts as toast (toast.id)}
    <div 
      class="toast {toast.type}"
      transition:fly={{ y: 20, duration: 300 }}
      onclick={() => toastStore.remove(toast.id)}
    >
      {toast.message}
    </div>
  {/each}
</div>

<style>
  .toast-container {
    position: fixed;
    bottom: 24px;
    right: 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 9999;
    pointer-events: none;
  }

  .toast {
    pointer-events: auto;
    padding: 12px 16px;
    border-radius: 4px;
    color: white;
    font-size: 14px;
    font-weight: 500;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    min-width: 200px;
    max-width: 320px;
    cursor: pointer;
    border-left: 4px solid rgba(255, 255, 255, 0.3);
  }

  .toast.info { background: #5865f2; }
  .toast.error { background: #da373c; }
  .toast.success { background: #23a559; }

  .toast:hover {
    filter: brightness(1.1);
  }
</style>
