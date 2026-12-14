import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPush } from "@/lib/web-push";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
type Delivery={delivery_id:string;subscription_id:string;endpoint:string;p256dh:string;auth_key:string;priority:boolean};
function authorized(req:Request){
  const expected=process.env.PUSH_CRON_SECRET;
  const actual=req.headers.get("authorization")??"";
  if(!expected || expected.length<32)return false;
  const a=Buffer.from(actual),b=Buffer.from("Bearer "+expected);
  return a.length===b.length&&timingSafeEqual(a,b);
}
export async function POST(req:Request){
  if(!authorized(req))return NextResponse.json({error:"Unauthorized"},{status:401});
  const publicKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,privateKey=process.env.VAPID_PRIVATE_KEY,subject=process.env.VAPID_SUBJECT;
  if(!publicKey||!privateKey||!subject)return NextResponse.json({error:"VAPID not configured"},{status:503});
  const db=createAdminClient();
  const {data,error}=await db.rpc("claim_push_deliveries",{p_limit:30});
  if(error)return NextResponse.json({error:"Could not claim deliveries"},{status:500});
  let sent=0,failed=0;
  const rows=(data??[]) as Delivery[];
  // Generic lock-screen text deliberately carries no university, event or account details.
  const payload=JSON.stringify({title:"Connect",body:"You have a new update. Open Connect to view it.",url:"/notifications"});
  for(let i=0;i<rows.length;i+=10){
    await Promise.all(rows.slice(i,i+10).map(async row=>{
      let code=0;
      try{code=await sendPush({endpoint:row.endpoint,p256dh:row.p256dh,auth:row.auth_key},{publicKey,privateKey,subject},payload,row.priority);}catch{}
      if(code===404||code===410){
        await db.from("push_subscriptions").delete().eq("id",row.subscription_id);
        failed++;return;
      }
      const ok=code>=200&&code<300;
      const retry=!ok&&(code===0||code===429||code>=500);
      const {error:writeError}=await db.from("push_deliveries").update({status:ok?"sent":retry?"queued":"failed",lease_until:null}).eq("id",row.delivery_id);
      if(ok&&!writeError)sent++;else failed++;
    }));
  }
  return NextResponse.json({claimed:rows.length,sent,failed});
}
