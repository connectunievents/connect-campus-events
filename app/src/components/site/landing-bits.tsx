"use client";
import { useEffect, useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { ArrowRight, Download, Lock } from "lucide-react";
import { usePopups } from "./popups";
import { btn } from "./styles";

/** Fades content in the first time it scrolls into view. Short and quiet, like product pages do it. */
export function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function StartNowButton({ className = "", children = "Start now" }: { className?: string; children?: React.ReactNode }) {
  const { openQuiz } = usePopups();
  return (
    <button onClick={openQuiz} className={`${btn.primary} group ${className}`}>
      {children} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

export function SignInButton({ className = btn.secondary, children = "Sign in" }: { className?: string; children?: React.ReactNode }) {
  const { openAuth } = usePopups();
  return (
    <button onClick={() => openAuth("cta")} className={className}>
      {children}
    </button>
  );
}

export function InstallButton({ className = btn.secondary }: { className?: string }) {
  const { install, openInstall } = usePopups();
  return (
    <button onClick={() => (install.canPrompt ? install.prompt() : openInstall())} className={className}>
      <Download size={16} /> {install.standalone ? "Installed" : "Install the app"}
    </button>
  );
}

/**
 * LinkedIn-style wall: the first events are open, the rest fade behind a sign-in prompt.
 * Scrolling into the locked area opens the sign-in dialog once per visit.
 */
export function PreviewWall({ signedIn, locked, hidden }: { signedIn: boolean; locked: React.ReactNode; hidden: number }) {
  const { openAuth } = usePopups();
  const sentinel = useRef<HTMLDivElement>(null);
  const inView = useInView(sentinel, { margin: "0px 0px -35% 0px" });
  const fired = useRef(false);

  useEffect(() => {
    if (signedIn || !inView || fired.current) return;
    try {
      if (sessionStorage.getItem("connect:wall-shown")) return;
      sessionStorage.setItem("connect:wall-shown", "1");
    } catch {}
    fired.current = true;
    openAuth("wall");
  }, [inView, signedIn, openAuth]);

  if (signedIn) return <>{locked}</>;
  return (
    <div className="relative">
      <div ref={sentinel} className="absolute inset-x-0 top-24 h-px" aria-hidden />
      <div className="pointer-events-none select-none opacity-60 blur-[5px]" aria-hidden>
        {locked}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-base/20 via-base/80 to-base" />
      <div className="absolute inset-x-0 top-[22%] mx-auto flex max-w-sm flex-col items-center px-4 text-center">
        <Lock size={20} className="text-muted" />
        <p className="mt-3 text-xl font-semibold text-text">{hidden > 0 ? `${hidden} more event${hidden === 1 ? "" : "s"}` : "There is more to see"}</p>
        <p className="mt-1.5 text-[0.9375rem] text-muted">Sign in free to see every event, follow your universities and keep your tickets.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button onClick={() => openAuth("wall")} className={btn.primary}>Sign in to continue</button>
          <InstallButton />
        </div>
      </div>
    </div>
  );
}
