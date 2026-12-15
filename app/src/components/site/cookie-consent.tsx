"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CONSENT_COOKIE, readCookie, writeCookie, type Consent } from "@/lib/prefs";
import { btn } from "./styles";

export const openCookieSettings = () => window.dispatchEvent(new Event("connect:cookie-settings"));

/**
 * Consent bar across the bottom of the page. "Reject" and "Accept" carry equal weight and
 * sit on the first layer (EDPB / CNIL guidance); essential cookies (sign-in) are always on.
 */
export function CookieConsent() {
  const [show, setShow] = useState(false);
  const [custom, setCustom] = useState(false);
  const [prefs, setPrefs] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    if (!readCookie(CONSENT_COOKIE)) t = setTimeout(() => setShow(true), 800);
    const reopen = () => {
      setCustom(true);
      setShow(true);
    };
    window.addEventListener("connect:cookie-settings", reopen);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener("connect:cookie-settings", reopen);
    };
  }, []);

  const save = (c: Omit<Consent, "at">) => {
    writeCookie(CONSENT_COOKIE, { ...c, at: Date.now() }, 365);
    setShow(false);
    window.dispatchEvent(new Event("connect:consent"));
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.section
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="site panel-solid fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-3xl rounded-2xl border px-5 py-4 sm:bottom-5"
          aria-label="Cookie preferences"
          role="region"
        >
          <div className="flex flex-col items-center gap-4 text-center md:flex-row md:text-left">
            <p className="flex-1 text-sm leading-relaxed text-muted">
              <span className="font-semibold text-text">We use cookies.</span> Essential ones keep you signed in. With your permission we also remember your preferences and count visits to improve Connect.{" "}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-text">Privacy policy</Link>
            </p>
            <div className="flex shrink-0 flex-wrap justify-center gap-2">
              {!custom && <button onClick={() => setCustom(true)} className={btn.ghostSm}>Manage</button>}
              <button onClick={() => save({ preferences: false, analytics: false })} className={btn.secondarySm}>Reject all</button>
              {custom ? (
                <button onClick={() => save({ preferences: prefs, analytics })} className={btn.secondarySm}>Save choices</button>
              ) : (
                <button onClick={() => save({ preferences: true, analytics: true })} className={btn.secondarySm}>Accept all</button>
              )}
            </div>
          </div>
          {custom && (
            <div className="mt-4 grid gap-2 border-t hairline pt-4 sm:grid-cols-3">
              <Toggle label="Essential" hint="Sign-in and security" checked disabled />
              <Toggle label="Preferences" hint="Remember your choices" checked={prefs} onChange={setPrefs} />
              <Toggle label="Analytics" hint="Anonymous visit counts" checked={analytics} onChange={setAnalytics} />
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}

function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint: string; checked: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`flex items-center justify-between gap-3 rounded-xl border hairline px-3.5 py-2.5 text-left ${disabled ? "opacity-60" : "cursor-pointer hover:border-white/20"}`}>
      <span>
        <span className="block text-sm font-semibold text-text">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} />
      <span className="relative h-5 w-9 shrink-0 rounded-full bg-white/15 transition-colors peer-checked:bg-leaf peer-focus-visible:ring-2 peer-focus-visible:ring-leaf after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
    </label>
  );
}

export function CookieSettingsLink({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      Cookie settings
    </button>
  );
}
