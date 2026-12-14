-- Optional recipient read model only. The caller supplies auth.uid() and roles.
-- A trusted backend writes a fresh row only after the owner's confirmation.
create table public.peer_projection (
  grant_id uuid primary key,
  owner_id uuid not null,
  recipient_id uuid not null check (recipient_id <> owner_id),
  topic text not null check (topic in ('study','housing','work')),
  goal text check (goal in ('compare','plan','checklist')),
  language text check (language in ('ja','en','ko')),
  issued_at timestamptz not null default statement_timestamp(),
  expires_at timestamptz not null,
  revoked boolean not null default false,
  check (expires_at > issued_at and expires_at <= issued_at + interval '1 hour')
);
alter table public.peer_projection enable row level security;
alter table public.peer_projection force row level security;
revoke all on public.peer_projection from public, anon, authenticated;
grant select (grant_id,topic,goal,language,expires_at) on public.peer_projection to authenticated;
create policy current_recipient on public.peer_projection for select to authenticated
  using (recipient_id = (select auth.uid()) and not revoked
    and issued_at <= statement_timestamp() and statement_timestamp() < expires_at);
