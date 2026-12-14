import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { validPushKeys } from "@/lib/web-push";
import { cookies } from "next/headers";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const cookieName="connect-push-device";
const schema=z.object({endpoint:z.string().max(2048),keys:z.object({p256dh:z.string().max(128),auth:z.string().max(64)})});
const headers={"Cache-Control":"private, no-store"};
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax" as const,path:"/",maxAge:31536000};
function sameOrigin(req:Request){return req.headers.get("origin")===new URL(req.url).origin;}
export async function GET(){
  const user=await getCurrentUser();
  const publicKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY??"";
  if(!user)return NextResponse.json({enabled:false,publicKey:""},{headers});
  const id=(await cookies()).get(cookieName)?.value;
  if(!id)return NextResponse.json({enabled:false,publicKey},{headers});
  const {data}=await createAdminClient().from("push_subscriptions").select("id").eq("id",id).eq("user_id",user.id).maybeSingle();
  return NextResponse.json({enabled:!!data,publicKey},{headers});
}
export async function POST(req:Request){
  if(!sameOrigin(req))return NextResponse.json({error:"Invalid origin"},{status:403});
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"Sign in first"},{status:401});
  if(!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY)return NextResponse.json({error:"Device notifications are not configured yet."},{status:503});
  const body=schema.safeParse(await req.json().catch(()=>null));
  if(!body.success)return NextResponse.json({error:"Invalid subscription"},{status:400});
  const {endpoint,keys}=body.data;
  if(!validPushKeys({endpoint,p256dh:keys.p256dh,auth:keys.auth}))return NextResponse.json({error:"Unsupported or invalid push subscription"},{status:400});
  const admin=createAdminClient();
  const {data,error}=await admin.from("push_subscriptions").upsert({user_id:user.id,endpoint,p256dh:keys.p256dh,auth_key:keys.auth,created_at:new Date().toISOString()},{onConflict:"endpoint"}).select("id").single();
  if(error||!data)return NextResponse.json({error:"Could not save device subscription"},{status:500});
  const res=NextResponse.json({enabled:true},{headers});
  res.cookies.set(cookieName,data.id,cookieOptions);
  return res;
}
export async function DELETE(req:Request){
  if(!sameOrigin(req))return NextResponse.json({error:"Invalid origin"},{status:403});
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"Sign in first"},{status:401});
  const id=(await cookies()).get(cookieName)?.value;
  if(id){
    const {error}=await createAdminClient().from("push_subscriptions").delete().eq("id",id).eq("user_id",user.id);
    if(error)return NextResponse.json({error:"Could not disable device notifications"},{status:500});
  }
  const res=NextResponse.json({enabled:false},{headers});res.cookies.delete(cookieName);return res;
}
