import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export async function GET() {
  const headers = {"Cache-Control":"private, no-store"};
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({count:0},{headers});
  const db=await createClient();
  const {count,error}=await db.from("event_notifications").select("id",{count:"exact",head:true}).eq("user_id",user.id).is("read_at",null);
  return NextResponse.json({count:error?0:count??0},{headers});
}
