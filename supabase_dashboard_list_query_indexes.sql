-- Dashboard list queries: composite indexes (applied remotely as dashboard_list_query_indexes)
-- Chat: eq(group_id) order created_at desc limit N
create index if not exists idx_family_chat_messages_group_created
  on public.family_chat_messages (group_id, created_at desc);

-- Location requests filtered by group + status
create index if not exists idx_location_requests_group_status
  on public.location_requests (group_id, status);
