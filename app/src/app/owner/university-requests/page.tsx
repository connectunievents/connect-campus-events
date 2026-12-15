import { Globe, Mail, MessageCircle, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { updateUniversityRequest } from "../actions";
import { ActionForm, SubmitButton } from "@/components/admin/kit";
import { KIND_LABEL, type RequestKind } from "@/lib/uni-requests";

export const metadata = { title: "University requests" };

const STAGES = ["new", "contacted", "negotiating", "won", "lost"] as const;
const TONE: Record<string, string> = {
  new: "bg-leaf text-ink",
  contacted: "bg-warn/20 text-warn",
  negotiating: "bg-sky-400/20 text-sky-300",
  won: "bg-leaf/20 text-leaf",
  lost: "bg-surface-2 text-muted",
};

type Req = {
  id: string; kind: RequestKind; institution: string; contact_name: string; role_title: string | null; email: string; phone: string | null;
  website_url: string | null; country: string | null; student_count: string | null; timeline: string | null; interests: string[];
  preferred_contact: string; message: string | null; status: string; owner_notes: string | null; created_at: string;
};

export default async function UniversityRequests({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("university_requests").select("*").order("created_at", { ascending: false });
  if (status && (STAGES as readonly string[]).includes(status)) q = q.eq("status", status);
  const [{ data, error }, { data: all }] = await Promise.all([q, supabase.from("university_requests").select("status")]);
  const counts = Object.fromEntries(STAGES.map((s) => [s, (all ?? []).filter((r) => r.status === s).length]));

  if (error) {
    return (
      <p className="rounded-2xl border border-warn/40 bg-warn/10 p-6 text-sm">
        University requests are not set up in the database yet. Apply the migration <b>20261215000000_categories_and_university_requests.sql</b> (supabase db push). Until then, requests still arrive by email when Resend is configured.
      </p>
    );
  }

  return (
    <main>
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
        <a href="/owner/university-requests" className={`rounded-full px-3 py-1.5 text-sm font-semibold ${!status ? "bg-text text-ink" : "border border-line text-muted"}`}>
          All ({all?.length ?? 0})
        </a>
        {STAGES.map((s) => (
          <a key={s} href={`/owner/university-requests?status=${s}`} className={`rounded-full px-3 py-1.5 text-sm font-semibold capitalize ${status === s ? "bg-text text-ink" : "border border-line text-muted"}`}>
            {s} ({counts[s]})
          </a>
        ))}
      </div>

      {!data?.length && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">No requests yet. Share <b>/for-universities</b> with campuses.</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {((data ?? []) as Req[]).map((r) => (
          <article key={r.id} className="rounded-2xl border border-line card-glass p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-leaf">{KIND_LABEL[r.kind] ?? r.kind}</p>
                <h3 className="text-lg font-bold">{r.institution}</h3>
                <p className="text-sm text-muted">
                  {r.contact_name}{r.role_title ? `, ${r.role_title}` : ""} · {new Date(r.created_at).toLocaleDateString()}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${TONE[r.status]}`}>{r.status}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <a href={`mailto:${r.email}?subject=${encodeURIComponent("Connect for " + r.institution)}`} className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5 hover:text-leaf"><Mail size={14} /> {r.email}</a>
              {r.phone && <a href={`tel:${r.phone}`} className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5 hover:text-leaf"><Phone size={14} /> {r.phone}</a>}
              {r.phone && r.preferred_contact === "whatsapp" && (
                <a href={`https://wa.me/${r.phone.replace(/[^\d]/g, "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5 hover:text-leaf"><MessageCircle size={14} /> WhatsApp</a>
              )}
              {r.website_url && <a href={r.website_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5 hover:text-leaf"><Globe size={14} /> Website</a>}
            </div>
            <p className="mt-3 text-xs text-muted">
              Prefers <b className="text-text">{r.preferred_contact}</b> · Students <b className="text-text">{r.student_count ?? "-"}</b> · Start <b className="text-text">{r.timeline ?? "-"}</b>
              {r.country ? <> · {r.country}</> : null}
            </p>
            {r.interests.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {r.interests.map((i) => <span key={i} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">{i.replace(/-/g, " ")}</span>)}
              </div>
            )}
            {r.message && <p className="mt-3 whitespace-pre-line rounded-xl bg-base/60 p-3 text-sm">{r.message}</p>}
            <ActionForm action={updateUniversityRequest.bind(null, r.id)} className="mt-4 space-y-2">
              <div className="flex gap-2">
                <select name="status" defaultValue={r.status} className="field w-40 capitalize">
                  {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <SubmitButton>Update</SubmitButton>
              </div>
              <textarea name="owner_notes" defaultValue={r.owner_notes ?? ""} rows={2} className="field text-sm" placeholder="Call notes, quote sent, next steps..." />
            </ActionForm>
          </article>
        ))}
      </div>
    </main>
  );
}
