import Link from "next/link";
import { ArrowRight, SearchX, Star } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getFollowedIds, listEvents, searchUniversities } from "@/lib/queries";
import { searchEvents, searchSponsors } from "@/lib/search";
import { EventRow } from "@/components/event-card";
import { EmptyState, PageTitle } from "@/components/ui";
import { SearchBox } from "@/components/search-box";
import { FollowButton } from "@/components/follow-button";
import { UniLogo } from "@/components/uni-logo";
import { SponsorCard } from "@/components/sponsor-card";
import { CATEGORIES } from "@/lib/types";
import { interpretQuery, offeringLabel } from "@/lib/taxonomy";

export const metadata = { title: "Explore" };

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const category = sp.category ?? "all";
  const user = await getCurrentUser();
  const followed = await getFollowedIds(user?.id);
  const mineOnly = sp.mine === "1" && followed.length > 0;
  const meaning = interpretQuery(q);
  const universityIds = mineOnly ? followed : undefined;

  const [unis, events, sponsors] = await Promise.all([
    searchUniversities(q, q ? 20 : 50),
    q ? searchEvents(q, { category, universityIds }) : listEvents({ category, universityIds, limit: 60 }),
    // One search bar for everything: "music" also surfaces sponsors that provide music.
    q || category !== "all" ? searchSponsors({ q: q ?? CATEGORIES.find((c) => c.id === category)?.label, limit: 9 }) : Promise.resolve([]),
  ]);

  const chip = (id: string, mine = mineOnly) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (id !== "all") p.set("category", id);
    if (mine) p.set("mine", "1");
    return `/explore${p.size ? `?${p}` : ""}`;
  };
  const understood = [...meaning.categories.map((c) => CATEGORIES.find((x) => x.id === c)?.label ?? c), ...meaning.offerings.map(offeringLabel)];

  return (
    <main className="animate-fade-up">
      <PageTitle title="Explore" subtitle="Search events, universities and the sponsors behind them." />
      <div className="px-4">
        <SearchBox defaultValue={q} />
        {understood.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            Also showing: <span className="font-semibold text-text">{[...new Set(understood)].slice(0, 5).join(", ")}</span>
          </p>
        )}
      </div>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4">
        {followed.length > 0 && (
          <Link
            href={chip(category, !mineOnly)}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${mineOnly ? "bg-leaf text-ink" : "border border-line card-glass text-muted"}`}
          >
            <Star size={14} /> Following
          </Link>
        )}
        {CATEGORIES.map((c) => (
          <Link
            key={c.id}
            href={chip(c.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              category === c.id ? "bg-text text-ink" : "border border-line card-glass text-muted hover:text-text"
            }`}
          >
            {c.label}
          </Link>
        ))}
      </div>

      {unis.length > 0 && category === "all" && !mineOnly && (
        <section id="universities" className="mt-6 scroll-mt-6">
          <h2 className="mb-2 px-4 text-sm font-semibold uppercase tracking-widest text-muted">Universities</h2>
          <ul className="grid divide-y divide-line/60 px-4 sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0 lg:grid-cols-3">
            {unis.map((u) => (
              <li key={u.id} className="flex items-center gap-3 py-3">
                <Link href={`/u/${u.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <UniLogo uni={u} size={48} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{u.name}</span>
                    <span className="block truncate text-xs text-muted">{[u.city, u.country].filter(Boolean).join(", ")}</span>
                  </span>
                </Link>
                <FollowButton universityId={u.id} initial={followed.includes(u.id)} signedIn={Boolean(user)} compact />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-2 px-4 text-sm font-semibold uppercase tracking-widest text-muted">
          {q ? `Events matching “${q}”` : "Upcoming events"}
        </h2>
        {events.length ? (
          <div className="grid gap-1 px-2 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e) => (
              <EventRow key={e.id} e={e} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<SearchX />} title="No events found" body="Try another word or category." />
        )}
      </section>

      {sponsors.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex items-end justify-between px-4">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted">
              {meaning.offerings.length ? `Sponsors who provide ${offeringLabel(meaning.offerings[0])}` : "Related sponsors"}
            </h2>
            <Link
              href={`/sponsors?${new URLSearchParams(meaning.offerings[0] ? { offering: meaning.offerings[0] } : q ? { q } : {})}`}
              className="flex items-center gap-1 text-sm font-semibold text-leaf"
            >
              All sponsors <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-3">
            {sponsors.map((p) => (
              <SponsorCard key={p.id} p={p} highlight={meaning.offerings} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
