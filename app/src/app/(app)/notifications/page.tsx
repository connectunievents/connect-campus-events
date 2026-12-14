import Link from "next/link";
import { Bell, Calendar, Clock, Ticket, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageTitle } from "@/components/ui";
import { PushSettings } from "@/components/push-settings";
import { NotificationControls } from "@/components/notification-controls";

export const metadata={title:"Notifications"};
export const dynamic="force-dynamic";
type Notice={id:string;event_id:string;kind:string;message:string;priority:boolean;created_at:string;read_at:string|null;events:{title:string;universities:{short_name:string|null;name:string}|null}|null};

export default async function NotificationsPage(){
  const user=await requireUser("/notifications");
  const db=await createClient();
  // User-scoped client: RLS re-checks current event visibility and verified university email.
  const [{data,error},{count}]=await Promise.all([
    db.from("event_notifications").select("id,event_id,kind,message,priority,created_at,read_at,events(title,universities(short_name,name))").eq("user_id",user.id).order("created_at",{ascending:false}).limit(200),
    db.from("event_notifications").select("id",{count:"exact",head:true}).eq("user_id",user.id).is("read_at",null)
  ]);
  const rows=((data??[]) as unknown as Notice[]).filter(n=>n.events);
  return <main className="animate-fade-up">
    <PageTitle title="Notifications" subtitle="New events, followed events and ticket updates."><NotificationControls unread={count??0}/></PageTitle>
    <PushSettings />
    {error?<p className="mx-4 rounded-xl border border-line p-4 text-sm text-muted">Notifications could not be loaded. Refresh to try again.</p>:rows.length===0?<EmptyState icon={<Bell size={32}/>} title="You're all caught up" body="New eligible events, followed-event changes and reservation updates will appear here."/>:
    <ul className="space-y-2 px-4">{rows.map(n=>{
      const Icon=n.kind==="waitlist"?Ticket:n.kind==="refund"?Wallet:n.kind==="reminder"?Clock:Calendar;
      const uni=n.events?.universities;
      return <li key={n.id}><Link href={"/e/"+n.event_id} prefetch={false} className={"flex items-start gap-3 rounded-2xl border card-glass p-4 "+(n.read_at?"border-line":"border-leaf/40")}>
        <span className="rounded-xl bg-leaf/12 p-2 text-leaf"><Icon size={20}/></span>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{n.events?.title}</span>{n.priority&&<span className="rounded-full bg-leaf/10 px-2 py-0.5 text-[10px] font-semibold text-leaf">Priority</span>}{!n.read_at&&<span className="h-2 w-2 rounded-full bg-leaf" aria-label="Unread"/>}</div>
        <p className="text-sm text-text">{n.message}</p><p className="mt-1 text-xs text-muted">{uni?.short_name??uni?.name??""} · {new Date(n.created_at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"})}</p></div>
      </Link></li>;
    })}</ul>}
  </main>;
}
