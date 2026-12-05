import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export type NotificationType =
  | 'low-stock'
  | 'stock-movement'
  | 'order'
  | 'customer'
  | 'inbound'
  | 'outbound';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  description?: string | null;
  href?: string | null;
  icon?: string | null;
  read: boolean;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

const TABLE = 'inventory_notifications';

export async function fetchNotifications(limit = 40): Promise<AppNotification[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.warn('fetchNotifications error', error);
    return [];
  }
  return (data ?? []) as AppNotification[];
}

export async function createNotification(
  input: Omit<AppNotification, 'id' | 'created_at' | 'read'> & { read?: boolean },
) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      type: input.type,
      title: input.title,
      description: input.description ?? null,
      href: input.href ?? null,
      icon: input.icon ?? 'package',
      read: input.read ?? false,
      metadata: input.metadata ?? {},
    })
    .select()
    .single();
  if (error) {
    console.warn('createNotification error', error);
    return null;
  }
  return data as AppNotification;
}

export async function markNotificationRead(id: string) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from(TABLE).update({ read: true }).eq('id', id);
}

export async function markAllNotificationsRead() {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from(TABLE).update({ read: true }).eq('read', false);
}

export async function archiveAllNotifications() {
  if (!isSupabaseConfigured || !supabase) return;
  // Soft archive by marking read; extend with archived flag if needed
  await markAllNotificationsRead();
}
