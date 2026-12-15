/**
 * One shared vocabulary for events, sponsors and search.
 *
 * - Events have one `category` (CATEGORIES in types.ts) and may list `needs`:
 *   the sponsor offerings the organizer is looking for.
 * - Sponsors pick the `offerings` they provide (music, drinks, clothing...).
 * - Search maps free text ("dj", "pizza", "hoodies") onto both, so typing
 *   "music" finds music events AND the sponsors who bring music.
 */

export type OfferingGroup = "entertainment" | "food" | "merch" | "production" | "services" | "perks";

export const OFFERING_GROUPS: { id: OfferingGroup; label: string; blurb: string }[] = [
  { id: "entertainment", label: "Entertainment", blurb: "Music, performers, gaming and activations" },
  { id: "food", label: "Food & drinks", blurb: "Catering, beverages, coffee and sweets" },
  { id: "merch", label: "Clothing & merch", blurb: "Apparel, branded goods and printing" },
  { id: "production", label: "Production & venue", blurb: "Sound, lights, stages, decor and spaces" },
  { id: "services", label: "Services", blurb: "Photo, transport, security, tech and media" },
  { id: "perks", label: "Perks & prizes", blurb: "Cash, giveaways, internships and discounts" },
];

export interface Offering {
  id: string;
  label: string;
  group: OfferingGroup;
  /** Words people type when they mean this offering. */
  keywords: string[];
  /** Event categories this offering usually supports (helps ranking and search). */
  events: string[];
}

export const OFFERINGS: Offering[] = [
  { id: "music", label: "Music & DJs", group: "entertainment", keywords: ["music", "dj", "djs", "band", "concert", "live music", "singer", "playlist", "festival", "party"], events: ["music", "social"] },
  { id: "performers", label: "Performers & hosts", group: "entertainment", keywords: ["performer", "comedian", "comedy", "host", "mc", "dancer", "dance", "magician", "speaker"], events: ["music", "arts", "social"] },
  { id: "gaming", label: "Gaming & esports", group: "entertainment", keywords: ["gaming", "esports", "game", "games", "console", "playstation", "xbox", "tournament", "vr"], events: ["tech", "social"] },
  { id: "activations", label: "Brand activations", group: "entertainment", keywords: ["activation", "booth", "stand", "photo booth", "experience", "sampling"], events: ["social", "career"] },

  { id: "food", label: "Food & catering", group: "food", keywords: ["food", "catering", "snacks", "pizza", "burger", "lunch", "dinner", "buffet", "meal"], events: ["social", "career", "academic"] },
  { id: "drinks", label: "Drinks & beverages", group: "food", keywords: ["drinks", "drink", "beverages", "juice", "soda", "water", "energy drink", "refreshments"], events: ["social", "sports", "music"] },
  { id: "coffee", label: "Coffee & tea", group: "food", keywords: ["coffee", "tea", "cafe", "espresso", "barista"], events: ["academic", "career", "tech"] },
  { id: "desserts", label: "Desserts & sweets", group: "food", keywords: ["dessert", "desserts", "sweets", "cake", "ice cream", "chocolate", "bakery"], events: ["social"] },

  { id: "clothing", label: "Clothing & apparel", group: "merch", keywords: ["clothing", "clothes", "apparel", "fashion", "hoodie", "hoodies", "t-shirt", "tshirt", "shirts", "jersey", "sportswear"], events: ["sports", "social"] },
  { id: "merch", label: "Branded merch & swag", group: "merch", keywords: ["merch", "swag", "goodies", "tote", "stickers", "giveaway bags", "branded"], events: ["tech", "career", "social"] },
  { id: "printing", label: "Printing & signage", group: "merch", keywords: ["printing", "print", "banners", "posters", "flyers", "signage", "roll-up"], events: ["general", "career"] },
  { id: "beauty", label: "Beauty & personal care", group: "merch", keywords: ["beauty", "cosmetics", "makeup", "skincare", "fragrance", "perfume"], events: ["social", "arts"] },

  { id: "sound", label: "Sound & lighting", group: "production", keywords: ["sound", "audio", "speakers", "lighting", "lights", "stage", "sound system", "mic"], events: ["music", "arts", "social"] },
  { id: "venue", label: "Venues & spaces", group: "production", keywords: ["venue", "space", "hall", "rooftop", "location", "place", "club"], events: ["social", "music", "career"] },
  { id: "decor", label: "Decor & furniture", group: "production", keywords: ["decor", "decoration", "furniture", "tents", "flowers", "balloons", "setup"], events: ["social", "arts"] },
  { id: "screens", label: "Screens & AV", group: "production", keywords: ["screen", "screens", "projector", "led wall", "av", "streaming", "livestream"], events: ["tech", "academic", "sports"] },

  { id: "photo", label: "Photo & video", group: "services", keywords: ["photo", "photography", "photographer", "video", "videography", "camera", "content"], events: ["arts", "social", "music"] },
  { id: "transport", label: "Transport & travel", group: "services", keywords: ["transport", "bus", "shuttle", "ride", "car", "travel", "trip", "taxi"], events: ["sports", "social"] },
  { id: "security", label: "Security & staffing", group: "services", keywords: ["security", "staff", "staffing", "ushers", "volunteers", "medical", "first aid"], events: ["music", "sports"] },
  { id: "tech", label: "Tech & gadgets", group: "services", keywords: ["tech", "technology", "gadgets", "laptops", "phones", "software", "cloud", "wifi", "hackathon"], events: ["tech", "career", "academic"] },
  { id: "media", label: "Media & promotion", group: "services", keywords: ["media", "promotion", "marketing", "radio", "tv", "influencer", "ads", "press"], events: ["music", "social", "general"] },
  { id: "fitness", label: "Sports & fitness", group: "services", keywords: ["sports", "fitness", "gym", "equipment", "ball", "football", "basketball", "running", "marathon"], events: ["sports"] },

  { id: "cash", label: "Cash sponsorship", group: "perks", keywords: ["cash", "funding", "money", "budget", "grant", "sponsorship"], events: ["general", "academic", "tech"] },
  { id: "prizes", label: "Prizes & giveaways", group: "perks", keywords: ["prize", "prizes", "giveaway", "giveaways", "raffle", "vouchers", "gift cards"], events: ["tech", "sports", "social"] },
  { id: "careers", label: "Internships & jobs", group: "perks", keywords: ["internship", "internships", "jobs", "careers", "hiring", "recruiting", "graduate"], events: ["career", "tech"] },
  { id: "discounts", label: "Student discounts", group: "perks", keywords: ["discount", "discounts", "deals", "offers", "coupon", "student card", "banking", "bank", "telecom", "data plan"], events: ["general", "social"] },
];

