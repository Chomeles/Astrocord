export const socketStore = $state<{
  socket: WebSocket | null;
  send: (data: any) => void;
}>({
  socket: null,
  send(data) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(data));
    }
  }
});
