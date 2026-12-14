"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, requireUniRole } from "@/lib/auth";
import { z } from "zod";

export async function cancelReservation(orderId: string, eventId: string) {
  if (!(await getCurrentUser())) return { error: "Sign in first." };
  if (!z.string().guid().safeParse(orderId).success) return { error: "Invalid reservation." };
  const db = await createClient();
  const { error } = await db.rpc("request_ticket_cancellation", { p_order: orderId });
  if (error) return { error: error.code === "PGRST202" ? "Cancellation is not configured yet. Ask the administrator to apply the event workflows database migration." : error.message };
  revalidatePath("/tickets", "layout");
  revalidatePath("/tickets");
  revalidatePath("/e/" + eventId);
  return { ok: true };
}
export async function decideRefund(slug: string, eventId: string, requestId: string, approve: boolean) {
  await requireUniRole(slug, ["admin", "organizer"]);
  const db = await createClient();
  const { error } = await db.rpc("decide_ticket_refund", { p_request: requestId, p_approve: approve });
  if (error) return { error: error.message };
  revalidatePath("/admin/" + slug, "layout");
  revalidatePath("/tickets", "layout");
  revalidatePath("/e/" + eventId);
  return { ok: true };
}
export async function changeWaitlist(eventId: string, ticketType: string | null) {
  if (!(await getCurrentUser())) return { error: "Sign in first." };
  const db = await createClient();
  const { error } = ticketType
    ? await db.rpc("join_event_waitlist", { p_type: ticketType })
    : await db.rpc("leave_event_waitlist", { p_event: eventId });
  if (error) return { error: error.message };
  revalidatePath("/e/" + eventId);
  return { ok: true };
}
export async function markNotificationsRead() {
  if (!(await getCurrentUser())) return { error: "Sign in first." };
  const db = await createClient();
  const { error } = await db.rpc("read_event_notifications");
  if (error) return { error: error.message };
  revalidatePath("/notifications");
  return { ok: true };
}
