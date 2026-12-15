import Link from "next/link";
import type { University } from "@/lib/types";

/** Single-colour logo (public/logos/mono, made from the originals) or, without one, the name set in type. */
const monoLogo = (u: Pick<University, "logo_url">) => {
  const m = u.logo_url?.match(/^\/logos\/([a-z0-9-]+)\.png$/);
  return m ? `/logos/mono/${m[1]}.png` : null;
};

/** Universities as a slow, dimmed, monochrome bar that scrolls sideways. Pauses on hover. */
export function UniversityBar({ unis, label }: { unis: University[]; label?: string }) {
  if (!unis.length) return null;
  const row = [...unis, ...unis];
  return (
    <section aria-label="Universities on Connect" className="py-12">
      {label && <p className="mb-8 text-center text-sm text-muted">{label}</p>}
      <div className="mask-fade-x overflow-hidden">
        <ul className="marquee flex w-max items-center gap-16 hover:[animation-play-state:paused] sm:gap-20">
          {row.map((u, i) => {
            const src = monoLogo(u);
            return (
              <li key={`${u.id}-${i}`} aria-hidden={i >= unis.length || undefined}>
                <Link
                  href={`/u/${u.slug}`}
                  tabIndex={i >= unis.length ? -1 : undefined}
                  title={u.name}
                  className="block opacity-40 transition-opacity duration-300 hover:opacity-80"
                >
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small static marks
                    <img src={src} alt={u.name} className="h-9 w-auto max-w-[11rem] object-contain sm:h-10" />
                  ) : (
                    <span className="whitespace-nowrap text-lg font-semibold tracking-tight text-text">{u.short_name ?? u.name}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
