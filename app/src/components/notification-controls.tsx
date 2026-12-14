"use client";
import { useEffect,useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { markNotificationsRead } from "@/app/event-workflow-actions";
import { buttonClass } from "@/components/ui";

export function NotificationControls({unread}:{unread:number}) {
  const router=useRouter();
  const [pending,start]=useTransition();
  useEffect(()=>{
    const refresh=()=>{if(document.visibilityState==="visible")router.refresh();};
    const timer=window.setInterval(refresh,30000);
    window.addEventListener("focus",refresh);
    return()=>{clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[router]);
  return <button type="button" disabled={pending||unread===0} className={buttonClass("outline","sm")} onClick={()=>start(async()=>{
    const result=await markNotificationsRead();
    if(result.error){toast.error(result.error);return;}
    router.refresh();
    window.dispatchEvent(new Event("connect:notifications-read"));
  })}>Mark all read</button>;
}
