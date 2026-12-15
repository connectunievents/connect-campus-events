"use client";
import { useActionState, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { submitUniversityRequest, type RequestState } from "./actions";
import type { RequestKind } from "@/lib/uni-requests";
import { btn } from "@/components/site/styles";

const KINDS: { id: RequestKind; title: string }[] = [
  { id: "partner", title: "Join Connect" },
  { id: "license", title: "License" },
  { id: "purchase", title: "Buy outright" },
  { id: "demo", title: "Book a demo" },
];

const USES = [
  { id: "ticketing", label: "Ticketing" },
  { id: "qr-entry", label: "Gate entry" },
  { id: "sponsors", label: "Sponsor matching" },
  { id: "branded-page", label: "University page" },
  { id: "student-only", label: "Students-only events" },
  { id: "analytics", label: "Attendance reports" },
  { id: "white-label", label: "Own domain and branding" },
];

export function RequestForm({ initialKind = "partner" }: { initialKind?: RequestKind }) {
  const [state, action, pending] = useActionState<RequestState, FormData>(submitUniversityRequest, {});
  const [kind, setKind] = useState<RequestKind>(initialKind);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};

  if (state.ok) {
    return (
      <div className="surface rounded-2xl border hairline px-8 py-14 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-leaf text-ink">
          <Check size={24} strokeWidth={2.5} />
        </span>
        <h3 className="mt-6 text-2xl font-semibold text-text">Request received</h3>
        <p className="mx-auto mt-2 max-w-sm leading-relaxed text-muted">Thank you. The Connect team will reply within two working days using your preferred contact method.</p>
      </div>
    );
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} defaultValue={v[name]} className="field" aria-invalid={Boolean(err[name])} aria-describedby={err[name] ? `${name}-err` : undefined} {...props} />
      {err[name] && <p id={`${name}-err`} className="mt-1.5 text-xs text-danger">{err[name]}</p>}
    </div>
  );

  return (
    <form action={action} className="surface space-y-7 rounded-2xl border hairline p-6 sm:p-9">
      <fieldset className="text-center">
        <legend className="label mx-auto">What are you interested in?</legend>
        <div className="mt-1 inline-flex flex-wrap justify-center gap-1 rounded-full border hairline p-1">
          {KINDS.map(({ id, title }) => (
            <label
              key={id}
              className={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-leaf ${kind === id ? "bg-text text-ink" : "text-muted hover:text-text"}`}
            >
              <input type="radio" name="kind" value={id} checked={kind === id} onChange={() => setKind(id)} className="sr-only" />
              {title}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        {field("institution", "University or institution", { required: true, autoComplete: "organization" })}
        {field("website_url", "Website", { placeholder: "university.edu", inputMode: "url" })}
        {field("contact_name", "Full name", { required: true, autoComplete: "name" })}
        {field("role_title", "Job title", { placeholder: "Director of Student Life", autoComplete: "organization-title" })}
        {field("email", "Work email", { required: true, type: "email", autoComplete: "email" })}
        {field("phone", "Phone or WhatsApp (optional)", { type: "tel", autoComplete: "tel" })}
        {field("country", "Country", { autoComplete: "country-name" })}
        <div>
          <label className="label" htmlFor="student_count">Number of students</label>
          <select id="student_count" name="student_count" defaultValue={v.student_count ?? ""} className="field">
            <option value="">Select</option>
            {["Under 2,000", "2,000 to 10,000", "10,000 to 25,000", "25,000+"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="timeline">When would you like to start?</label>
          <select id="timeline" name="timeline" defaultValue={v.timeline ?? ""} className="field">
            <option value="">Just exploring</option>
            {["This month", "This semester", "Next semester", "Next academic year"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="preferred_contact">Preferred contact</label>
          <select id="preferred_contact" name="preferred_contact" defaultValue={v.preferred_contact ?? "email"} className="field">
            <option value="email">Email</option>
            <option value="phone">Phone call</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="label">What matters most (optional)</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {USES.map((u) => (
            <label key={u.id} className="cursor-pointer rounded-full border hairline px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-white/25 hover:text-text has-[:checked]:border-leaf/60 has-[:checked]:text-leaf has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-leaf">
              <input type="checkbox" name="interests" value={u.id} className="sr-only" />
              {u.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="message">Message (optional)</label>
        <textarea id="message" name="message" rows={4} maxLength={4000} defaultValue={v.message} className="field" placeholder="Events per semester, number of campuses, questions about pricing or ownership" />
      </div>

      {/* Honeypot for bots; hidden from people and screen readers. */}
      <input type="text" name="company_site" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      {state.error && <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{state.error}</p>}

      <div className="flex flex-col items-center gap-3 border-t hairline pt-7">
        <button disabled={pending} className={`${btn.primary} w-full sm:w-auto sm:min-w-[14rem]`}>
          {pending && <Loader2 size={16} className="animate-spin" />} Send request
        </button>
        <p className="text-center text-xs text-muted">We only use these details to reply to your request.</p>
      </div>
    </form>
  );
}
