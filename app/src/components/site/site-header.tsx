"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { usePopups, type UniOption } from "./popups";
import { openCookieSettings } from "./cookie-consent";
import { btn } from "./styles";
import { CATEGORIES } from "@/lib/types";
import { OFFERING_GROUPS, OFFERINGS } from "@/lib/taxonomy";

export type PreviewEvent = { id: string; title: string; starts_at: string; cover_url: string | null; uni: string | null };
type MenuId = "events" | "universities" | "sponsors" | "for-universities";

const MENUS: { id: MenuId; label: string; href: string }[] = [
  { id: "events", label: "Events", href: "/explore" },
  { id: "universities", label: "Universities", href: "/explore#universities" },
  { id: "sponsors", label: "Sponsors", href: "/sponsors" },
  { id: "for-universities", label: "For universities", href: "/for-universities" },
];

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/**
 * Public site header: logo left, menus centred (each previews its content on hover, with
 * hover intent so nothing flickers), sign in and a menu on the right.
 */
export function SiteHeader({
  user,
  events,
  unis,
}: {
  user: { name: string | null; avatarUrl: string | null } | null;
  events: PreviewEvent[];
  unis: UniOption[];
}) {
  const { openAuth, openQuiz, openInstall } = usePopups();
  const [active, setActive] = useState<MenuId | null>(null);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActive(null);
        setMenu(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, []);

  const enter = (id: MenuId) => {
    clearTimeout(closeTimer.current);
    clearTimeout(openTimer.current);
    if (active) setActive(id);
    else openTimer.current = setTimeout(() => setActive(id), 100);
  };
  const leave = () => {
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setActive(null), 180);
  };

  return (
    <header
      className={`site fixed inset-x-0 top-0 z-50 border-b transition-colors duration-200 ${
        scrolled || active || menu ? "border-white/[0.07] bg-base/90 backdrop-blur-xl" : "border-transparent bg-transparent"
      }`}
    >
      <div className="relative mx-auto flex h-16 max-w-6xl items-center px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label="Connect home">
          <LogoMark size={28} />
          <span className="text-[1.0625rem] font-semibold tracking-tight text-text">Connect</span>
        </Link>

        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center md:flex" onMouseLeave={leave} aria-label="Main">
          {MENUS.map((m) => (
            <div key={m.id} onMouseEnter={() => enter(m.id)}>
              <Link
                href={m.href}
                onFocus={() => enter(m.id)}
                aria-expanded={active === m.id}
                className={`flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${active === m.id ? "text-text" : "text-muted hover:text-text"}`}
              >
                {m.label}
                <ChevronDown size={13} className={`opacity-60 transition-transform duration-200 ${active === m.id ? "rotate-180" : ""}`} />
              </Link>
            </div>
          ))}

          <AnimatePresence>
            {active && (
              <motion.div
                key="panel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                onMouseEnter={() => clearTimeout(closeTimer.current)}
                className="panel-solid absolute left-1/2 top-[3.25rem] w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border p-6"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={active} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                    {active === "events" && <EventsPreview events={events} />}
                    {active === "universities" && <UnisPreview unis={unis} />}
                    {active === "sponsors" && <SponsorsPreview />}
                    {active === "for-universities" && <ForUnisPreview />}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </nav>

        <div className="ml-auto flex items-center gap-2" ref={menuRef}>
          {user ? (
            <Link href="/" className={btn.secondarySm}>
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- avatar from the sign-in provider
                <img src={user.avatarUrl} alt="" className="-ml-2 h-6 w-6 rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : null}
              Open app
            </Link>
          ) : (
            <button onClick={() => openAuth("header")} className={btn.secondarySm}>
              Sign in
            </button>
          )}
          <button
            onClick={() => setMenu((v) => !v)}
            aria-expanded={menu}
            aria-label="Menu"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
          >
            {menu ? <X size={18} /> : <Menu size={18} />}
          </button>

          <AnimatePresence>
            {menu && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="panel-solid absolute right-5 top-[3.5rem] w-64 rounded-2xl border p-2 sm:right-8"
              >
                <div className="md:hidden">
                  {MENUS.map((m) => (
                    <MenuLink key={m.id} href={m.href} onClick={() => setMenu(false)}>{m.label}</MenuLink>
                  ))}
                  <div className="mx-3 my-1.5 border-t hairline" />
                </div>
                <MenuButton onClick={() => { setMenu(false); openQuiz(); }}>Personalise my page</MenuButton>
                <MenuButton onClick={() => { setMenu(false); openInstall(); }}>Get the app</MenuButton>
                <MenuLink href="/sponsor-hub" onClick={() => setMenu(false)}>Become a sponsor</MenuLink>
                <MenuLink href="/for-universities#request" onClick={() => setMenu(false)}>Contact sales</MenuLink>
                <div className="mx-3 my-1.5 border-t hairline" />
                <MenuButton onClick={() => { setMenu(false); openCookieSettings(); }}>Cookie settings</MenuButton>
                {!user && (
                  <div className="p-1.5 pt-2">
                    <button onClick={() => { setMenu(false); openAuth("header"); }} className={`${btn.primarySm} w-full`}>Create free account</button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}

const item = "block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-muted transition-colors hover:bg-white/[0.05] hover:text-text";
function MenuLink({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: () => void }) {
  return <Link href={href} onClick={onClick} className={item}>{children}</Link>;
}
function MenuButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button onClick={onClick} className={item}>{children}</button>;
}

/* ---------------------------------------------------------------- hover previews */

function PanelHead({ title, href, cta }: { title: string; href: string; cta: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">{title}</p>
      <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-text hover:text-leaf">
        {cta} <ArrowRight size={14} />
      </Link>
    </div>
  );
}

function EventsPreview({ events }: { events: PreviewEvent[] }) {
  return (
    <div>
      <PanelHead title="Coming up" href="/explore" cta="All events" />
      <div className="grid grid-cols-3 gap-4">
        {events.slice(0, 3).map((e) => (
          <Link key={e.id} href={`/e/${e.id}`} className="group">
            <div className="aspect-[16/10] overflow-hidden rounded-lg bg-surface-2">
              {e.cover_url && (
                // eslint-disable-next-line @next/next/no-img-element -- small preview thumbnails
                <img src={e.cover_url} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              )}
            </div>
            <p className="mt-2 line-clamp-1 text-sm font-medium text-text">{e.title}</p>
            <p className="text-xs text-muted">{fmt(e.starts_at)}{e.uni ? ` · ${e.uni}` : ""}</p>
          </Link>
        ))}
        {events.length === 0 && <p className="col-span-3 text-sm text-muted">New events are added every week.</p>}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 border-t hairline pt-4">
        {CATEGORIES.slice(1).map((c) => (
          <Link key={c.id} href={`/explore?category=${c.id}`} className="text-sm text-muted transition-colors hover:text-text">{c.label}</Link>
        ))}
      </div>
    </div>
  );
}

function UnisPreview({ unis }: { unis: UniOption[] }) {
  return (
    <div>
      <PanelHead title="Universities on Connect" href="/explore#universities" cta="Browse all" />
      <div className="grid grid-cols-2 gap-x-6 gap-y-1">
        {unis.slice(0, 8).map((u) => (
          <Link key={u.slug} href={`/u/${u.slug}`} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.04]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
              {u.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- tiny logos
                <img src={u.logo_url} alt="" className="h-7 w-7 object-contain" />
              ) : (
                <span className="text-[10px] font-bold text-ink">{(u.short_name ?? u.name).slice(0, 3)}</span>
              )}
            </span>
            <span className="truncate text-sm text-text">{u.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function SponsorsPreview() {
  return (
    <div>
      <PanelHead title="Sponsors by what they provide" href="/sponsors" cta="Sponsor directory" />
      <div className="grid grid-cols-3 gap-x-6 gap-y-5">
        {OFFERING_GROUPS.map((g) => (
          <div key={g.id}>
            <p className="text-sm font-semibold text-text">{g.label}</p>
            <ul className="mt-1.5 space-y-1">
              {OFFERINGS.filter((o) => o.group === g.id)
                .slice(0, 3)
                .map((o) => (
                  <li key={o.id}>
                    <Link href={`/sponsors?offering=${o.id}`} className="text-sm text-muted transition-colors hover:text-text">{o.label}</Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function ForUnisPreview() {
  return (
    <div className="grid grid-cols-[1.3fr_1fr] gap-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">For universities</p>
        <p className="mt-3 text-lg font-semibold leading-snug text-text">Ticketing, gate entry and sponsors for your campus.</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">Join the network, license your own copy, or buy the platform outright.</p>
      </div>
      <div className="flex flex-col justify-center gap-2">
        <Link href="/for-universities#request" className={btn.primarySm}>Contact sales</Link>
        <Link href="/for-universities#plans" className={btn.secondarySm}>Compare options</Link>
      </div>
    </div>
  );
}
