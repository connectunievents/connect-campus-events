import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { CookieSettingsLink } from "./cookie-consent";

const COLS = [
  { title: "Students", links: [["Browse events", "/explore"], ["Universities", "/explore#universities"], ["My tickets", "/tickets"]] },
  { title: "Universities", links: [["Overview", "/for-universities"], ["Plans", "/for-universities#plans"], ["Contact sales", "/for-universities#request"]] },
  { title: "Sponsors", links: [["Directory", "/sponsors"], ["Become a sponsor", "/sponsor-hub"], ["Sponsor enquiry", "/sponsor"]] },
  { title: "Company", links: [["Privacy", "/privacy"], ["Terms", "/terms"], ["Sign in", "/login"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="site border-t hairline">
      <div className="mx-auto max-w-5xl px-5 pb-10 pt-16 sm:px-8">
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="flex items-center gap-2" aria-label="Connect home">
            <LogoMark size={30} />
            <span className="text-lg font-semibold tracking-tight text-text">Connect</span>
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">Campus events, tickets and gate entry for students, universities and the brands behind them.</p>
        </div>

        <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-y-10 text-center sm:grid-cols-4">
          {COLS.map((c) => (
            <div key={c.title}>
              <p className="text-sm font-semibold text-text">{c.title}</p>
              <ul className="mt-3 space-y-2.5">
                {c.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="text-sm text-muted transition-colors hover:text-text">{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col items-center gap-3 border-t hairline pt-6 text-center text-xs text-muted">
          <span>© {new Date().getFullYear()} Connect. All rights reserved.</span>
          <span className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            <Link href="/privacy" className="hover:text-text">Privacy</Link>
            <Link href="/terms" className="hover:text-text">Terms</Link>
            <CookieSettingsLink className="hover:text-text" />
            <a href="https://sketchfab.com/3d-models/apple-iphone-15-pro-max-black-df17520841214c1792fb8a44c6783ee7" target="_blank" rel="noopener noreferrer" className="hover:text-text">
              Phone model: Polyman_3D, CC BY 4.0
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
