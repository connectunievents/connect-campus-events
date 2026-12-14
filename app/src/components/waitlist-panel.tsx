"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, ListOrdered, Ticket } from "lucide-react";
import { toast } from "sonner";
import { changeWaitlist } from "@/app/event-workflow-actions";
import type { TicketType } from "@/lib/types";
import { money } from "@/lib/format";

export type WaitlistEntry = { id:string; ticket_type_id:string; status:string; offer_until:string|null };
export function WaitlistPanel({eventId,types,allTypes,entry,signedIn}:{eventId:string;types:TicketType[];allTypes:TicketType[];entry:WaitlistEntry|null;signedIn:boolean}) {
  const router=useRouter();
  const [selected,setSelected]=useState(types[0]?.id ?? "");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const offered=entry?.status==="offered";
  const tt=allTypes.find(t=>t.id===entry?.ticket_type_id);
  const chosen=types.some(t=>t.id===selected)?selected:types[0]?.id;
  async function change(type:string|null) {
    if(!signedIn){router.push("/login?next="+encodeURIComponent("/e/"+eventId));return;}
    setBusy(true);setMessage("");
    try{
      const result=await changeWaitlist(eventId,type);
      if(result.error)throw new Error(result.error);
      toast.success(type?"You joined the waitlist":"You left the waitlist");
      router.refresh();
    }catch(e){setMessage((e as Error).message);}
    finally{setBusy(false);}
  }
  async function claim() {
    if(!entry)return;
    setBusy(true);setMessage("");
    try{
      const res=await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ticketTypeId:entry.ticket_type_id,quantity:1})});
      const body=await res.json();
      if(!res.ok)throw new Error(body.error??"Could not claim ticket");
      if(body.url.startsWith("http"))window.location.assign(body.url);else router.push(body.url);
    }catch(e){setMessage((e as Error).message);router.refresh();}
    finally{setBusy(false);}
  }
  return <section id="event-waitlist" className="mt-4 scroll-mt-24 space-y-3 rounded-[var(--radius-card)] border border-line card-glass p-4">
    <h2 className="flex items-center gap-2 text-lg font-bold"><ListOrdered size={20} className="text-leaf"/> {offered?"Your seat is available":entry?"You're on the waitlist":"Join waitlist"}</h2>
    {offered?<><p className="text-sm text-muted"><Clock size={15} className="mr-1 inline"/> Claim your reserved ticket before {entry?.offer_until?new Date(entry.offer_until).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}):"the offer expires"}.</p>
      <button disabled={busy} onClick={claim} className="w-full rounded-xl bg-leaf px-4 py-3 font-bold text-ink disabled:opacity-50"><Ticket size={17} className="mr-1 inline"/> Claim {tt?money(tt.price_cents,tt.currency):""} ticket</button>
    </>:entry?<p className="text-sm text-muted">If a seat opens, we will reserve it for you for up to 30 minutes. Check this event or your notifications for updates.</p>:<>
      <p className="text-sm text-muted">This ticket category has no places available. Join the queue to receive an offer when a place opens.</p>
      {types.length>1 && <label className="block text-sm">Ticket category<select className="field mt-1" value={chosen} onChange={e=>setSelected(e.target.value)}>{types.map(t=><option key={t.id} value={t.id}>{t.name} · {money(t.price_cents,t.currency)}</option>)}</select></label>}
      <button disabled={busy||!chosen} onClick={()=>chosen&&change(chosen)} className="w-full rounded-xl bg-leaf px-4 py-3 font-bold text-ink disabled:opacity-50">{signedIn?"Join waitlist":"Sign in to join waitlist"}</button>
    </>}
    {entry && <><button disabled={busy} onClick={()=>router.refresh()} className="text-sm font-semibold text-leaf">Refresh status</button><button disabled={busy} onClick={()=>{if(confirm("Leave the waitlist and release any offered seat?"))change(null);}} className="ml-4 text-sm font-semibold text-danger">Leave waitlist</button></>}
    {message&&<p role="alert" className="text-sm text-danger">{message}</p>}
  </section>;
}
