"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Building2, Check, Download, GraduationCap, Handshake, Share, SquarePlus, Smartphone } from "lucide-react";
import { btn } from "./styles";
import { LoginButtons } from "@/components/login-buttons";
import { LogoMark } from "@/components/logo";
import { Modal } from "./modal";
import { CATEGORIES } from "@/lib/types";
import { OFFERINGS } from "@/lib/taxonomy";
import { CONSENT_COOKIE, PREFS_COOKIE, readCookie, writeCookie, type Prefs, type Role } from "@/lib/prefs";

type AuthReason = "header" | "wall" | "quiz" | "cta";
type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export type UniOption = { slug: string; name: string; short_name: string | null; logo_url: string | null };

interface PopupApi {
  openAuth: (reason?: AuthReason) => void;
  openQuiz: () => void;
  openInstall: () => void;
  install: { canPrompt: boolean; ios: boolean; standalone: boolean; prompt: () => Promise<void> };
}

const Ctx = createContext<PopupApi | null>(null);
export const usePopups = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePopups outside <SitePopups>");
  return c;
};

const QUIZ_SNOOZE = "connect:quiz-snoozed";

/**
 * Owns every modal on the public site so only one shows at a time:
 * cookie banner first (non-blocking), then the 3-question "Start now" quiz,
 * then the LinkedIn-style sign-in wall once the visitor scrolls past the preview.
 */
