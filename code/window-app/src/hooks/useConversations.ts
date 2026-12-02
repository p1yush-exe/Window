'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Conversation } from '@/types';

export function useConversations(userId: string) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchConversations = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    
    // In a real app we'd fetch via API or complex join, simulating with basic query here
    const { data, error } = await supabase
      .from('conversations')
      .select('*, product:products(*), seller:users!seller_id(*)')
      .eq('buyer_id', userId)
      .order('updated_at', { ascending: false });

    if (!error && data) {
      setConversations(data as unknown as Conversation[]);
    }
    setLoading(false);
  }, [userId, supabase]);

  useEffect(() => {
    fetchConversations();
    
    // Subscribe to changes in messages to update conversation list (last message, unread)
    const channel = supabase.channel('conversations_updates')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
      }, () => {
        fetchConversations();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchConversations, supabase]);

  return { conversations, loading, refetch: fetchConversations };
}
