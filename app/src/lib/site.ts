import "server-only";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { listEvents, searchUniversities } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { PREFS_COOKIE, parsePrefs, type Prefs } from "@/lib/prefs";
import type { EventWithUni } from "@/lib/types";

/** Everything the public pages (homepage, For universities) need, in one round of queries. */
export async function getSiteData() {
  const [user, events, unis, sponsorCount, jar] = await Promise.all([
    getCurrentUser(),
    listEvents({ limit: 80 }),
    searchUniversities(undefined, 40),
    countSponsors(),
    cookies(),
  ]);
  const prefs = parsePrefs(jar.get(PREFS_COOKIE)?.value);
  return {
    user,
    prefs,
    unis,
    sponsorCount,
    events: rankEvents(events, prefs, unis),
    uniOptions: unis.map((u) => ({ slug: u.slug, name: u.name, short_name: u.short_name, logo_url: u.logo_url })),
  };
}

async function countSponsors() {
  if (!isSupabaseConfigured) return 0;
  const supabase = await createClient();
  const { count } = await supabase.from("sponsor_profiles").select("id", { count: "exact", head: true }).eq("is_published", true).eq("is_hidden", false);
  return count ?? 0;
}

/** Events the visitor said they care about float to the top; otherwise soonest first. */
function rankEvents(events: EventWithUni[], prefs: Prefs | null, unis: { id: string; slug: string }[]) {
  if (!prefs || prefs.role === "sponsor") return events;
  const uniId = unis.find((u) => u.slug === prefs.uni)?.id;
  const score = (e: EventWithUni) => (uniId && e.university_id === uniId ? 3 : 0) + (prefs.interests.includes(e.category) ? 2 : 0);
  return events
    .map((e, i) => ({ e, i, s: score(e) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.e);
}
