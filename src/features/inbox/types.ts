export interface InboxItem {
  id: string;
  user_id: string;
  title: string;
  content: string | null;
  category: string | null;
  processed: boolean;
  created_at: string;
  updated_at: string;
}