/** Extra words that point at an event category directly. */
const EVENT_KEYWORDS: Record<string, string[]> = {
  music: ["music", "concert", "dj", "band", "festival", "gig", "party", "live"],
  career: ["career", "job", "jobs", "internship", "fair", "recruit", "networking", "cv", "resume"],
  tech: ["tech", "hackathon", "coding", "ai", "startup", "robotics", "gaming", "esports"],
  academic: ["lecture", "talk", "seminar", "conference", "workshop", "research", "panel"],
  sports: ["sports", "match", "game", "tournament", "football", "basketball", "marathon", "run", "fitness"],
  social: ["social", "party", "meetup", "night", "food", "dinner", "gala", "trip"],
  arts: ["art", "arts", "theatre", "theater", "film", "cinema", "exhibition", "photography", "dance"],
};

export const offeringById = (id: string) => OFFERINGS.find((o) => o.id === id);
export const offeringLabel = (id: string) => offeringById(id)?.label ?? id;

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();

/** Turn a free-text query into the event categories and sponsor offerings it refers to. */
export function interpretQuery(q: string | undefined | null): { categories: string[]; offerings: string[] } {
  const text = norm(q ?? "");
  if (!text) return { categories: [], offerings: [] };
  const words = new Set(text.split(" "));
  const hit = (k: string) => (k.includes(" ") ? text.includes(k) : words.has(k) || words.has(k + "s") || (k.length > 4 && text.startsWith(k)));

  const offerings = OFFERINGS.filter((o) => o.id === text || hit(o.id) || o.keywords.some(hit) || norm(o.label) === text).map((o) => o.id);
  const categories = new Set<string>();
  for (const [cat, keys] of Object.entries(EVENT_KEYWORDS)) if (keys.some(hit)) categories.add(cat);
  // An offering like "Music & DJs" implies its own event categories only when it is a direct hit on the category name.
  for (const id of offerings) {
    const o = offeringById(id)!;
    if (o.events[0] && EVENT_KEYWORDS[o.events[0]]?.some(hit)) categories.add(o.events[0]);
  }
  return { categories: [...categories], offerings };
}

/** Offerings that fit an event category, best first (for suggesting needs in the event questionnaire). */
export function offeringsForCategory(category: string) {
  return OFFERINGS.filter((o) => o.events.includes(category)).sort((a, b) => a.events.indexOf(category) - b.events.indexOf(category));
}
