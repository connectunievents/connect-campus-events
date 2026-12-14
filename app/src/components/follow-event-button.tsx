"use client";
import { useTransition } from "react";
import { Bell, BellRing } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleSave } from "@/app/actions";

export function FollowEventButton({eventId,following,signedIn}:{eventId:string;following:boolean;signedIn:boolean}) {
  const router=useRouter();
  const [pending,start]=useTransition();
  const Icon=following?BellRing:Bell;
  return <button type="button" disabled={pending} aria-pressed={following} className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-leaf disabled:opacity-50" onClick={()=>{
    if(!signedIn){router.push("/login?next="+encodeURIComponent("/e/"+eventId));return;}
    start(async()=>{const result=await toggleSave(eventId,!following);if(result.error)toast.error(result.error);else{toast.success(following?"Event unfollowed":"Following event");router.refresh();}});
  }}><Icon size={17}/>{following?"Following event":"Follow event"}</button>;
}
