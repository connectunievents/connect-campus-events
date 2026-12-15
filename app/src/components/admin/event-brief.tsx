"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, ClipboardList, Pencil, Users } from "lucide-react";
import { EventForm } from "./event-form";
import type { FormState } from "@/app/admin/actions";
import { countSponsorsFor } from "@/app/admin/actions";
import { CATEGORIES, type EventRow } from "@/lib/types";
import { OFFERINGS, offeringLabel, offeringsForCategory } from "@/lib/taxonomy";

const CROWDS = [
  { id: "small", label: "Under 50", hint: "Workshop, club meeting", cap: 50 },
  { id: "medium", label: "50 to 200", hint: "Talk, social night", cap: 200 },
  { id: "large", label: "200 to 500", hint: "Fair, concert", cap: 500 },
  { id: "huge", label: "500+", hint: "Festival, big match", cap: 1000 },
] as const;

const AUDIENCES = [
  { id: "public", label: "Everyone", hint: "Any student can see it and get a ticket" },
  { id: "students", label: "Our students only", hint: "Needs your university email" },
] as const;

const PRICING = [
  { id: "free", label: "Free" },
  { id: "paid", label: "Paid tickets" },
  { id: "unsure", label: "Not decided" },
] as const;

type Answers = { category: string; crowd: string; needs: string[]; audience: string; pricing: string };

/**
 * Four quick taps before the event form: what kind of event, how big, what sponsors
 * should bring, and who it is for. Answers prefill the form, are stored with the event,
 * and drive the sponsor matching shown on the event page.
 */
