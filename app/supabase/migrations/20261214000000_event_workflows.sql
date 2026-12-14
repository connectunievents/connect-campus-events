
-- Additive event workflows; apply after existing migrations.
alter table public.events add column max_attendees integer check (max_attendees > 0),
  add column refund_cutoff_hours integer not null default 24 check (refund_cutoff_hours between 0 and 720);

-- Use verified Auth identity, not a user-editable profile email.
create function public.verified_student(p_user uuid,p_uni uuid) returns boolean
language sql stable security definer set search_path=public,auth as $$
 select exists(select 1 from auth.users a join public.universities u on u.id=p_uni
 cross join lateral unnest(u.email_domains) d
 where a.id=p_user and a.email_confirmed_at is not null
 and (lower(split_part(a.email,'@',2))=lower(d) or right(lower(split_part(a.email,'@',2)),length(d)+1)='.'||lower(d)))
$$;
revoke all on function public.verified_student(uuid,uuid) from public,anon,authenticated;
create or replace function public.is_student_of(uni uuid) returns boolean language sql stable security definer set search_path=public as $$
 select public.verified_student(auth.uid(),uni)
$$;
create table public.event_notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade, kind text not null,
 message text not null, priority boolean not null default false, created_at timestamptz not null default now(),
 read_at timestamptz, push_sent_at timestamptz, dedupe text not null,
 unique(user_id,event_id,dedupe)
);
create index event_notifications_user on public.event_notifications(user_id,created_at desc);
alter table public.event_notifications enable row level security;
grant select on public.event_notifications to authenticated;
grant all on public.event_notifications to service_role;
-- Do not rely on staff event visibility; private alerts require the recipient's university identity.
create function public.can_receive_event(p_event uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.events e where e.id=p_event and (e.visibility='public' or public.verified_student(auth.uid(),e.university_id)))
$$;
revoke all on function public.can_receive_event(uuid) from public,anon;
grant execute on function public.can_receive_event(uuid) to authenticated;
create policy notification_read on public.event_notifications for select to authenticated using(user_id=auth.uid() and public.can_receive_event(event_id));
create function public.read_event_notifications() returns void language sql security definer set search_path=public as $$
 update public.event_notifications set read_at=now() where user_id=auth.uid() and read_at is null and public.can_receive_event(event_id)
$$;
revoke all on function public.read_event_notifications() from public,anon;
grant execute on function public.read_event_notifications() to authenticated;

create table public.event_waitlist (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id) on delete cascade,
 ticket_type_id uuid not null references public.ticket_types(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'waiting' check(status in ('waiting','offered','claimed','left','expired')),
 created_at timestamptz not null default now(), offer_until timestamptz,
 unique(event_id,user_id)
);
create index event_waitlist_queue on public.event_waitlist(event_id,status,created_at,id);
alter table public.event_waitlist enable row level security;
grant select on public.event_waitlist to authenticated;
grant all on public.event_waitlist to service_role;
create policy waitlist_read on public.event_waitlist for select to authenticated using
 ((user_id=auth.uid() and public.can_receive_event(event_id)) or exists(select 1 from public.events e where e.id=event_id and public.has_uni_role(e.university_id,array['admin','organizer']::public.member_role[])));

