/** One set of button styles for the public site: flat, pill-shaped, no glow. */
const base = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-base disabled:pointer-events-none disabled:opacity-50";

export const btn = {
  primary: `${base} h-11 px-5 text-[0.9375rem] bg-leaf text-ink hover:bg-[#6ee39b]`,
  secondary: `${base} h-11 px-5 text-[0.9375rem] border border-white/15 text-text hover:bg-white/[0.06]`,
  light: `${base} h-11 px-5 text-[0.9375rem] bg-text text-ink hover:bg-white`,
  primarySm: `${base} h-9 px-4 text-sm bg-leaf text-ink hover:bg-[#6ee39b]`,
  secondarySm: `${base} h-9 px-4 text-sm border border-white/15 text-text hover:bg-white/[0.06]`,
  ghostSm: `${base} h-9 px-3 text-sm text-muted hover:text-text`,
};

/** Section heading block, centred. */
export const eyebrow = "text-[0.8125rem] font-medium text-leaf";
export const h2 = "mt-3 text-[clamp(1.875rem,3.6vw,2.75rem)] font-semibold leading-[1.1] text-text";
export const lead = "mx-auto mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-muted";
