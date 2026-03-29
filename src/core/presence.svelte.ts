import { onMount } from 'svelte';

export const presenceStore = $state({
  onlineUsers: new Set<string>(),
  // channelId -> { userId, username }[]
  voiceParticipants: new Map<string, { userId: string, username: string }[]>(),
  // userId -> boolean
  speakingUsers: new Set<string>(),
  // channelId -> boolean
  unreadChannels: new Set<string>(),
  
  async fetchInitialPresence() {
    try {
      const res = await fetch('/api/presence');
      if (res.ok) {
        const data = await res.json();
        const { onlineUsers, voiceParticipants } = data;
        
        this.onlineUsers = new Set(onlineUsers);
        this.voiceParticipants = new Map(Object.entries(voiceParticipants));
      }
    } catch (e) {
      console.error('Failed to fetch initial presence:', e);
    }
  },

  handleMessageAlert(channelId: string, currentActiveChannelId: string) {
    if (channelId !== currentActiveChannelId) {
      this.unreadChannels.add(channelId);
      this.unreadChannels = new Set(this.unreadChannels);
    }
  },

  markRead(channelId: string) {
    if (this.unreadChannels.has(channelId)) {
      this.unreadChannels.delete(channelId);
      this.unreadChannels = new Set(this.unreadChannels);
    }
  },

  handleVoiceUpdate(action: 'join' | 'leave', userId: string, username: string, channelId: string) {
    const participants = this.voiceParticipants.get(channelId) || [];
    if (action === 'join') {
      if (!participants.find(p => p.userId === userId)) {
        this.voiceParticipants.set(channelId, [...participants, { userId, username }]);
      }
    } else {
      this.voiceParticipants.set(channelId, participants.filter(p => p.userId !== userId));
      this.speakingUsers.delete(userId);
    }
    // Update collections to trigger reactivity
    this.voiceParticipants = new Map(this.voiceParticipants);
    this.speakingUsers = new Set(this.speakingUsers);
  },

  setSpeaking(userId: string, isSpeaking: boolean) {
    if (isSpeaking) {
      this.speakingUsers.add(userId);
    } else {
      this.speakingUsers.delete(userId);
    }
    this.speakingUsers = new Set(this.speakingUsers);
  },

  setOnline(userId: string) {
    this.onlineUsers.add(userId);
    this.onlineUsers = new Set(this.onlineUsers);
  },
  
  setOffline(userId: string) {
    this.onlineUsers.delete(userId);
    this.onlineUsers = new Set(this.onlineUsers);
    this.speakingUsers.delete(userId);
    this.speakingUsers = new Set(this.speakingUsers);
    
    // Also remove from any voice channels if they go offline
    for (const [channelId, participants] of this.voiceParticipants) {
      if (participants.find(p => p.userId === userId)) {
        this.handleVoiceUpdate('leave', userId, '', channelId);
      }
    }
  },
  
  isOnline(userId: string) {
    return this.onlineUsers.has(userId);
  }
});
