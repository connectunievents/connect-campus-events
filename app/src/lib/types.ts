export type MemberRole = "admin" | "organizer" | "scanner";
export type EventStatus = "draft" | "published" | "cancelled";
export type Visibility = "public" | "students";

export interface University {
  id: string;
  slug: string;
  name: string;
  short_name: string | null;
  city: string | null;
  country: string | null;
  email_domains: string[];
  logo_url: string | null;
  cover_url: string | null;
  /** Attribution required by the cover photo's license. */
  cover_credit?: string | null;
  brand_color: string | null;
  website_url: string | null;
  is_active: boolean;
}

export interface TicketType {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  price_cents: number;
  currency: string;
  quantity: number;
  sold: number;
  max_per_order: number;
  students_only: boolean;
  sales_start: string | null;
  sales_end: string | null;
  sort_order: number;
}

export interface EventRow {
  id: string;
  university_id: string;
  title: string;
  summary: string | null;
  description: string | null;
  category: string;
  venue: string | null;
  campus: string | null;
  starts_at: string;
  ends_at: string | null;
  cover_url: string | null;
  visibility: Visibility;
  status: EventStatus;
  gate_opens_minutes_before: number;
  max_attendees?: number | null;
  refund_cutoff_hours?: number;
  /** Official listing this event came from (real events). */
  source_url?: string | null;
  /** The official listing gave a date but no start time. */
  time_tbc?: boolean;
  /** Sample event created for the prototype. */
  is_demo?: boolean;
  /** Sponsor offerings the organiser is looking for (from the event questionnaire). */
  needs?: string[];
  brief?: Record<string, unknown>;
}

export type EventWithUni = EventRow & {
  universities: Pick<University, "slug" | "name" | "short_name" | "brand_color" | "logo_url"> | null;
  ticket_types?: Pick<TicketType, "price_cents" | "quantity" | "sold" | "currency">[];
};

export interface Sponsor {
  id: string;
  university_id: string | null;
  event_id: string | null;
  name: string;
  logo_url: string;
  website_url: string | null;
  tagline: string | null;
  tier: "platinum" | "gold" | "silver" | "partner";
  is_active: boolean;
  sort_order: number;
}

export interface Ticket {
  id: string;
  order_id: string;
  event_id: string;
  ticket_type_id: string;
  holder_name: string | null;
  code: string;
  status: "valid" | "used" | "void";
  checked_in_at: string | null;
  created_at: string;
}

export const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "music", label: "Music" },
  { id: "career", label: "Career" },
  { id: "tech", label: "Tech" },
  { id: "academic", label: "Academic" },
  { id: "sports", label: "Sports" },
  { id: "social", label: "Social" },
  { id: "arts", label: "Arts" },
  { id: "general", label: "Other" },
] as const;

export interface SponsorProfile {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  tagline: string | null;
  about: string | null;
  industry: string;
  logo_url: string | null;
  cover_url: string | null;
  website_url: string | null;
  city: string | null;
  country: string | null;
  interests: string[];
  /** What the sponsor provides (ids from OFFERINGS in taxonomy.ts). Absent until the categories migration runs. */
  offerings?: string[];
  offer: string | null;
  budget_range: string | null;
  show_contact: boolean;
  is_published: boolean;
  is_hidden: boolean;
  created_at: string;
  verification_status: "draft" | "pending" | "approved" | "rejected";
  listed_from: string | null;
  listed_until: string | null;
}

/** Business-verification fields (visible to the sponsor itself and platform owners). */
export type SponsorPrivate = SponsorProfile & {
  legal_name: string | null;
  registration_number: string | null;
  registration_country: string | null;
  submitted_at: string | null;
  verified_at: string | null;
  review_notes: string | null;
};

/** Public columns (contact details come from the sponsor_contact() function). */
export const SPONSOR_PROFILE_SELECT =
  "id, owner_id, slug, name, tagline, about, industry, logo_url, cover_url, website_url, city, country, interests, offer, budget_range, show_contact, is_published, is_hidden, created_at, verification_status, listed_from, listed_until";
export const SPONSOR_PRIVATE_SELECT = `${SPONSOR_PROFILE_SELECT}, legal_name, registration_number, registration_country, submitted_at, verified_at, review_notes`;

export const isSponsorLive = (p: Pick<SponsorProfile, "verification_status" | "is_hidden" | "listed_from" | "listed_until">, now = Date.now()) =>
  p.verification_status === "approved" &&
  !p.is_hidden &&
  !!p.listed_from &&
  !!p.listed_until &&
  new Date(p.listed_from).getTime() <= now &&
  new Date(p.listed_until).getTime() > now;

export interface ListingPlan {
  id: "week" | "month" | "quarter" | "custom";
  name: string;
  days: number | null;
  price_cents: number;
  currency: string;
  sort_order: number;
  is_active: boolean;
}

export const DOCUMENT_KINDS = [
  { id: "registration", label: "Commercial registration / trade licence", required: true },
  { id: "tax", label: "Tax / VAT certificate", required: false },
  { id: "other", label: "Other supporting document", required: false },
] as const;

export const INDUSTRIES = [
  { id: "food", label: "Food & drinks" },
  { id: "tech", label: "Technology" },
  { id: "finance", label: "Banking & finance" },
  { id: "telecom", label: "Telecom" },
  { id: "retail", label: "Retail & fashion" },
  { id: "health", label: "Health & wellness" },
  { id: "education", label: "Education" },
  { id: "media", label: "Media & entertainment" },
  { id: "auto", label: "Automotive & travel" },
  { id: "ngo", label: "NGO & foundations" },
  { id: "other", label: "Other" },
] as const;

export const industryLabel = (id: string) => INDUSTRIES.find((i) => i.id === id)?.label ?? "Other";

export const EVENT_SELECT =
  "*, universities(slug,name,short_name,brand_color,logo_url), ticket_types(price_cents,quantity,sold,currency)";
