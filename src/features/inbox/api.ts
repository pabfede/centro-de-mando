import { supabase } from '../../lib/supabase';
import type { InboxItem } from './types';

export async function listInboxItems(processed?: boolean): Promise<InboxItem[]> {
  let query = supabase.from('inbox_items').select('*').order('created_at', { ascending: false });
  if (processed !== undefined) {
    query = query.eq('processed', processed);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function createInboxItem(title: string, content?: string, category?: string): Promise<InboxItem> {
  const { data, error } = await supabase
    .from('inbox_items')
    .insert({ title, content, category })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markProcessed(itemId: string, processed: boolean): Promise<InboxItem> {
  const { data, error } = await supabase
    .from('inbox_items')
    .update({ processed })
    .eq('id', itemId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteInboxItem(itemId: string): Promise<void> {
  const { error } = await supabase.from('inbox_items').delete().eq('id', itemId);
  if (error) throw error;
}
