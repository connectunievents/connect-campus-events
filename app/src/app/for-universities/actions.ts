"use server";
import { z } from "zod";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { KIND_LABEL, REQUEST_KINDS } from "@/lib/uni-requests";

export type RequestState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> };


const Schema = z.object({
  kind: z.enum(REQUEST_KINDS).default("partner"),
  institution: z.string().trim().min(2, "Enter your institution's name").max(160),
  contact_name: z.string().trim().min(2, "Enter your name").max(120),
  role_title: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  website_url: z.string().trim().max(300).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  student_count: z.string().max(40).optional().or(z.literal("")),
  timeline: z.string().max(40).optional().or(z.literal("")),
  preferred_contact: z.enum(["email", "phone", "whatsapp"]).default("email"),
  message: z.string().trim().max(4000).optional().or(z.literal("")),
});

export async function submitUniversityRequest(_prev: RequestState, form: FormData): Promise<RequestState> {
  const values = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v)]));
  if (values.company_site) return { ok: true }; // honeypot

  const parsed = Schema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors, values };
  }
  const d = parsed.data;
  const website = d.website_url && !/^https?:\/\//i.test(d.website_url) ? `https://${d.website_url}` : d.website_url;
  const interests = form.getAll("interests").map(String).filter((x) => /^[a-z-]{2,30}$/.test(x)).slice(0, 12);

  const supabase = await createClient();
  const { error } = await supabase.from("university_requests").insert({
    kind: d.kind,
    institution: d.institution,
    contact_name: d.contact_name,
    role_title: d.role_title || null,
    email: d.email,
    phone: d.phone || null,
    website_url: website || null,
    country: d.country || null,
    student_count: d.student_count || null,
    timeline: d.timeline || null,
    interests,
    preferred_contact: d.preferred_contact,
    message: d.message || null,
  });
  if (error) {
    // Table not created yet (migration pending): still alert the owner by email when possible.
    const notified = await notifyOwner(d, website, interests);
    return notified ? { ok: true } : { error: "Could not send right now. Please email us or try again shortly.", values };
  }
  await notifyOwner(d, website, interests);
  return { ok: true };
}

async function notifyOwner(d: z.infer<typeof Schema>, website: string | undefined, interests: string[]) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.OWNER_NOTIFY_EMAIL;
  if (!key || !to) return false;
  try {
    await new Resend(key).emails.send({
      from: process.env.EMAIL_FROM ?? "Connect <onboarding@resend.dev>",
      to: to.split(",").map((s) => s.trim()),
      replyTo: d.email,
      subject: `University request: ${KIND_LABEL[d.kind]} from ${d.institution}`,
      text: [
        `${d.contact_name}${d.role_title ? ` (${d.role_title})` : ""} <${d.email}>${d.phone ? ` · ${d.phone}` : ""}`,
        `Prefers: ${d.preferred_contact}`,
        `Students: ${d.student_count || "-"} · Timeline: ${d.timeline || "-"} · Country: ${d.country || "-"}`,
        `Website: ${website || "-"}`,
        `Interested in: ${interests.join(", ") || "-"}`,
        "",
        d.message || "(no message)",
        "",
        `Manage: ${SITE_URL}/owner/university-requests`,
      ].join("\n"),
    });
    return true;
  } catch {
    return false;
  }
}
