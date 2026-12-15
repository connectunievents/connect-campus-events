import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { EVENT_SELECT, SPONSOR_PROFILE_SELECT, type EventWithUni, type SponsorProfile } from "@/lib/types";
import { interpretQuery, offeringById } from "@/lib/taxonomy";

const clean = (s: string) => s.replace(/[%_,(){}"\\]/g, " ").trim();
const list = (xs: string[]) => `{${xs.map((x) => x.replace(/[^a-z0-9_-]/gi, "")).join(",")}}`;
/** Postgres "column does not exist" / PostgREST "unknown column": the categories migration is not applied yet. */
const missingColumn = (e: { code?: string } | null) => e?.code === "42703" || e?.code === "PGRST204" || e?.code === "PGRST100";

/**
 * Events matching free text: title/summary words, the categories the words point at
 * ("concert" -> music) and the sponsor needs an organiser listed ("drinks").
 */
export async function searchEvents(q: string, opts: { category?: string; universityIds?: string[]; limit?: number } = {}): Promise<EventWithUni[]> {
  if (!isSupabaseConfigured) return [];
  const term = clean(q);
  const { categories, offerings } = interpretQuery(q);
  const supabase = await createClient();

  const run = async (withNeeds: boolean) => {
    let query = supabase
      .from("events")
      .select(EVENT_SELECT)
      .eq("status", "published")
      .gte("starts_at", new Date(Date.now() - 6 * 3600_000).toISOString())
      .order("starts_at", { ascending: true })
      .limit(opts.limit ?? 60);
    if (opts.category && opts.category !== "all") query = query.eq("category", opts.category);
    if (opts.universityIds) query = query.in("university_id", opts.universityIds.length ? opts.universityIds : ["00000000-0000-0000-0000-000000000000"]);
    const ors: string[] = [];
    if (term) ors.push(`title.ilike.%${term}%`, `summary.ilike.%${term}%`, `venue.ilike.%${term}%`);
    if (categories.length) ors.push(`category.in.(${categories.join(",")})`);
    if (withNeeds && offerings.length) ors.push(`needs.ov.${list(offerings)}`);
    if (ors.length) query = query.or(ors.join(","));
    return query;
  };

  let { data, error } = await run(true);
  if (missingColumn(error)) ({ data, error } = await run(false));
  const now = Date.now();
  const rows = ((data ?? []) as EventWithUni[]).filter((e) => {
    const end = e.ends_at ? new Date(e.ends_at).getTime() : new Date(e.starts_at).getTime() + 4 * 3600_000;
    return end >= now;
  });
  // Direct title hits first, then category / needs matches.
  const t = term.toLowerCase();
  return rows.sort((a, b) => Number(b.title.toLowerCase().includes(t)) - Number(a.title.toLowerCase().includes(t)));
}

export type SponsorHit = SponsorProfile & { offerings?: string[] };

/**
 * Sponsors that provide what was searched. Offerings are what the sponsor brings
 * (music, drinks, clothing); interests are the event types they like to back.
 */
export async function searchSponsors(opts: { q?: string; offering?: string; industry?: string; limit?: number }): Promise<SponsorHit[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const term = clean(opts.q ?? "");
  const { categories, offerings } = interpretQuery(opts.q);
  const wanted = [...new Set([...(opts.offering ? [opts.offering] : []), ...offerings])];

  const run = async (withOfferings: boolean) => {
    let query = supabase
      .from("sponsor_profiles")
      .select(withOfferings ? `${SPONSOR_PROFILE_SELECT}, offerings` : SPONSOR_PROFILE_SELECT)
      .eq("is_published", true)
      .eq("is_hidden", false)
      .order("updated_at", { ascending: false })
      .limit(opts.limit ?? 100);
    if (opts.industry) query = query.eq("industry", opts.industry);
    if (opts.offering && withOfferings) query = query.contains("offerings", [opts.offering]);
    // Before the migration: approximate an offering by the event types it usually serves.
    else if (opts.offering) query = query.overlaps("interests", offeringById(opts.offering)?.events ?? []);
    const ors: string[] = [];
    if (term) ors.push(`name.ilike.%${term}%`, `tagline.ilike.%${term}%`, `about.ilike.%${term}%`, `offer.ilike.%${term}%`);
    if (withOfferings && wanted.length) ors.push(`offerings.ov.${list(wanted)}`);
    if (categories.length) ors.push(`interests.ov.${list(categories)}`);
    if (ors.length) query = query.or(ors.join(","));
    return query;
  };

  let { data, error } = await run(true);
  if (missingColumn(error)) ({ data, error } = await run(false));
  const rows = (data ?? []) as unknown as SponsorHit[];
  // Sponsors that list the searched offering rank above loose text matches.
  return rows.sort((a, b) => overlap(b.offerings, wanted) - overlap(a.offerings, wanted));
}

const overlap = (have: string[] | undefined, want: string[]) => (have ?? []).filter((x) => want.includes(x)).length;
