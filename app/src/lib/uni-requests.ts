/** Kinds of request a university can send from the "For universities" page. */
export const REQUEST_KINDS = ["partner", "license", "purchase", "demo", "other"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

export const KIND_LABEL: Record<RequestKind, string> = {
  partner: "Join Connect (partner university)",
  license: "License the platform",
  purchase: "Buy the platform",
  demo: "Book a demo",
  other: "Something else",
};
