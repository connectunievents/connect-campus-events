"use client";
import { useEffect,useState } from "react";
import { Bell, BellOff } from "lucide-react";

function decodeKey(key:string){const s=key.replace(/-/g,"+").replace(/_/g,"/");const bytes=atob(s+"=".repeat((4-s.length%4)%4));return Uint8Array.from(bytes,c=>c.charCodeAt(0));}
export function PushSettings(){
  const [supported,setSupported]=useState(false);
  const [enabled,setEnabled]=useState(false);
  const [key,setKey]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [loaded,setLoaded]=useState(false);
  useEffect(()=>{
    let alive=true;
    const ok="serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability is only known after hydration
    setSupported(ok);
    fetch("/api/push/subscription",{cache:"no-store"}).then(r=>r.json()).then(async d=>{
      if(!alive)return;
      setKey(d.publicKey??"");
      if(ok){
        const reg=await navigator.serviceWorker.getRegistration();
        const sub=await reg?.pushManager.getSubscription();
        if(alive)setEnabled(Boolean(d.enabled&&sub&&Notification.permission==="granted"));
      }
    }).catch(()=>{}).finally(()=>{if(alive)setLoaded(true);});
    return()=>{alive=false;};
  },[]);
  async function toggle(){
    setBusy(true);setMessage("");
    try{
      if(enabled){
        const res=await fetch("/api/push/subscription",{method:"DELETE"});if(!res.ok)throw new Error("Could not disable notifications.");
        const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();await sub?.unsubscribe();
        setEnabled(false);setMessage("Device notifications disabled.");return;
      }
      if(Notification.permission==="denied")throw new Error("Notifications are blocked. Enable them in your browser or device settings.");
      if(await Notification.requestPermission()!=="granted")throw new Error("Notification permission was not granted.");
      await navigator.serviceWorker.register("/sw.js",{scope:"/"});
      const reg=await navigator.serviceWorker.ready;
      let sub=await reg.pushManager.getSubscription();
      const appKey=decodeKey(key);
      if(sub&&sub.options.applicationServerKey){
        const existing=new Uint8Array(sub.options.applicationServerKey);
        if(existing.length!==appKey.length||existing.some((v,i)=>v!==appKey[i])){await sub.unsubscribe();sub=null;}
      }
      if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:appKey});
      const res=await fetch("/api/push/subscription",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(sub.toJSON())});
      const result=await res.json();if(!res.ok)throw new Error(result.error??"Could not enable notifications.");
      setEnabled(true);setMessage("Device notifications enabled.");
    }catch(err){setMessage((err as Error).message);}
    finally{setBusy(false);}
  }
  return <section className="mx-4 mb-4 space-y-2 rounded-2xl border border-line card-glass p-4">
    <h2 className="font-bold">Device notifications</h2>
    <p className="text-sm text-muted">Receive alerts even when Connect is closed. Private details stay inside the app.</p>
    {!loaded?<p className="text-xs text-muted">Checking device support…</p>:!supported?<p className="text-sm text-muted">This browser cannot receive Web Push. On iPhone or iPad, add Connect to your Home Screen and open it there.</p>:!key?<p className="text-sm text-muted">Device notifications are not configured yet.</p>:
      <button type="button" disabled={busy} onClick={toggle} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-leaf disabled:opacity-50">{enabled?<BellOff size={17}/>:<Bell size={17}/>} {enabled?"Disable on this device":"Enable device notifications"}</button>}
    {message&&<p role="status" className="text-sm text-muted">{message}</p>}
  </section>;
}
