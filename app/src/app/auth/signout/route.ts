import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {data}=await supabase.auth.getClaims();
  const device=(await cookies()).get("connect-push-device")?.value;
  if(device&&data?.claims?.sub){
    try{await createAdminClient().from("push_subscriptions").delete().eq("id",device).eq("user_id",data.claims.sub);}catch{}
  }
  await supabase.auth.signOut();
  const response=NextResponse.redirect(new URL("/", request.url), { status: 303 });
  response.cookies.delete("connect-push-device");
  return response;
}
