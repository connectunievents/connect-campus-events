import Link from "next/link";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { getSiteData } from "@/lib/site";
import { OFFERINGS } from "@/lib/taxonomy";
import { REQUEST_KINDS, type RequestKind } from "@/lib/uni-requests";
import { SitePopups } from "@/components/site/popups";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { CookieConsent } from "@/components/site/cookie-consent";
import { UniversityBar } from "@/components/site/university-bar";
import { Reveal } from "@/components/site/landing-bits";
import { btn, eyebrow, h2, lead } from "@/components/site/styles";
import { RequestForm } from "./request-form";

export const metadata: Metadata = {
  title: "For universities",
  description: "Bring Connect to your campus: ticketing, rotating QR entry, a university page and sponsors matched by category. Join, license or buy the platform.",
};

const PLANS: { kind: RequestKind; name: string; tag: string; body: string; points: string[]; featured?: boolean }[] = [
  {
    kind: "partner",
    name: "Partner",
    tag: "Join the network",
    body: "Your university gets its own page and admin console on Connect, alongside other campuses.",
    points: ["University page and logo", "Admin, organiser and scanner roles", "Ticketing, waitlists and refunds", "Sponsor directory and messaging"],
  },
  {
    kind: "license",
    name: "License",
    tag: "Your own branded copy",
    body: "A dedicated Connect for your institution, under your name and domain, renewed yearly.",
    points: ["Everything in Partner", "Your domain, colours and app icon", "Private sponsor network", "Priority support and updates"],
    featured: true,
  },
  {
    kind: "purchase",
    name: "Buy outright",
    tag: "Own the platform",
    body: "Acquire the platform and run it on your own infrastructure, with a full technical handover.",
    points: ["Full source code and data model", "Deployment on your servers", "Handover sessions for your IT team", "Optional maintenance contract"],
  },
];

const FEATURES = [
  { title: "Admin console", body: "Events, ticket types, team roles and settings for each university." },
  { title: "Rotating QR tickets", body: "Codes refresh every few seconds, so screenshots fail at the gate." },
  { title: "Gate scanner", body: "Any phone becomes a scanner with clear accept and reject results." },
  { title: "Event brief", body: "Four quick questions record what each event needs from sponsors." },
  { title: "Sponsors by category", body: `${OFFERINGS.length} categories, from music and drinks to clothing and internships.` },
  { title: "Attendance", body: "Live check-ins, attendee exports and waitlists for capacity events." },
];

const FAQ = [
  ["How long does it take to get started?", "A partner university can publish its first event the same week. A licensed or purchased copy usually takes a few weeks, depending on branding and hosting."],
  ["Do students need to download anything?", "No app store is needed. Connect installs from the browser in two taps and tickets work offline."],
  ["How do sponsors find our events?", "When you create an event, a short brief records what you need (music, drinks, merchandise). Sponsors choose the categories they provide, so matches appear automatically."],
  ["Can we keep some events private?", "Yes. Students-only events are visible only to people signed in with your university email domain."],
  ["How is pricing decided?", "It depends on the option and your number of students. Send a request and we will reply with a quote."],
];

export default async function ForUniversities({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  const initialKind = (REQUEST_KINDS as readonly string[]).includes(kind ?? "") ? (kind as RequestKind) : "partner";
  const { user, events, unis, uniOptions } = await getSiteData();

  return (
    <SitePopups unis={uniOptions} signedIn={Boolean(user)} totalEvents={events.length} autoQuiz={false}>
      <SiteHeader
        user={user ? { name: user.fullName, avatarUrl: user.avatarUrl } : null}
        unis={uniOptions}
        events={events.slice(0, 3).map((e) => ({ id: e.id, title: e.title, starts_at: e.starts_at, cover_url: e.cover_url, uni: e.universities?.short_name ?? null }))}
      />
      <main className="site overflow-x-clip">
        <section className="px-5 pb-8 pt-36 text-center sm:pt-44">
          <div className="animate-fade-up">
            <p className={eyebrow}>For universities</p>
            <h1 className="mx-auto mt-4 max-w-4xl text-[clamp(2.4rem,6vw,4.5rem)] font-semibold leading-[1.03] text-text">Run every campus event from one place.</h1>
            <p className="mx-auto mt-6 max-w-2xl text-[1.125rem] leading-relaxed text-muted">
              Ticketing, gate scanning, attendee lists and sponsors matched to each event. Join the Connect network, license your own copy, or buy the platform outright.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a href="#request" className={btn.primary}>Contact sales</a>
              <a href="#plans" className={btn.secondary}>Compare options</a>
            </div>
          </div>
        </section>

        <UniversityBar unis={unis} label="Already on Connect" />

        <section className="border-t hairline px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <p className={eyebrow}>What you get</p>
            <h2 className={h2}>Everything an events office needs.</h2>
          </Reveal>
          <div className="mx-auto mt-16 grid max-w-5xl gap-x-10 gap-y-12 text-center sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 0.05}>
                <h3 className="text-lg font-semibold text-text">{f.title}</h3>
                <p className="mx-auto mt-2 max-w-xs leading-relaxed text-muted">{f.body}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="plans" className="scroll-mt-20 border-t hairline px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <p className={eyebrow}>Options</p>
            <h2 className={h2}>Choose how you want Connect.</h2>
            <p className={lead}>Every option includes setup help. Pricing depends on your size, so we quote each campus personally.</p>
          </Reveal>
          <div className="mx-auto mt-14 grid max-w-5xl gap-5 lg:grid-cols-3">
            {PLANS.map((p, i) => (
              <Reveal key={p.kind} delay={i * 0.06}>
                <div className={`flex h-full flex-col rounded-2xl border p-8 text-center ${p.featured ? "surface-2 border-leaf/40" : "surface hairline"}`}>
                  <p className={`text-sm font-medium ${p.featured ? "text-leaf" : "text-muted"}`}>{p.tag}</p>
                  <h3 className="mt-2 text-2xl font-semibold text-text">{p.name}</h3>
                  <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{p.body}</p>
                  <ul className="mt-7 flex-1 space-y-2.5 border-t hairline pt-6 text-sm text-text">
                    {p.points.map((pt) => (
                      <li key={pt} className="flex items-center justify-center gap-2"><Check size={15} className="shrink-0 text-leaf" /> {pt}</li>
                    ))}
                  </ul>
                  <Link href={`/for-universities?kind=${p.kind}#request`} scroll={false} className={`mt-8 ${p.featured ? btn.primary : btn.secondary}`}>
                    Ask about {p.name}
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="request" className="scroll-mt-20 border-t hairline px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <p className={eyebrow}>Contact sales</p>
            <h2 className={h2}>Talk to the Connect team.</h2>
            <p className={lead}>Tell us about your campus. We reply within two working days with next steps and a quote. No commitment.</p>
          </Reveal>
          <div className="mx-auto mt-12 max-w-2xl">
            <RequestForm key={initialKind} initialKind={initialKind} />
          </div>
        </section>

        <section className="border-t hairline px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <h2 className={h2}>Questions universities ask.</h2>
          </Reveal>
          <div className="mx-auto mt-12 max-w-2xl divide-y divide-white/[0.08] border-y hairline">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left font-medium text-text">
                  {q}
                  <span className="text-xl font-light leading-none text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-left leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
      <CookieConsent />
    </SitePopups>
  );
}
