-- Device-level Web Push. All subscription secrets and delivery records are server-only.
begin;
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon,authenticated;
grant all on public.push_subscriptions to service_role;

create table public.push_deliveries (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  notification_id uuid not null references public.event_notifications(id) on delete cascade,
  status text not null default 'queued' check(status in ('queued','processing','sent','failed')),
  attempts int not null default 0,
  lease_until timestamptz,
  created_at timestamptz not null default now(),
  unique(subscription_id,notification_id)
);
create index push_deliveries_pending on public.push_deliveries(status,lease_until,created_at);
alter table public.push_deliveries enable row level security;
revoke all on public.push_deliveries from anon,authenticated;
grant all on public.push_deliveries to service_role;

-- Only a service-role worker may enqueue and claim deliveries. Recheck the current
-- verified Auth email for every private event; university following is never authorization.
create function public.claim_push_deliveries(p_limit int default 30)
returns table(delivery_id uuid, subscription_id uuid, endpoint text, p256dh text, auth_key text, priority boolean)
language plpgsql security definer set search_path=public as $$
begin
  insert into public.push_deliveries(subscription_id,notification_id)
  select s.id,n.id from public.event_notifications n
  join public.push_subscriptions s on s.user_id=n.user_id and n.created_at>=s.created_at
  join public.events e on e.id=n.event_id
  where n.created_at>now()-interval '24 hours' and n.read_at is null and e.status<>'draft'
    and (e.visibility='public' or public.verified_student(n.user_id,e.university_id))
    and not exists(select 1 from public.push_deliveries d where d.subscription_id=s.id and d.notification_id=n.id)
    and (n.kind<>'waitlist' or exists(select 1 from public.event_waitlist w where w.event_id=e.id and w.user_id=n.user_id and w.status='offered' and w.offer_until>now()))
  order by n.created_at limit 500
  on conflict do nothing;

  return query with candidates as (
    select d.id from public.push_deliveries d
    join public.push_subscriptions s on s.id=d.subscription_id
    join public.event_notifications n on n.id=d.notification_id and n.user_id=s.user_id and n.created_at>=s.created_at
    join public.events e on e.id=n.event_id
    where d.attempts<3 and n.created_at>now()-interval '24 hours' and n.read_at is null and e.status<>'draft'
      and (d.status='queued' or (d.status='processing' and d.lease_until<now()))
      and (e.visibility='public' or public.verified_student(n.user_id,e.university_id))
      and (n.kind<>'waitlist' or exists(select 1 from public.event_waitlist w where w.event_id=e.id and w.user_id=n.user_id and w.status='offered' and w.offer_until>now()))
    order by n.priority desc,n.created_at
    for update of d skip locked limit least(greatest(p_limit,1),50)
  ), claimed as (
    update public.push_deliveries d set status='processing',attempts=d.attempts+1,lease_until=now()+interval '2 minutes'
    from candidates c where d.id=c.id returning d.id,d.subscription_id,d.notification_id
  )
  select c.id,s.id,s.endpoint,s.p256dh,s.auth_key,n.priority from claimed c
  join public.push_subscriptions s on s.id=c.subscription_id
  join public.event_notifications n on n.id=c.notification_id;
end $$;
revoke all on function public.claim_push_deliveries(int) from public,anon,authenticated;
grant execute on function public.claim_push_deliveries(int) to service_role;
commit;
