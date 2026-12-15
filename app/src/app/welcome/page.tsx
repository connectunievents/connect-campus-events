import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Search } from "lucide-react";
import { getSiteData } from "@/lib/site";
import { CATEGORIES, type EventWithUni } from "@/lib/types";
import { OFFERING_GROUPS, OFFERINGS } from "@/lib/taxonomy";
import { priceFrom } from "@/lib/format";
import { SitePopups } from "@/components/site/popups";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { CookieConsent } from "@/components/site/cookie-consent";
import { Phone3D } from "@/components/site/phone-3d";
import { UniversityBar } from "@/components/site/university-bar";
import { InstallButton, PreviewWall, Reveal, SignInButton, StartNowButton } from "@/components/site/landing-bits";
import { btn, eyebrow, h2, lead } from "@/components/site/styles";

export const metadata: Metadata = {
  title: { absolute: "Connect: every campus event in one place" },
  description: "Discover university events, get tickets in seconds and walk in with a QR code. Universities run ticketing and find sponsors by category.",
};

const FALLBACK = "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&q=60";
// Up to 6 events open (about half when there are few); the rest wait behind the sign-in wall.
const openCount = (n: number) => (n > 12 ? 6 : Math.max(1, Math.ceil(n / 2)));
const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export default async function Welcome() {
  const { user, prefs, events, unis, uniOptions } = await getSiteData();
  const signedIn = Boolean(user);
  const shown = signedIn ? Math.min(events.length, 9) : openCount(events.length);
  const open = events.slice(0, shown);
  const locked = signedIn ? [] : events.slice(shown, shown + 6);
  const hidden = Math.max(0, events.length - shown);
  const picked = prefs && prefs.role !== "sponsor" ? CATEGORIES.filter((c) => prefs.interests.includes(c.id)).map((c) => c.label) : [];
  const prefUni = prefs?.uni ? unis.find((u) => u.slug === prefs.uni) : undefined;
  const personal = picked.length > 0 || Boolean(prefUni);

  return (
    <SitePopups unis={uniOptions} signedIn={signedIn} totalEvents={events.length}>
      <SiteHeader
        user={user ? { name: user.fullName, avatarUrl: user.avatarUrl } : null}
        unis={uniOptions}
        events={events.slice(0, 3).map((e) => ({ id: e.id, title: e.title, starts_at: e.starts_at, cover_url: e.cover_url, uni: e.universities?.short_name ?? e.universities?.name ?? null }))}
      />

      <main className="site overflow-x-clip">
        {/* Hero: centred message, one primary action, the real product underneath */}
        <section className="relative px-5 pt-32 text-center sm:pt-40">
          {/* (pure CSS fade: the hero must not wait for JavaScript) */}
          <h1 className="animate-fade-up mx-auto max-w-4xl text-[clamp(2.5rem,6.4vw,4.75rem)] font-semibold leading-[1.02] text-text">
            Every campus event,
            <br className="hidden sm:block" /> in one place.
          </h1>
          <div className="animate-fade-up [animation-delay:80ms]">
            <p className="mx-auto mt-6 max-w-xl text-[1.125rem] leading-relaxed text-muted">
              See what is on across {unis.length > 1 ? `${unis.length} universities` : "your university"}, get tickets in seconds, and walk in with a QR code that cannot be copied.
            </p>
          </div>
          <div className="animate-fade-up [animation-delay:160ms]">
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <StartNowButton />
              <a href="#events" className={btn.secondary}>Browse events</a>
            </div>
            <p className="mt-4 text-sm text-muted/80">Free for students. Nothing to download from a store.</p>
          </div>

          <div className="relative mx-auto mt-6 h-[clamp(30rem,72vh,44rem)] max-w-3xl">
            <div className="spotlight absolute left-1/2 top-[48%] h-[80%] w-[90%] -translate-x-1/2 -translate-y-1/2" aria-hidden />
            <Phone3D className="h-full w-full" />
          </div>
        </section>

        <UniversityBar unis={unis} label="Events from universities across Lebanon" />

        {/* Events preview with the sign-in wall */}
        <section id="events" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <p className={eyebrow}>{personal ? "Picked for you" : "Coming up"}</p>
            <h2 className={h2}>
              {personal ? `${picked.length ? picked.slice(0, 3).join(", ") : "Events"}${prefUni ? ` at ${prefUni.short_name ?? prefUni.name}` : ""}` : "What students are going to"}
            </h2>
            <div className="mt-7 flex flex-wrap justify-center gap-2">
              {CATEGORIES.slice(1, 8).map((c) => (
                <Link
                  key={c.id}
                  href={`/explore?category=${c.id}`}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${prefs?.interests.includes(c.id) ? "border-leaf/60 text-leaf" : "hairline text-muted hover:border-white/25 hover:text-text"}`}
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </Reveal>

          {open.length > 0 ? (
            <div className="mt-14 flex flex-wrap justify-center gap-x-6 gap-y-12">
              {open.map((e, i) => (
                <Reveal key={e.id} delay={(i % 3) * 0.05} className="w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)]">
                  <EventCard e={e} priority={i < 3} />
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="mt-14 text-center text-muted">New events are on their way. Follow a university to hear first.</p>
          )}

          {locked.length > 0 && (
            <div className="mt-12">
              <PreviewWall
                signedIn={signedIn}
                hidden={hidden}
                locked={
                  <div className="flex flex-wrap justify-center gap-x-6 gap-y-12">
                    {locked.map((e) => <div key={e.id} className="w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)]"><EventCard e={e} /></div>)}
                  </div>
                }
              />
            </div>
          )}
          {signedIn && (
            <div className="mt-14 text-center">
              <Link href="/explore" className={btn.secondary}>See all events <ArrowRight size={16} /></Link>
            </div>
          )}
        </section>

        {/* How it works */}
        <section className="border-t hairline px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <p className={eyebrow}>How it works</p>
            <h2 className={h2}>From finding it to getting in.</h2>
          </Reveal>
          <div className="mx-auto mt-16 grid max-w-5xl gap-12 text-center md:grid-cols-3 md:gap-10">
            {[
              { n: "01", title: "Discover", body: "Follow your universities and see live and upcoming events, sorted around what you like." },
              { n: "02", title: "Get your ticket", body: "Free or paid, a few taps. Students-only events unlock with your university email." },
              { n: "03", title: "Walk right in", body: "Show a QR code that refreshes every few seconds, so screenshots and resold copies do not work." },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 0.06}>
                <p className="font-mono text-xs text-leaf">{s.n}</p>
                <h3 className="mt-3 text-xl font-semibold text-text">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-xs leading-relaxed text-muted">{s.body}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* One search for events and sponsors */}
        <section className="border-t hairline px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <p className={eyebrow}>One search</p>
            <h2 className={`${h2} mx-auto max-w-2xl`}>Search &ldquo;music&rdquo; and get the concerts, and the sponsors who bring the sound.</h2>
            <p className={lead}>Sponsors choose the categories they provide, so students find events and universities find partners with the same search.</p>
            <form action="/explore" className="mx-auto mt-9 flex max-w-lg items-center gap-2 rounded-full border hairline bg-white/[0.03] p-1.5 pl-5 transition-colors focus-within:border-leaf/60">
              <Search size={18} className="shrink-0 text-muted" />
              <input name="q" placeholder="Music, food, hackathon, hoodies" className="min-w-0 flex-1 bg-transparent py-2 text-[0.9375rem] text-text outline-none placeholder:text-muted/70" aria-label="Search events and sponsors" />
              <button className={btn.primarySm}>Search</button>
            </form>
          </Reveal>
          <div className="mx-auto mt-16 grid max-w-5xl gap-x-8 gap-y-10 text-center sm:grid-cols-2 lg:grid-cols-3">
            {OFFERING_GROUPS.map((g, i) => (
              <Reveal key={g.id} delay={(i % 3) * 0.05}>
                <p className="font-semibold text-text">{g.label}</p>
                <p className="mt-1 text-sm text-muted">
                  {OFFERINGS.filter((o) => o.group === g.id).map((o, j, arr) => (
                    <span key={o.id}>
                      <Link href={`/explore?q=${encodeURIComponent(o.keywords[0])}`} className="transition-colors hover:text-text">{o.label}</Link>
                      {j < arr.length - 1 ? ", " : ""}
                    </span>
                  ))}
                </p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Audiences */}
        <section className="border-t hairline px-5 py-24 sm:px-8">
          <Reveal className="text-center">
            <p className={eyebrow}>Built for the whole campus</p>
            <h2 className={h2}>Universities and sponsors, too.</h2>
          </Reveal>
          <div className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-2">
            <Reveal>
              <div className="surface flex h-full flex-col items-center rounded-2xl border hairline px-8 py-12 text-center">
                <h3 className="text-2xl font-semibold text-text">For universities</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-muted">An admin console, ticketing with gate scanning, attendee lists and sponsors matched to each event. Join, license or buy the platform.</p>
                <div className="mt-8 flex flex-wrap justify-center gap-2.5">
                  <Link href="/for-universities" className={btn.primary}>Learn more</Link>
                  <Link href="/for-universities#request" className={btn.secondary}>Contact sales</Link>
                </div>
              </div>
            </Reveal>
            <Reveal delay={0.06}>
              <div className="surface flex h-full flex-col items-center rounded-2xl border hairline px-8 py-12 text-center">
                <h3 className="text-2xl font-semibold text-text">For sponsors</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-muted">Choose what you provide, from music and drinks to clothing and internships. Universities searching for it find you first.</p>
                <div className="mt-8 flex flex-wrap justify-center gap-2.5">
                  <Link href="/sponsor-hub" className={btn.light}>Become a sponsor</Link>
                  <Link href="/sponsors" className={btn.secondary}>Browse sponsors</Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Closing call to action, with the app */}
        <section className="border-t hairline px-5 py-28 text-center sm:px-8">
          <Reveal>
            <h2 className="mx-auto max-w-3xl text-[clamp(2rem,4.6vw,3.25rem)] font-semibold leading-[1.08] text-text">Your next night out is already on Connect.</h2>
            <p className={lead}>Install it from your browser in two taps. It opens full screen and your tickets work offline.</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              {signedIn ? <Link href="/" className={btn.primary}>Open the app</Link> : <SignInButton className={btn.primary}>Create free account</SignInButton>}
              <InstallButton />
            </div>
          </Reveal>
        </section>
      </main>

      <SiteFooter />
      <CookieConsent />
    </SitePopups>
  );
}

function EventCard({ e, priority = false }: { e: EventWithUni; priority?: boolean }) {
  const price = priceFrom(e.ticket_types);
  const uni = e.universities?.short_name ?? e.universities?.name;
  return (
    <Link href={`/e/${e.id}`} className="group block">
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-surface">
        <Image
          src={e.cover_url || FALLBACK}
          alt=""
          fill
          priority={priority}
          sizes="(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {when(e.starts_at)}
            {uni ? ` · ${uni}` : ""}
          </p>
          <h3 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug text-text transition-colors group-hover:text-leaf">{e.title}</h3>
          <p className="mt-1 truncate text-sm text-muted">{e.venue ?? e.campus ?? "On campus"}</p>
        </div>
        {price && <span className="shrink-0 text-sm font-medium text-text">{price}</span>}
      </div>
    </Link>
  );
}
