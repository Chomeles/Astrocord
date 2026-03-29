export interface Toast {
  id: string;
  message: string;
  type: 'info' | 'error' | 'success';
}

export const toastStore = $state<{
  toasts: Toast[];
  add: (message: string, type?: 'info' | 'error' | 'success') => void;
  remove: (id: string) => void;
}>({
  toasts: [],
  add(message, type = 'info') {
    const id = Math.random().toString(36).substring(2, 9);
    this.toasts = [...this.toasts, { id, message, type }];
    
    // Auto remove after 5 seconds
    setTimeout(() => this.remove(id), 5000);
  },
  remove(id) {
    this.toasts = this.toasts.filter(t => t.id !== id);
  }
});
