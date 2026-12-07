"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Compass, Home, QrCode, Ticket, UserRound } from "lucide-react";
import { Wordmark } from "@/components/logo";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/tickets", label: "Tickets", icon: Ticket },
  { href: "/profile", label: "Profile", icon: UserRound },
];

/**
 * Desktop navigation rail (lg and up). The phone keeps <BottomNav />; a thumb
 * bar pinned to the bottom of a 27" monitor is a long way from the pointer and
 * wastes the horizontal room a desktop actually has.
 */
export function SideNav() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <aside
      className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-4 py-6 lg:flex"
      aria-label="Main"
    >
      <Link href="/" className="mb-8 px-2" aria-label="Connect — home">
        <Wordmark />
      </Link>

      <nav className="flex flex-col gap-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const on = active(href);
          return (
            <Link
              key={href}
              href={href}
              prefetch
              aria-current={on ? "page" : undefined}
              className="relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[0.95rem] font-semibold transition-colors hover:bg-surface-2"
            >
              {on && (
                <motion.span
                  layoutId="side-nav-pill"
                  className="absolute inset-0 rounded-2xl bg-surface-2"
                  transition={{ type: "spring", stiffness: 520, damping: 42, mass: 0.8 }}
                />
              )}
              <Icon
                size={20}
                strokeWidth={on ? 2.3 : 1.8}
                className={`relative ${on ? "text-leaf" : "text-muted"}`}
              />
              <span className={`relative ${on ? "text-leaf" : "text-muted"}`}>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-1 border-t border-line pt-4">
        <Link
          href="/scan"
          className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[0.95rem] font-semibold text-muted transition-colors hover:bg-surface-2"
        >
          <QrCode size={20} strokeWidth={1.8} />
          Scan tickets
        </Link>
        <p className="px-3 pt-2 text-xs text-muted">Connect · campus events</p>
      </div>
    </aside>
  );
}