export function SitePopups({
  children,
  unis,
  signedIn,
  totalEvents,
  autoQuiz = true,
}: {
  children: React.ReactNode;
  unis: UniOption[];
  signedIn: boolean;
  totalEvents: number;
  autoQuiz?: boolean;
}) {
  const [open, setOpen] = useState<null | "auth" | "quiz" | "install">(null);
  const [reason, setReason] = useState<AuthReason>("header");
  const [bip, setBip] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const ua = navigator.userAgent;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only facts
    setIos(/iPhone|iPad|iPod/.test(ua) && !/CriOS|FxiOS/.test(ua));
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const onBip = (e: Event) => {
      e.preventDefault();
      setBip(e as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  // Foot-in-the-door: offer the quiz after the visitor has had a look around, never on arrival,
  // and only once the cookie choice is made (no stacked popups).
  useEffect(() => {
    if (!autoQuiz || signedIn) return;
    let snoozed = 0;
    try {
      snoozed = Number(localStorage.getItem(QUIZ_SNOOZE) ?? 0);
    } catch {}
    if (readCookie(PREFS_COOKIE) || Date.now() - snoozed < 7 * 86400_000) return;
    let fired = false;
    const fire = () => {
      if (fired || openRef.current || !readCookie(CONSENT_COOKIE)) return;
      fired = true;
      setOpen("quiz");
    };
    const timer = setTimeout(fire, 14000);
    const onScroll = () => {
      if (window.scrollY > window.innerHeight * 0.9) fire();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [autoQuiz, signedIn]);

  const api = useMemo<PopupApi>(
    () => ({
      openAuth: (r = "header") => {
        setReason(r);
        setOpen("auth");
      },
      openQuiz: () => setOpen("quiz"),
      openInstall: () => setOpen("install"),
      install: {
        canPrompt: Boolean(bip),
        ios,
        standalone,
        prompt: async () => {
          if (!bip) return setOpen("install");
          await bip.prompt();
          await bip.userChoice;
          setBip(null);
        },
      },
    }),
    [bip, ios, standalone],
  );

  const close = useCallback(() => setOpen(null), []);
  const closeQuiz = useCallback(() => {
    try {
      localStorage.setItem(QUIZ_SNOOZE, String(Date.now()));
    } catch {}
    setOpen(null);
  }, []);

  return (
    <Ctx.Provider value={api}>
      {children}
      <Modal open={open === "auth"} onClose={close} label="Sign in to Connect">
        <AuthPanel reason={reason} totalEvents={totalEvents} onInstall={() => setOpen("install")} />
      </Modal>
      <Modal open={open === "quiz"} onClose={closeQuiz} label="Personalise Connect" wide>
        <StartQuiz unis={unis} signedIn={signedIn} onDone={close} onSignIn={() => api.openAuth("quiz")} />
      </Modal>
      <Modal open={open === "install"} onClose={close} label="Get the Connect app">
        <InstallPanel ios={ios} canPrompt={Boolean(bip)} standalone={standalone} onPrompt={api.install.prompt} />
      </Modal>
    </Ctx.Provider>
  );
}

/* ---------------------------------------------------------------- Sign in */

function AuthPanel({ reason, totalEvents, onInstall }: { reason: AuthReason; totalEvents: number; onInstall: () => void }) {
  const wall = reason === "wall";
  return (
    <div className="text-center">
      <LogoMark size={44} className="mx-auto" />
      <h2 className="mt-5 text-2xl font-semibold text-text">{wall ? "Sign in to keep exploring" : "Sign in to Connect"}</h2>
      <p className="mx-auto mt-2 max-w-xs text-[0.9375rem] leading-relaxed text-muted">
        {wall
          ? `Create a free account to see ${totalEvents > 1 ? `all ${totalEvents} upcoming events` : "every upcoming event"}, follow universities and keep your tickets in one place.`
          : "One account for every campus. Follow universities, get tickets and walk in with a QR code."}
      </p>
      <div className="text-left">
        <LoginButtons next="/" />
      </div>
      <p className="mt-5 text-xs text-muted">
        Students: use your university email to unlock students-only events.
      </p>
      <div className="mt-6 border-t hairline pt-5">
        <button onClick={onInstall} className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-text">
          <Smartphone size={16} /> Get the app on your phone <ArrowRight size={14} />
        </button>
      </div>
      <p className="mt-4 text-[0.75rem] text-muted/80">
        By continuing you agree to the <Link href="/terms" className="underline underline-offset-2 hover:text-text">Terms</Link> and{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-text">Privacy policy</Link>.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- Install */

function InstallPanel({ ios, canPrompt, standalone, onPrompt }: { ios: boolean; canPrompt: boolean; standalone: boolean; onPrompt: () => Promise<void> }) {
  const steps = ios
    ? [<>Open this page in <b className="font-semibold text-text">Safari</b></>, <>Tap <Share size={14} className="mx-0.5 inline -translate-y-px" /> <b className="font-semibold text-text">Share</b></>, <>Choose <SquarePlus size={14} className="mx-0.5 inline -translate-y-px" /> <b className="font-semibold text-text">Add to Home Screen</b></>]
    : [<>Open your browser menu</>, <>Choose <b className="font-semibold text-text">Install app</b> or <b className="font-semibold text-text">Add to Home screen</b></>, <>Open Connect from your home screen</>];
  return (
    <div className="text-center">
      <LogoMark size={44} className="mx-auto" />
      <h2 className="mt-5 text-2xl font-semibold text-text">Get the Connect app</h2>
      <p className="mx-auto mt-2 max-w-xs text-[0.9375rem] leading-relaxed text-muted">Installs from your browser in seconds. No app store, and your tickets open even without signal.</p>
      {standalone ? (
        <p className="mt-6 rounded-xl border border-leaf/30 bg-leaf/[0.07] p-4 text-sm text-text">You are already using the installed app.</p>
      ) : canPrompt ? (
        <button onClick={onPrompt} className={`${btn.primary} mt-7 w-full`}>
          <Download size={17} /> Install Connect
        </button>
      ) : (
        <ol className="mx-auto mt-7 max-w-xs space-y-3 text-left text-[0.9375rem] text-muted">
          {steps.map((step, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border hairline text-xs font-semibold text-text">{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Start now quiz */

const ROLES: { id: Role; title: string; body: string; icon: typeof GraduationCap }[] = [
  { id: "student", title: "Student", body: "Find events and get tickets", icon: GraduationCap },
  { id: "university", title: "Organiser", body: "University staff, clubs and societies", icon: Building2 },
  { id: "sponsor", title: "Brand or sponsor", body: "Reach students and back events", icon: Handshake },
];

const SPONSOR_PICKS = ["music", "food", "drinks", "coffee", "clothing", "merch", "sound", "photo", "tech", "prizes", "careers", "discounts"];

function StartQuiz({ unis, signedIn, onDone, onSignIn }: { unis: UniOption[]; signedIn: boolean; onDone: () => void; onSignIn: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<Role | null>(null);
  const [interests, setInterests] = useState<string[]>([]);

  const options =
    role === "sponsor"
      ? SPONSOR_PICKS.map((id) => ({ id, label: OFFERINGS.find((o) => o.id === id)!.label }))
      : CATEGORIES.slice(1).map((c) => ({ id: c.id as string, label: c.label as string }));
  const toggle = (id: string) => setInterests((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));

  function finish(uni: string) {
    const prefs: Prefs = { role: role ?? "student", interests, uni };
    writeCookie(PREFS_COOKIE, prefs);
    try {
      localStorage.setItem("connect:prefs", JSON.stringify(prefs));
    } catch {}
    setStep(3);
    router.refresh(); // the server re-ranks the page with the new preferences
  }

  const questions = [
    "What brings you to Connect?",
    role === "sponsor" ? "What can your brand bring?" : role === "university" ? "What do you usually organise?" : "What are you into?",
    role === "sponsor" ? "Which campus first?" : "Which university is yours?",
  ];
  const hints = ["So we show you the right things first.", "Choose as many as you like.", role === "sponsor" ? "You can reach every campus later." : "You can follow more later."];

  return (
    <div className="text-center">
      {step < 3 && (
        <div className="mx-auto flex max-w-[10rem] gap-1.5" aria-label={`Question ${step + 1} of 3`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-leaf" : "bg-white/10"}`} />
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
          {step < 3 && (
            <>
              <h2 className="mt-6 text-2xl font-semibold text-text">{questions[step]}</h2>
              <p className="mt-1.5 text-[0.9375rem] text-muted">{hints[step]}</p>
            </>
          )}

          {step === 0 && (
            <div className="mt-7 grid gap-2.5 text-left">
              {ROLES.map(({ id, title, body, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setRole(id);
                    setInterests([]);
                    setStep(1);
                  }}
                  className="group flex items-center gap-4 rounded-xl border hairline px-4 py-3.5 transition-colors hover:border-leaf/50 hover:bg-white/[0.03]"
                >
                  <Icon size={20} className="shrink-0 text-muted transition-colors group-hover:text-leaf" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-text">{title}</span>
                    <span className="block text-sm text-muted">{body}</span>
                  </span>
                  <ArrowRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          )}

          {step === 1 && (
            <>
              <div className="mt-7 flex flex-wrap justify-center gap-2">
                {options.map((o) => {
                  const on = interests.includes(o.id);
                  return (
                    <button
                      key={o.id}
                      onClick={() => toggle(o.id)}
                      aria-pressed={on}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors ${on ? "border-leaf bg-leaf/[0.12] text-leaf" : "hairline text-muted hover:border-white/25 hover:text-text"}`}
                    >
                      {on && <Check size={14} />} {o.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-9 flex items-center justify-center gap-3">
                <button onClick={() => setStep(0)} className={btn.secondary}>
                  <ArrowLeft size={16} /> Back
                </button>
                <button onClick={() => setStep(2)} className={btn.primary}>
                  {interests.length ? "Continue" : "Skip"} <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="mt-7 grid max-h-[42vh] grid-cols-2 gap-2 overflow-y-auto text-left">
                {unis.map((u) => (
                  <button key={u.slug} onClick={() => finish(u.slug)} className="flex items-center gap-3 rounded-xl border hairline px-3 py-2.5 text-sm transition-colors hover:border-leaf/50 hover:bg-white/[0.03]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                      {u.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- tiny logos, any host
                        <img src={u.logo_url} alt="" className="h-7 w-7 object-contain" />
                      ) : (
                        <span className="text-[10px] font-bold text-ink">{(u.short_name ?? u.name).slice(0, 3)}</span>
                      )}
                    </span>
                    <span className="min-w-0 truncate font-medium text-text">{u.short_name ?? u.name}</span>
                  </button>
                ))}
              </div>
              <div className="mt-7 flex items-center justify-center gap-3">
                <button onClick={() => setStep(1)} className={btn.secondary}>
                  <ArrowLeft size={16} /> Back
                </button>
                <button onClick={() => finish("")} className={btn.secondary}>
                  {role === "sponsor" ? "All campuses" : "Not sure yet"}
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <div className="py-6">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-leaf text-ink">
                <Check size={24} strokeWidth={2.5} />
              </span>
              <h2 className="mt-6 text-2xl font-semibold text-text">
                {role === "sponsor" ? "Your sponsor path is ready" : role === "university" ? "Your organiser tools are ready" : "Your page is ready"}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
                {role === "sponsor"
                  ? "Create a sponsor profile and pick your categories, so universities searching for them find you first."
                  : role === "university"
                    ? "See how Connect runs ticketing, gate entry and sponsors for your campus."
                    : "Events you will like are now at the top. Create a free account to keep it that way."}
              </p>
              <div className="mx-auto mt-8 flex max-w-xs flex-col gap-2.5">
                {role === "sponsor" ? (
                  <Link href="/sponsor-hub" onClick={onDone} className={btn.primary}>Create sponsor profile</Link>
                ) : role === "university" ? (
                  <Link href="/for-universities" onClick={onDone} className={btn.primary}>Connect for universities</Link>
                ) : signedIn ? (
                  <button onClick={onDone} className={btn.primary}>Show my events</button>
                ) : (
                  <button onClick={onSignIn} className={btn.primary}>Create free account</button>
                )}
                <button onClick={onDone} className={btn.ghostSm}>Keep browsing</button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      {step < 3 && <p className="mt-7 text-xs text-muted/80">Your answers stay on this device and only change what you see first.</p>}
    </div>
  );
}