create table public.refund_requests (
 id uuid primary key default gen_random_uuid(), order_id uuid not null unique references public.orders(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 amount_cents integer not null check(amount_cents>=0), currency text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(), decided_at timestamptz
);
alter table public.refund_requests enable row level security;
grant select on public.refund_requests to authenticated;
grant all on public.refund_requests to service_role;
create policy refunds_read on public.refund_requests for select to authenticated using(user_id=auth.uid() or exists(select 1 from public.events e where e.id=event_id and public.has_uni_role(e.university_id,array['admin','organizer']::public.member_role[])));

-- Serialize event-level allocations across different ticket types.
create function public.refresh_waitlist(p_event uuid) returns void language plpgsql security definer set search_path=public as $$
declare ev public.events%rowtype; w public.event_waitlist%rowtype; tt public.ticket_types%rowtype; available int;
begin
 select * into ev from public.events where id=p_event for update;
 if not found then return; end if;
 update public.event_waitlist set status='expired' where event_id=p_event and status='offered' and offer_until<=now();
 if ev.max_attendees is null or ev.status<>'published' or ev.starts_at<=now() then
   update public.event_waitlist set status='expired' where event_id=p_event and status in ('waiting','offered'); return;
 end if;
 update public.event_waitlist q set status='expired' where q.event_id=p_event and q.status in ('waiting','offered')
 and (not exists(select 1 from public.ticket_types t where t.id=q.ticket_type_id and (t.sales_end is null or t.sales_end>now())
 and ((ev.visibility='public' and not t.students_only) or public.verified_student(q.user_id,ev.university_id))));
 select ev.max_attendees-coalesce(sum(sold),0)::int-(select count(*)::int from public.event_waitlist where event_id=p_event and status='offered') into available from public.ticket_types where event_id=p_event;
 if available<=0 then return; end if;
 for w in select * from public.event_waitlist where event_id=p_event and status='waiting' order by created_at,id loop
  exit when available<=0;
  select * into tt from public.ticket_types where id=w.ticket_type_id;
  if tt.sales_start is not null and tt.sales_start>now() then continue; end if;
  if tt.quantity-tt.sold <= (select count(*) from public.event_waitlist where ticket_type_id=tt.id and status='offered') then continue; end if;
  update public.event_waitlist set status='offered',offer_until=least(now()+interval '30 minutes',ev.starts_at,coalesce(tt.sales_end,ev.starts_at)) where id=w.id;
  insert into public.event_notifications(user_id,event_id,kind,message,priority,dedupe)
   values(w.user_id,p_event,'waitlist','A ticket is available. Claim it before your offer expires.',true,'offer:'||w.id||':'||w.created_at) on conflict do nothing;
  available:=available-1;
 end loop;
end $$;
revoke all on function public.refresh_waitlist(uuid) from public,anon,authenticated;
grant execute on function public.refresh_waitlist(uuid) to service_role;

create function public.join_event_waitlist(p_type uuid) returns void language plpgsql security definer set search_path=public as $$
declare ev public.events%rowtype; tt public.ticket_types%rowtype; uid uuid:=auth.uid(); occupied int;
begin
 if uid is null then raise exception 'Sign in first'; end if;
 select e.* into ev from public.events e join public.ticket_types t on t.event_id=e.id where t.id=p_type for update of e;
 if not found or ev.max_attendees is null or ev.status<>'published' or ev.starts_at<=now() then raise exception 'Waitlist unavailable'; end if;
 select * into tt from public.ticket_types where id=p_type;
 if (ev.visibility='students' or tt.students_only) and not public.verified_student(uid,ev.university_id) then raise exception 'University email required'; end if;
 if (tt.sales_start is not null and tt.sales_start>now()) or (tt.sales_end is not null and tt.sales_end<=now()) then raise exception 'Ticket sales are closed'; end if;
 perform public.refresh_waitlist(ev.id);
 if exists(select 1 from public.event_waitlist where event_id=ev.id and user_id=uid and status in ('waiting','offered')) then return; end if;
 if exists(select 1 from public.orders where event_id=ev.id and user_id=uid and status in ('free','paid','pending')) then raise exception 'You already have a reservation for this event'; end if;
 select coalesce(sum(sold),0)::int+(select count(*)::int from public.event_waitlist where event_id=ev.id and status='offered') into occupied from public.ticket_types where event_id=ev.id;
 if occupied<ev.max_attendees and tt.sold+(select count(*) from public.event_waitlist where ticket_type_id=tt.id and status='offered')<tt.quantity then raise exception 'Tickets are available; register normally'; end if;
 insert into public.event_waitlist(event_id,ticket_type_id,user_id) values(ev.id,p_type,uid)
 on conflict(event_id,user_id) do update set ticket_type_id=excluded.ticket_type_id,status='waiting',created_at=now(),offer_until=null;
end $$;
create function public.leave_event_waitlist(p_event uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 perform 1 from public.events where id=p_event for update;
 update public.event_waitlist set status='left',offer_until=null where event_id=p_event and user_id=auth.uid() and status in ('waiting','offered');
 perform public.refresh_waitlist(p_event);
end $$;
revoke all on function public.join_event_waitlist(uuid),public.leave_event_waitlist(uuid) from public,anon;
grant execute on function public.join_event_waitlist(uuid),public.leave_event_waitlist(uuid) to authenticated;

-- Preserve existing checkout and enforce event capacity and reserved offers around it.
alter function public.create_order(uuid,int) rename to create_order_original;
revoke all on function public.create_order_original(uuid,int) from public,anon,authenticated;
create function public.create_order(p_ticket_type uuid,p_quantity int) returns public.orders language plpgsql security definer set search_path=public as $$
declare ev public.events%rowtype; tt public.ticket_types%rowtype; o public.orders%rowtype; own_offer boolean; reserved int; total int;
begin
 if auth.uid() is null or p_quantity not between 1 and 20 then raise exception 'Invalid checkout'; end if;
 select e.* into ev from public.events e join public.ticket_types t on t.event_id=e.id where t.id=p_ticket_type for update of e;
 if not found then raise exception 'Ticket not found'; end if;
 -- Release expired pending orders for this event under the event lock.
 with expired as (update public.orders set status='expired' where event_id=ev.id and status='pending' and created_at<now()-interval '30 minutes' returning ticket_type_id,quantity),
 quantities as(select ticket_type_id,sum(quantity)::int qty from expired group by ticket_type_id)
 update public.ticket_types t set sold=t.sold-q.qty from quantities q where t.id=q.ticket_type_id;
 perform public.refresh_waitlist(ev.id);
 select * into tt from public.ticket_types where id=p_ticket_type for update;
 select exists(select 1 from public.event_waitlist where event_id=ev.id and ticket_type_id=tt.id and user_id=auth.uid() and status='offered' and offer_until>now()) into own_offer;
 if ev.max_attendees is not null then
  select count(*)::int into reserved from public.event_waitlist where event_id=ev.id and status='offered';
  select coalesce(sum(sold),0)::int into total from public.ticket_types where event_id=ev.id;
  if total+reserved+p_quantity-(case when own_offer then 1 else 0 end)>ev.max_attendees then raise exception 'Event is full. Join the waitlist.'; end if;
  if tt.sold+p_quantity+(select count(*) from public.event_waitlist where ticket_type_id=tt.id and status='offered')-(case when own_offer then 1 else 0 end)>tt.quantity then raise exception 'Tickets are reserved for the waitlist'; end if;
  if own_offer and p_quantity<>1 then raise exception 'Claim your reserved ticket individually'; end if;
 end if;
 o:=public.create_order_original(p_ticket_type,p_quantity);
 update public.event_waitlist set status='claimed' where event_id=ev.id and user_id=auth.uid() and status in ('offered','waiting');
 return o;
end $$;
revoke all on function public.create_order(uuid,int) from public,anon;
grant execute on function public.create_order(uuid,int) to authenticated;

-- Reject capacity reductions below issued/reserved stock, and prevent a cancelled event from being scanned.
create function public.guard_event_capacity() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.max_attendees is not null and new.max_attendees < (select coalesce(sum(sold),0) from public.ticket_types where event_id=new.id)+(select count(*) from public.event_waitlist where event_id=new.id and status='offered' and offer_until>now()) then raise exception 'Maximum attendees is below existing reservations'; end if;
 return new;
end $$;
create trigger guard_event_capacity before update of max_attendees on public.events for each row execute function public.guard_event_capacity();
-- Ticket inventory must also respect the event cap (including late provider fulfilment).
create function public.guard_ticket_stock() returns trigger language plpgsql security definer set search_path=public as $$
declare cap int;
begin
 select max_attendees into cap from public.events where id=new.event_id for update;
 if cap is not null and new.sold>old.sold and new.sold+(select coalesce(sum(sold),0) from public.ticket_types where event_id=new.event_id and id<>new.id)>cap then raise exception 'Event capacity exceeded'; end if;
 return new;
end $$;
create trigger guard_ticket_stock before update of sold on public.ticket_types for each row execute function public.guard_ticket_stock();

-- Whole-order cancellations; no simulated refund of a genuine external charge.
create function public._approve_cancellation(p_order uuid) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
 select * into o from public.orders where id=p_order for update;
 if o.status='refunded' then return; end if;
 if o.status not in ('free','paid') or (o.status='paid' and o.provider is distinct from 'demo') then raise exception 'Only free or simulated paid orders can be cancelled here'; end if;
 perform 1 from public.tickets where order_id=o.id for update;
 if exists(select 1 from public.tickets where order_id=o.id and status='used') then raise exception 'A checked-in ticket cannot be refunded'; end if;
 update public.tickets set status='void' where order_id=o.id and status='valid';
 update public.orders set status='refunded' where id=o.id;
 update public.ticket_types set sold=sold-o.quantity where id=o.ticket_type_id;
 insert into public.refund_requests(order_id,event_id,user_id,amount_cents,currency,status,decided_at)
 values(o.id,o.event_id,o.user_id,o.amount_cents,o.currency,'approved',now())
 on conflict(order_id) do update set status='approved',decided_at=now();
 insert into public.event_notifications(user_id,event_id,kind,message,priority,dedupe)
 values(o.user_id,o.event_id,'refund',case when o.amount_cents=0 then 'Your reservation was cancelled.' else 'Your simulated refund was approved.' end,true,'refund:'||o.id) on conflict do nothing;
 perform public.refresh_waitlist(o.event_id);
end $$;
revoke all on function public._approve_cancellation(uuid) from public,anon,authenticated;

create function public.request_ticket_cancellation(p_order uuid) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype; ev public.events%rowtype;
begin
 select e.* into ev from public.events e join public.orders x on x.event_id=e.id where x.id=p_order and x.user_id=auth.uid() for update of e;
 if not found then raise exception 'Order not found'; end if;
 select * into o from public.orders where id=p_order for update;
 if o.status not in ('free','paid') or (o.status='paid' and o.provider is distinct from 'demo') then raise exception 'Order not eligible'; end if;
 if exists(select 1 from public.tickets where order_id=o.id and status='used') then raise exception 'A checked-in ticket cannot be cancelled'; end if;
 if ev.starts_at<=now() then raise exception 'Event has already started'; end if;
 if o.status='free' then perform public._approve_cancellation(o.id); return; end if;
 if ev.starts_at<now()+make_interval(hours=>ev.refund_cutoff_hours) then raise exception 'Refund deadline passed'; end if;
 insert into public.refund_requests(order_id,event_id,user_id,amount_cents,currency) values(o.id,o.event_id,o.user_id,o.amount_cents,o.currency) on conflict(order_id) do nothing;
end $$;
create function public.decide_ticket_refund(p_request uuid,p_approve boolean) returns void language plpgsql security definer set search_path=public as $$
declare r public.refund_requests%rowtype; ev public.events%rowtype;
begin
 select e.* into ev from public.events e join public.refund_requests q on q.event_id=e.id where q.id=p_request for update of e;
 if not found or not public.has_uni_role(ev.university_id,array['admin','organizer']::public.member_role[]) then raise exception 'Not allowed'; end if;
 select * into r from public.refund_requests where id=p_request for update;
 if r.status<>'pending' then return; end if;
 if p_approve then perform public._approve_cancellation(r.order_id);
 else
 update public.refund_requests set status='rejected',decided_at=now() where id=r.id;
 insert into public.event_notifications(user_id,event_id,kind,message,priority,dedupe) values(r.user_id,r.event_id,'refund','Your refund request was declined.',true,'refund-rejected:'||r.id) on conflict do nothing;
 end if;
end $$;
revoke all on function public.request_ticket_cancellation(uuid),public.decide_ticket_refund(uuid,boolean) from public,anon;
grant execute on function public.request_ticket_cancellation(uuid),public.decide_ticket_refund(uuid,boolean) to authenticated;

-- Announce publication once per eligible user, prioritize follows, re-check visibility on reads.
create function public.event_workflow_change() returns trigger language plpgsql security definer set search_path=public as $$
declare o record;
begin
 if new.status='published' and (tg_op='INSERT' or old.status is distinct from new.status or old.visibility is distinct from new.visibility) then
 insert into public.event_notifications(user_id,event_id,kind,message,priority,dedupe)
 select p.id,new.id,'announcement','New university event',exists(select 1 from public.follows f where f.user_id=p.id and f.university_id=new.university_id),'publication'
 from public.profiles p where new.visibility='public' or public.verified_student(p.id,new.university_id)
 on conflict do nothing;
 end if;
 if tg_op='UPDATE' then
 if new.status='cancelled' and old.status<>'cancelled' then
  for o in select x.id from public.orders x where x.event_id=new.id and (x.status='free' or (x.status='paid' and x.provider='demo')) and not exists(select 1 from public.tickets t where t.order_id=x.id and t.status='used') loop
   perform public._approve_cancellation(o.id);
  end loop;
  update public.tickets set status='void' where event_id=new.id and status='valid';
 end if;
 if new.starts_at is distinct from old.starts_at or new.venue is distinct from old.venue or (new.status='cancelled' and old.status<>'cancelled') then
 insert into public.event_notifications(user_id,event_id,kind,message,priority,dedupe)
 select p.id,new.id,'update',case when new.status='cancelled' then 'Event cancelled' else 'Event details changed' end,true,'update:'||new.updated_at
 from public.profiles p where (new.visibility='public' or public.verified_student(p.id,new.university_id)) and
 (exists(select 1 from public.saved_events s where s.user_id=p.id and s.event_id=new.id) or exists(select 1 from public.orders x where x.user_id=p.id and x.event_id=new.id and x.status in ('free','paid','refunded')) or exists(select 1 from public.follows f where f.user_id=p.id and f.university_id=new.university_id))
 on conflict do nothing;
 end if;
 perform public.refresh_waitlist(new.id);
 end if;
 return new;
end $$;
create trigger event_workflow_change after insert or update of status,visibility,starts_at,venue,max_attendees on public.events for each row execute function public.event_workflow_change();

-- Scheduled maintenance: invoke once a minute through Supabase Cron or a protected worker.
create function public.maintain_event_workflows() returns void language plpgsql security definer set search_path=public as $$
declare ev record;
begin
 for ev in select distinct event_id from public.event_waitlist where status in ('waiting','offered') loop
  perform public.refresh_waitlist(ev.event_id);
 end loop;
 insert into public.event_notifications(user_id,event_id,kind,message,priority,dedupe)
 select p.id,e.id,'reminder','Your event starts within one hour.',true,'reminder:'||e.starts_at
 from public.events e cross join public.profiles p where e.status='published' and e.starts_at>now() and e.starts_at<=now()+interval '1 hour'
 and (e.visibility='public' or public.verified_student(p.id,e.university_id))
 and (exists(select 1 from public.saved_events s where s.event_id=e.id and s.user_id=p.id) or exists(select 1 from public.orders o where o.event_id=e.id and o.user_id=p.id and o.status in ('paid','free')))
 on conflict do nothing;
end $$;
revoke all on function public.maintain_event_workflows() from public,anon,authenticated;
grant execute on function public.maintain_event_workflows() to service_role;