export function EventBrief({ slug, action }: { slug: string; action: (p: FormState, f: FormData) => Promise<FormState> }) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [a, setA] = useState<Answers>({ category: "", crowd: "", needs: [], audience: "public", pricing: "" });
  const [match, setMatch] = useState<{ total: number; names: string[] } | null>(null);
  const [, start] = useTransition();

  const suggested = useMemo(() => (a.category ? offeringsForCategory(a.category).slice(0, 8) : OFFERINGS.slice(0, 8)), [a.category]);
  const visible = showAll ? OFFERINGS : [...suggested, ...OFFERINGS.filter((o) => a.needs.includes(o.id) && !suggested.includes(o))];

  // Live feedback: how many sponsors on Connect provide what they picked.
  useEffect(() => {
    if (!a.needs.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear stale count
      setMatch(null);
      return;
    }
    const t = setTimeout(() => start(async () => setMatch(await countSponsorsFor(slug, a.needs))), 350);
    return () => clearTimeout(t);
  }, [a.needs, slug]);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((x) => ({ ...x, [k]: v }));
  const toggleNeed = (id: string) => set("needs", a.needs.includes(id) ? a.needs.filter((x) => x !== id) : [...a.needs, id]);
  const next = () => (step < 3 ? setStep(step + 1) : setDone(true));

  if (done) {
    const defaults: Partial<EventRow> = {
      category: a.category || "general",
      visibility: a.audience === "students" ? "students" : "public",
      max_attendees: CROWDS.find((c) => c.id === a.crowd)?.cap ?? null,
    };
    return (
      <EventForm action={action} defaults={defaults}>
        <input type="hidden" name="brief_present" value="1" />
        {a.needs.map((n) => (
          <input key={n} type="hidden" name="needs" value={n} />
        ))}
        <input type="hidden" name="brief_crowd" value={a.crowd} />
        <input type="hidden" name="brief_audience" value={a.audience} />
        <input type="hidden" name="brief_pricing" value={a.pricing} />
        <div className="rounded-2xl border border-leaf/30 bg-leaf/5 p-5">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-bold"><ClipboardList size={18} className="text-leaf" /> Event brief</p>
            <button type="button" onClick={() => { setDone(false); setStep(0); }} className="flex items-center gap-1 text-xs font-semibold text-muted hover:text-text">
              <Pencil size={12} /> Edit
            </button>
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row k="Type" v={CATEGORIES.find((c) => c.id === a.category)?.label ?? "Other"} />
            <Row k="Crowd" v={CROWDS.find((c) => c.id === a.crowd)?.label ?? "Not sure"} />
            <Row k="For" v={AUDIENCES.find((x) => x.id === a.audience)!.label} />
            <Row k="Tickets" v={PRICING.find((x) => x.id === a.pricing)?.label ?? "Not decided"} />
          </dl>
          {a.needs.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {a.needs.map((n) => (
                <span key={n} className="rounded-full bg-leaf/15 px-2.5 py-0.5 text-xs font-semibold text-leaf">{offeringLabel(n)}</span>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-muted">After you create the draft, matching sponsors appear on the event page.</p>
        </div>
      </EventForm>
    );
  }

  const canNext = [a.category, a.crowd, "ok", a.audience && a.pricing][step];
  const questions = ["What kind of event is it?", "How many people do you expect?", "What would you like sponsors to bring?", "Who is it for?"];

  return (
    <div className="mx-auto max-w-2xl rounded-[1.75rem] border border-line card-glass p-6 sm:p-8">
      <div className="flex items-center justify-between text-xs font-semibold text-muted">
        <span>Quick brief · {step + 1} of 4</span>
        <button onClick={() => setDone(true)} className="hover:text-text">Skip to the form</button>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div className="h-full rounded-full bg-leaf" initial={false} animate={{ width: `${((step + 1) / 4) * 100}%` }} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.18 }} className="mt-6">
          <h3 className="text-2xl font-bold tracking-tight">{questions[step]}</h3>

          {step === 0 && (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CATEGORIES.slice(1).map((c) => (
                <Tile key={c.id} on={a.category === c.id} onClick={() => { set("category", c.id); setStep(1); }}>
                  {c.label}
                </Tile>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {CROWDS.map((c) => (
                <Tile key={c.id} on={a.crowd === c.id} onClick={() => { set("crowd", c.id); setStep(2); }}>
                  <span className="flex items-center gap-2"><Users size={16} className="text-leaf" /> {c.label}</span>
                  <span className="mt-0.5 block text-xs font-normal text-muted">{c.hint}</span>
                </Tile>
              ))}
            </div>
          )}

          {step === 2 && (
            <>
              <p className="mt-1 text-sm text-muted">Tap all that apply. We will match you with sponsors who provide them.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {visible.map((o) => {
                  const on = a.needs.includes(o.id);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => toggleNeed(o.id)}
                      aria-pressed={on}
                      className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${on ? "border-leaf bg-leaf text-ink" : "border-line text-muted hover:border-leaf/60 hover:text-text"}`}
                    >
                      {on && <Check size={14} />} {o.label}
                    </button>
                  );
                })}
                {!showAll && (
                  <button type="button" onClick={() => setShowAll(true)} className="rounded-full px-3.5 py-2 text-sm font-semibold text-leaf hover:underline">
                    Show all {OFFERINGS.length}
                  </button>
                )}
              </div>
              <p className="mt-4 min-h-5 text-sm text-muted">
                {match
                  ? match.total > 0
                    ? <>
                        <b className="text-leaf">{match.total}</b> sponsor{match.total === 1 ? "" : "s"} on Connect provide{match.total === 1 ? "s" : ""} this{match.names.length ? `, including ${match.names.join(", ")}` : ""}.
                      </>
                    : "No listed sponsors match yet. We will still record what you need."
                  : a.needs.length ? "Checking sponsors..." : "You can skip this if you do not need sponsors."}
              </p>
            </>
          )}

          {step === 3 && (
            <div className="mt-5 space-y-5">
              <div className="grid gap-2 sm:grid-cols-2">
                {AUDIENCES.map((x) => (
                  <Tile key={x.id} on={a.audience === x.id} onClick={() => set("audience", x.id)}>
                    {x.label}
                    <span className="mt-0.5 block text-xs font-normal text-muted">{x.hint}</span>
                  </Tile>
                ))}
              </div>
              <div>
                <p className="label">Tickets</p>
                <div className="grid grid-cols-3 gap-2">
                  {PRICING.map((x) => (
                    <Tile key={x.id} on={a.pricing === x.id} onClick={() => set("pricing", x.id)}>{x.label}</Tile>
                  ))}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-8 flex items-center justify-between">
        <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="flex items-center gap-1 text-sm font-semibold text-muted hover:text-text disabled:opacity-0">
          <ArrowLeft size={16} /> Back
        </button>
        <button type="button" onClick={next} disabled={!canNext} className="flex items-center gap-2 rounded-2xl bg-leaf px-5 py-3 font-semibold text-ink transition active:scale-[0.98] disabled:opacity-40">
          {step === 3 ? "Continue to details" : step === 2 && !a.needs.length ? "Skip" : "Next"} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

function Tile({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-2xl border p-4 text-left font-semibold transition hover:border-leaf/60 ${on ? "border-leaf bg-leaf/10 text-text" : "border-line bg-white/[0.02] text-text"}`}
    >
      {children}
    </button>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{k}</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  );
}
