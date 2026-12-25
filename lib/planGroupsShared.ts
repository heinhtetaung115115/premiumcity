// Types and helpers shared by the server and the product page (no database code here).

export type PlanGroupItem = { variantId: string; label: string };
export type PlanGroup = { name: string; emoji: string; note: string; items: PlanGroupItem[] };
export const PLATFORM_IDS = ['phone', 'tablet', 'computer', 'tv'] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

/** Input from the admin editor: items carry a price and maybe an existing variant id. */
export type PlanGroupInput = {
  name: string;
  emoji: string;
  note: string;
  items: { variantId?: string | null; label: string; price: number }[];
};


/** Months in a plan label: "1 လ", "6 months", "1 နှစ်", "1 year". */
export function monthsInLabel(label: string): number | null {
  const t = String(label ?? '');
  const y = t.match(/(\d+)\s*(?:years?|yrs?|နှစ်)/i);
  if (y) return Number(y[1]) * 12;
  const m = t.match(/(\d+)\s*(?:months?|mos?\b|လ)/i);
  if (m) return Number(m[1]);
  return null;
}
