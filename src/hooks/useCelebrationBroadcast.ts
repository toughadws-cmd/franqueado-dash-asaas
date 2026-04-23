import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface CelebrationEvent {
  type: 'celebration';
  soundUrl: string;
  soundName: string;
  volume: number;
  escolas: string[];
  triggeredBy: string;
  timestamp: number;
  duration?: number; // Audio duration in ms
  imageUrl?: string | null; // Custom celebration image
  message?: string | null; // Custom celebration message
}

interface UseCelebrationBroadcastOptions {
  onCelebration: (event: CelebrationEvent) => void;
}

const CHANNEL_NAME = 'ranking-celebrations';

export function useCelebrationBroadcast({ onCelebration }: UseCelebrationBroadcastOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [connectedUsers, setConnectedUsers] = useState(0);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastEventTimestamp = useRef<number>(0);
  const onCelebrationRef = useRef(onCelebration);

  // Keep ref updated with latest callback
  useEffect(() => {
    onCelebrationRef.current = onCelebration;
  }, [onCelebration]);

  useEffect(() => {
    // Create channel with presence for user count
    const channel = supabase.channel(CHANNEL_NAME, {
      config: {
        broadcast: { self: true }, // Receive own broadcasts
        presence: { key: crypto.randomUUID() }, // Unique key per user
      },
    });

    // Listen for celebration broadcasts
    channel.on('broadcast', { event: 'celebration' }, (payload) => {
      console.log('Celebration broadcast received:', payload);
      const event = payload.payload as CelebrationEvent;
      
      // Prevent duplicate events (within 500ms)
      if (event.timestamp && event.timestamp - lastEventTimestamp.current < 500) {
        console.log('Duplicate event ignored');
        return;
      }
      lastEventTimestamp.current = event.timestamp || Date.now();
      
      onCelebrationRef.current(event);
    });

    // Track presence for connected user count
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const count = Object.keys(state).length;
      console.log('Presence sync, users:', count);
      setConnectedUsers(count);
    });

    // Subscribe to channel
    channel.subscribe(async (status) => {
      console.log('Channel status:', status);
      if (status === 'SUBSCRIBED') {
        setIsConnected(true);
        // Track this user's presence
        await channel.track({ online_at: new Date().toISOString() });
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        setIsConnected(false);
      }
    });

    channelRef.current = channel;

    // Cleanup on unmount
    return () => {
      console.log('Unsubscribing from channel');
      channel.unsubscribe();
      channelRef.current = null;
    };
  }, []); // No dependencies - only run once

  const sendCelebration = useCallback(async (event: Omit<CelebrationEvent, 'timestamp'>) => {
    if (!channelRef.current) {
      console.warn('Channel not connected, cannot send celebration');
      return false;
    }

    const fullEvent: CelebrationEvent = {
      ...event,
      timestamp: Date.now(),
    };

    console.log('Sending celebration:', fullEvent);

    const result = await channelRef.current.send({
      type: 'broadcast',
      event: 'celebration',
      payload: fullEvent,
    });

    console.log('Send result:', result);
    return result === 'ok';
  }, []);

  return {
    sendCelebration,
    isConnected,
    connectedUsers,
  };
}
