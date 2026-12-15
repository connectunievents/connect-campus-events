import Link from "next/link";
import { Handshake, Plus, SearchX } from "lucide-react";
import { searchSponsors } from "@/lib/search";
import { OFFERINGS, offeringLabel } from "@/lib/taxonomy";
import { getMySponsorProfile } from "@/lib/sponsors";
import { SponsorCard } from "@/components/sponsor-card";
import { EmptyState, PageTitle, buttonClass } from "@/components/ui";
import { INDUSTRIES } from "@/lib/types";

export const metadata = { title: "Sponsors directory", description: "Companies that sponsor university events. Browse profiles and reach out to collaborate." };

export default async function SponsorsDirectory({ searchParams }: { searchParams: Promise<{ q?: string; industry?: string; offering?: string }> }) {
  const { q, industry, offering: rawOffering } = await searchParams;
  const offering = OFFERINGS.some((o) => o.id === rawOffering) ? rawOffering : undefined;
  const mine = await getMySponsorProfile();
  // Universities look for sponsors by what they bring (music, drinks, clothing...) as well as by industry.
  const profiles = await searchSponsors({ q, industry, offering });

  const chip = (next: { industry?: string | null; offering?: string | null }) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    const ind = next.industry === undefined ? industry : next.industry;
    const off = next.offering === undefined ? offering : next.offering;
    if (ind) p.set("industry", ind);
    if (off) p.set("offering", off);
    return `/sponsors${p.size ? `?${p}` : ""}`;
  };

  return (
    <main className="animate-fade-up">
      <PageTitle title={offering ? `Sponsors: ${offeringLabel(offering)}` : "Sponsors"} subtitle="Companies ready to back campus events. Filter by what they provide and message them directly.">
        <Link href="/sponsor-hub" className={buttonClass(mine ? "outline" : "primary", "sm")}>
          {mine ? "My profile" : (<><Plus size={16} /> Join</>)}
        </Link>
      </PageTitle>

      <form action="/sponsors" className="px-4">
        {industry && <input type="hidden" name="industry" value={industry} />}
        {offering && <input type="hidden" name="offering" value={offering} />}
        <input name="q" defaultValue={q} placeholder="Music, drinks, hoodies, internships..." className="field" enterKeyHint="search" aria-label="Search sponsors" />
      </form>

      <p className="mt-4 px-4 text-xs font-bold uppercase tracking-widest text-muted">Provides</p>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto px-4">
        <Link href={chip({ offering: null })} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${!offering ? "bg-leaf text-ink" : "border border-line card-glass text-muted"}`}>
          Anything
        </Link>
        {OFFERINGS.map((o) => (
          <Link
            key={o.id}
            href={chip({ offering: o.id })}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${offering === o.id ? "bg-leaf text-ink" : "border border-line card-glass text-muted hover:text-text"}`}
          >
            {o.label}
          </Link>
        ))}
      </div>

      <p className="mt-4 px-4 text-xs font-bold uppercase tracking-widest text-muted">Industry</p>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto px-4">
        <Link href={chip({ industry: null })} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${!industry ? "bg-text text-ink" : "border border-line card-glass text-muted"}`}>
          All
        </Link>
        {INDUSTRIES.map((i) => (
          <Link
            key={i.id}
            href={chip({ industry: i.id })}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${industry === i.id ? "bg-text text-ink" : "border border-line card-glass text-muted hover:text-text"}`}
          >
            {i.label}
          </Link>
        ))}
      </div>

      <section className="mt-5 grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-3">
        {profiles.map((p) => (
          <SponsorCard key={p.id} p={p} highlight={offering ? [offering] : []} />
        ))}
      </section>
      {profiles.length === 0 && (
        <div className="mt-4">
          <EmptyState icon={q || industry || offering ? <SearchX /> : <Handshake />} title={q || industry || offering ? "No sponsors match" : "No sponsors yet"} body="Verified businesses appear here while their listing package is active.">
            <Link href="/sponsor-hub" className={buttonClass("primary", "sm")}>Become a sponsor</Link>
          </EmptyState>
        </div>
      )}

      {!mine && profiles.length > 0 && (
        <div className="mx-4 mt-8 rounded-[var(--radius-card)] border border-leaf/30 bg-gradient-to-br from-leaf/15 to-transparent p-5">
          <Handshake className="text-leaf" />
          <p className="mt-2 text-lg font-bold">Is your company a sponsor?</p>
          <p className="mt-1 text-sm text-muted">Verify your business and choose a listing package so universities and student clubs can find you and invite you to their events.</p>
          <Link href="/sponsor-hub" className={`${buttonClass("primary")} mt-4 w-full`}>Become a sponsor</Link>
        </div>
      )}
    </main>
  );
}
