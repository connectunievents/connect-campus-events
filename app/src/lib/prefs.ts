/** Visitor preferences from the "Start now" questionnaire. Safe to import on server and client. */

export const PREFS_COOKIE = "connect_prefs";
export const CONSENT_COOKIE = "connect_consent";

export type Role = "student" | "university" | "sponsor";

export interface Prefs {
  role: Role;
  /** Event categories (students, universities) or sponsor offerings (sponsors). */
  interests: string[];
  /** University slug, or "" for any campus. */
  uni: string;
}

export interface Consent {
  preferences: boolean;
  analytics: boolean;
  at: number;
}

export function parsePrefs(raw: string | undefined | null): Prefs | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(decodeURIComponent(raw));
    if (!p || !["student", "university", "sponsor"].includes(p.role)) return null;
    return {
      role: p.role,
      interests: Array.isArray(p.interests) ? p.interests.filter((x: unknown) => typeof x === "string").slice(0, 12) : [],
      uni: typeof p.uni === "string" ? p.uni.slice(0, 60) : "",
    };
  } catch {
    return null;
  }
}

export function parseConsent(raw: string | undefined | null): Consent | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(decodeURIComponent(raw));
    return { preferences: Boolean(c.preferences), analytics: Boolean(c.analytics), at: Number(c.at) || 0 };
  } catch {
    return null;
  }
}

/** Client-only: write a first-party cookie readable by the server (no sensitive data). */
export function writeCookie(name: string, value: unknown, days = 180) {
  const v = encodeURIComponent(JSON.stringify(value));
  document.cookie = `${name}=${v}; Max-Age=${days * 86400}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function readCookie(name: string) {
  return document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.slice(name.length + 1);
}
