-- These stand-ins are for a NEW, disposable PostgreSQL database only.
begin;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to authenticated;
\ir ../sql/peer_projection.sql
insert into public.peer_projection
  (grant_id,owner_id,recipient_id,topic,issued_at,expires_at,revoked)
select gen_random_uuid(),'00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002','study',
  now()+delta, now()+delta+interval '15 minutes',disabled
from (values (interval '0 minutes',false), (interval '-1 hour',false),
 (interval '0 minutes',true), (interval '10 minutes',false)) t(delta,disabled);
set local role anon;
do $$ begin
  perform topic from public.peer_projection;
  raise exception 'anonymous read';
exception when insufficient_privilege then null; end $$;
set local role authenticated;
do $$ begin
 if exists(select topic from public.peer_projection) then raise exception 'missing subject'; end if;
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$ begin
 if exists(select topic from public.peer_projection) then raise exception 'bystander'; end if;
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$ begin
 if (select count(topic) from public.peer_projection) <> 1 then raise exception 'scope or time'; end if;
 if (select goal from public.peer_projection) is not null then raise exception 'unselected field'; end if;
 begin
   perform owner_id from public.peer_projection;
   raise exception 'owner disclosed';
 exception when insufficient_privilege then null; end;
 begin
   update public.peer_projection set revoked=false;
   raise exception 'recipient write';
 exception when insufficient_privilege then null; end;
 begin
   delete from public.peer_projection;
   raise exception 'recipient delete';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.peer_projection set revoked=true;
set local role authenticated;
do $$ begin
 if exists(select topic from public.peer_projection) then raise exception 'revocation'; end if;
end $$;
rollback;
