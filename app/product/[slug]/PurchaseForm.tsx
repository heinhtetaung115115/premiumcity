'use client';

import { monthsInLabel, type PlanGroup } from '@/lib/planGroupsShared';

import { useFormStatus } from 'react-dom';
import OrderProcessingOverlay from '@/components/OrderProcessingOverlay';
import { useMemo, useState, useEffect, useRef } from 'react';
import { purchaseProductAction } from './actions';
import { NotifyMe, useStockAlerts } from './NotifyMe';

type PurchaseFormProps = {
  product: any;
  isManual: boolean;
  isInstant: boolean;
  canPurchase: boolean;
  primaryVariant: any | null;
  otherErrorMessage: string | null;
};

/** Old price: thin line through it, in a soft pink pill so it stays readable. */
function WasPrice({ amount }: { amount: number }) {
  return (
    <span className="rounded-md bg-rose-400/[0.12] px-1.5 py-px text-xs font-semibold tabular-nums text-rose-300 line-through decoration-1">
      {formatKS(Number(amount))}
    </span>
  );
}

/** "3 Months", "1 Year", "6 လ" → number of months, else null. */
function monthsFromName(name: unknown): number | null {
  const t = String(name ?? '');
  const y = t.match(/(\d+)\s*(?:years?|yrs?)\b/i);
  if (y) return Number(y[1]) * 12;
  const m = t.match(/(\d+)\s*(?:months?|mos?\b|လ)/i);
  if (m) return Number(m[1]);
  return null;
}

/** % off on a longer plan, compared with paying the 1-month price every month (6 လ for 25,000 vs 6 × 5,000 = 17% off). */
function percentOff(label: string, price: number, monthlyPrice: number | null): number {
  const months = monthsInLabel(label);
  if (!months || months <= 1 || !monthlyPrice) return 0;
  const pct = Math.round((1 - price / (monthlyPrice * months)) * 100);
  return pct >= 1 ? pct : 0;
}

/** Design A: one card per member type (Gold / Platinum), with its lengths inside. */
function GroupedPlanCards({
  groups,
  variants,
  selectedId,
  preferredId,
  stockFor,
  onSelect,
}: {
  groups: PlanGroup[];
  variants: any[];
  selectedId: string | null;
  preferredId: string | null;
  stockFor: (id: string) => number | null;
  onSelect: (id: string) => void;
}) {
  const byId: Record<string, any> = {};
  for (const v of variants) byId[String(v.id)] = v;

  return (
    <div className="mt-2 space-y-2.5">
      {groups.map((g) => {
        const items = g.items.filter((it) => byId[it.variantId]);
        if (items.length === 0) return null;
        const monthly = items.map((it) => byId[it.variantId]).find((v, i) => monthsInLabel(items[i].label) === 1);
        const monthlyPrice = monthly ? Number(monthly.price) : null;
        const groupSelected = items.some((it) => it.variantId === selectedId);
        return (
          <div
            key={g.name}
            className={`rounded-2xl border px-3 pb-1 pt-2.5 transition ${
              groupSelected
                ? 'border-emerald-500 bg-[linear-gradient(180deg,rgba(16,185,129,0.08),rgba(12,20,38,1))]'
                : 'border-[#1e2a40] bg-[#0c1426]'
            }`}
          >
            <div className="mb-1 flex items-center gap-2.5 px-1">
              {g.emoji && <span className="text-lg leading-none">{g.emoji}</span>}
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-slate-50">{g.name}</p>
                {g.note && <p className="text-[11.5px] text-slate-400">{g.note}</p>}
              </div>
            </div>
            {items.map((it) => {
              const v = byId[it.variantId];
              const id = String(v.id);
              const stock = stockFor(id);
              const out = stock !== null && stock <= 0;
              const selected = !out && selectedId === id;
              const off = percentOff(it.label, Number(v.price), monthlyPrice);
              const months = monthsInLabel(it.label);
              const saved = off > 0 && months && monthlyPrice ? monthlyPrice * months - Number(v.price) : 0;
              return (
                <label
                  key={id}
                  className={`flex items-center gap-2.5 rounded-lg border-t border-[#16213a] px-1.5 py-2.5 transition focus-within:ring-2 focus-within:ring-emerald-400/60 ${
                    out ? 'cursor-default opacity-50' : selected ? 'cursor-pointer bg-emerald-500/[0.12]' : 'cursor-pointer hover:bg-slate-800/40'
                  }`}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="variantId"
                    value={id}
                    disabled={out}
                    defaultChecked={preferredId !== null && id === preferredId}
                    onChange={() => onSelect(id)}
                  />
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 flex-none rounded-full border-2 transition ${
                      selected ? 'border-[5px] border-emerald-500' : 'border-slate-600'
                    }`}
                  />
                  <span className="flex-1 text-sm text-slate-200">{it.label}</span>
                  {out ? (
                    <span className="text-[11px] font-semibold text-red-400">Out of stock</span>
                  ) : (
                    <>
                      {off > 0 && (
                        <span className="rounded-full bg-amber-400/[0.12] px-2 py-0.5 text-[10.5px] font-semibold text-amber-300">
                          {off}% off
                        </span>
                      )}
                      <span className="flex flex-col items-end">
                        {v.compareAtPrice ? <WasPrice amount={v.compareAtPrice} /> : null}
                        <span className={`text-sm font-bold tabular-nums ${selected ? 'text-emerald-300' : 'text-slate-50'}`}>
                          {formatKS(Number(v.price))}
                        </span>
                        {saved > 0 && (
                          <span className="text-[10.5px] font-medium tabular-nums text-emerald-400/90">
                            Save {saved.toLocaleString()} Ks
                          </span>
                        )}
                      </span>
                    </>
                  )}
                </label>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function formatKS(amount: number) {
  return `${amount.toLocaleString()} KS`;
}

const COUNTRY_LABELS: Record<string, string> = {
  SG: 'Singapore',
  JP: 'Japan',
  TH: 'Thailand',
  US: 'USA',
  HK: 'Hong Kong',
  KR: 'South Korea',
  TW: 'Taiwan',
  VN: 'Vietnam',
  MY: 'Malaysia',
  ID: 'Indonesia',
  IN: 'India',
  GB: 'United Kingdom',
  DE: 'Germany',
  FR: 'France',
  NL: 'Netherlands',
  AU: 'Australia',
  CA: 'Canada',
  AE: 'UAE',
};

/** Plan label without the country code / name (for variants that carry vpn_country). */
function stripCountry(name: string, code: string): string {
  const full = (COUNTRY_LABELS[code] || '').toLowerCase();
  const out = name
    .split(/\s+/)
    .filter((t) => t.toUpperCase() !== code && t.toLowerCase() !== full)
    .join(' ')
    .replace(/^[·\-–\s]+/, '')
    .trim();
  return out || name;
}

function flagForCountry(code: string | null | undefined) {
  if (!code) return '🌐';
  const c = code.trim().toUpperCase();

  const MAP: Record<string, string> = {
    SG: '🇸🇬',
    JP: '🇯🇵',
    TH: '🇹🇭',
  };
  if (MAP[c]) return MAP[c];

  // Generic 2-letter code → flag
  if (c.length === 2 && /^[A-Z]{2}$/.test(c)) {
    const cps = [...c].map(
      (ch) => 0x1f1e6 + ch.charCodeAt(0) - 65
    );
    return String.fromCodePoint(...cps);
  }

  return '🌐';
}

// Try to detect country from variant name like:
//   "SG 1 Month 200GB"
//   "1 Month SG 200GB"
//   "1 Month 200GB SG"
//   "1 Month Japan 200GB"
function parseVpnVariantName(name: string): { countryCode: string; planLabel: string } {
  const raw = String(name ?? '').trim();
  if (!raw) {
    return { countryCode: 'SG', planLabel: 'Plan' };
  }

  const parts = raw.split(/\s+/);
  let detectedCode: string | null = null;
  const loweredParts = parts.map((p) => p.toLowerCase());

  // Look for codes / full names anywhere in the string
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const u = p.toUpperCase();
    const l = loweredParts[i];

    if (u === 'SG' || l === 'singapore') {
      detectedCode = 'SG';
      break;
    }
    if (u === 'JP' || l === 'japan') {
      detectedCode = 'JP';
      break;
    }
    if (u === 'TH' || l === 'thailand') {
      detectedCode = 'TH';
      break;
    }
  }

  const countryCode = detectedCode || 'SG';

  // Remove any country tokens from the label
  const planTokens = parts.filter((p, idx) => {
    const u = p.toUpperCase();
    const l = loweredParts[idx];

    if (countryCode === 'SG' && (u === 'SG' || l === 'singapore')) return false;
    if (countryCode === 'JP' && (u === 'JP' || l === 'japan')) return false;
    if (countryCode === 'TH' && (u === 'TH' || l === 'thailand')) return false;

    return true;
  });

  const planLabel = planTokens.join(' ').trim() || raw;

  return { countryCode, planLabel };
}

function PurchaseFormInner({
  product,
  isManual,
  isInstant,
  primaryVariant,
  otherErrorMessage,
}: PurchaseFormProps) {
  const { pending } = useFormStatus();

  const isOutlineVpn = product?.slug === 'outline-vpn';

  // --- VPN variant parsing (for outline-vpn only) ---
  type VpnVariantInfo = {
    id: string;
    countryCode: string;
    planLabel: string;
    price: number;
    name: string;
    gbPerMonth: number | null;
    days: number | null;
    compareAt: number | null;
  };

  const vpnVariants: VpnVariantInfo[] = useMemo(() => {
    if (!isOutlineVpn) return [];
    if (!Array.isArray(product?.variants)) return [];

    return product.variants.map((variant: any) => {
      const fullName = String(variant.name ?? '').trim();
      // Prefer the real country code set in admin; old variants fall back to the name.
      const realCode = variant.vpnCountry ? String(variant.vpnCountry).toUpperCase() : '';
      const parsed = parseVpnVariantName(fullName);
      const countryCode = realCode || parsed.countryCode;
      const planLabel = realCode ? stripCountry(fullName, realCode) : parsed.planLabel;

      return {
        id: String(variant.id),
        countryCode,
        planLabel,
        price: Number(variant.price ?? 0),
        name: fullName,
        gbPerMonth: variant.vpnGbPerMonth ?? null,
        days: variant.vpnDays ?? null,
        compareAt: variant.compareAtPrice ?? null,
      };
    });
  }, [isOutlineVpn, product?.variants]);

  const countryOptions = useMemo(
    () =>
      Array.from(new Set(vpnVariants.map((v) => v.countryCode))).sort(),
    [vpnVariants]
  );

  // Per-country stock from the server (admin switch + working server).
  // Missing map (older data) = treat every country as available.
  const vpnStock: Record<string, boolean> | null =
    isOutlineVpn && product?.vpnStock && typeof product.vpnStock === 'object' ? product.vpnStock : null;
  const countryInStock = (code: string) => (vpnStock ? vpnStock[code] === true : true);

  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [selectedPlan, setSelectedPlan] = useState<string>('');

  // Initialize selectedCountry when variants load
  useEffect(() => {
    if (!isOutlineVpn) return;
    if (!countryOptions.length) return;
    if (!selectedCountry) {
      setSelectedCountry(countryOptions.find((c) => countryInStock(c)) ?? countryOptions[0]);
    }
  }, [isOutlineVpn, countryOptions, selectedCountry]);

  // Plan options depend on selectedCountry
  const planOptions = useMemo(() => {
    if (!isOutlineVpn || !selectedCountry) return [];
    const candidates = vpnVariants
      .filter((v) => v.countryCode === selectedCountry)
      .sort((a, b) => (a.days ?? 0) - (b.days ?? 0) || a.price - b.price);
    return Array.from(new Set(candidates.map((v) => v.planLabel)));
  }, [isOutlineVpn, selectedCountry, vpnVariants]);

  // Initialize / reset selectedPlan when country or plans change
  useEffect(() => {
    if (!isOutlineVpn) return;
    if (!planOptions.length) {
      if (selectedPlan) setSelectedPlan('');
      return;
    }
    if (!selectedPlan || !planOptions.includes(selectedPlan)) {
      setSelectedPlan(planOptions[0]);
    }
  }, [isOutlineVpn, planOptions, selectedPlan]);

  const selectedVpnVariant = useMemo(() => {
    if (!isOutlineVpn || vpnVariants.length === 0) return null;
    const country = selectedCountry || vpnVariants[0].countryCode;

    // Prefer exact match (country + plan)
    if (selectedPlan) {
      const exact = vpnVariants.find(
        (v) => v.countryCode === country && v.planLabel === selectedPlan
      );
      if (exact) return exact;
    }

    // Fallback: any variant in that country
    const anyInCountry = vpnVariants.find(
      (v) => v.countryCode === country
    );
    if (anyInCountry) return anyInCountry;

    return vpnVariants[0];
  }, [isOutlineVpn, vpnVariants, selectedCountry, selectedPlan]);

  const selectedVpnPrice = selectedVpnVariant?.price ?? 0;

  // Sticky Buy bar on phones: shown while the main Buy button is off screen.
  const buyRef = useRef<HTMLButtonElement>(null);
  const [showStickyBuy, setShowStickyBuy] = useState(false);
  useEffect(() => {
    if (!isOutlineVpn || !buyRef.current || typeof IntersectionObserver === 'undefined') return;
    const el = buyRef.current;
    const io = new IntersectionObserver(([e]) => {
      // Only after the button has scrolled up past the top, not before reaching it.
      setShowStickyBuy(!e.isIntersecting && e.boundingClientRect.top < 0);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [isOutlineVpn]);

  // === Non-VPN (normal) variants: pre-calc per-variant stock for INSTANT products ===
  type AnyVariant = {
    id: string;
    availableInventoryCount?: number;
    [key: string]: any;
  };

  const instantVariantsStock: Record<string, number> = useMemo(() => {
    if (!isInstant || isOutlineVpn) return {};
    if (!Array.isArray(product?.variants)) return {};
    const out: Record<string, number> = {};
    for (const v of product.variants as AnyVariant[]) {
      const id = String(v.id);
      const raw = v.availableInventoryCount;
      const count =
        typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
      out[id] = count;
    }
    return out;
  }, [isInstant, isOutlineVpn, product?.variants]);

  // "Save %" is measured against the 1-month price (or the cheapest per-month plan).
  const baseMonthly: number | null = useMemo(() => {
    if (!Array.isArray(product?.variants)) return null;
    let best: number | null = null;
    for (const v of product.variants as any[]) {
      const m = monthsFromName(v.name);
      if (!m) continue;
      const pm = Number(v.price) / m;
      if (m === 1) return pm;
      if (best === null || pm > best) best = pm;
    }
    return best;
  }, [product?.variants]);

  const hasOutOfStockVariant =
    isInstant &&
    !isOutlineVpn &&
    Array.isArray(product?.variants) &&
    product.variants.some((v: any) => (instantVariantsStock[String(v.id)] ?? 0) <= 0);
  const alerts = useStockAlerts(product?.id ? String(product.id) : null, hasOutOfStockVariant);

  const preferredVariantId: string | null = useMemo(() => {
    if (!Array.isArray(product?.variants)) return null;
    const variants = product.variants as AnyVariant[];

    // Helper: how many we think are available for this variant
    const getStock = (v: AnyVariant): number => {
      if (!isInstant || isOutlineVpn) {
        // For MANUAL or outline-vpn we treat as "unlimited" here
        return Number.MAX_SAFE_INTEGER;
      }
      const id = String(v.id);
      return instantVariantsStock[id] ?? 0;
    };

    if (primaryVariant) {
      const stock = getStock(primaryVariant as AnyVariant);
      if (stock > 0) return String(primaryVariant.id);
    }

    const firstWithStock = variants.find((v) => getStock(v) > 0);
    if (firstWithStock) return String(firstWithStock.id);

    // Fallback: original behaviour – first variant
    return variants[0] ? String(variants[0].id) : null;
  }, [
    product?.variants,
    primaryVariant,
    isInstant,
    isOutlineVpn,
    instantVariantsStock,
  ]);

  // --- Track selected non-VPN variant for quantity max calculation ---
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    preferredVariantId
  );

  useEffect(() => {
    setSelectedVariantId(preferredVariantId);
  }, [preferredVariantId]);

  const selectedPlanForButton: { name: string; price: number; was: number | null } | null = (() => {
    if (isOutlineVpn) {
      if (!selectedVpnVariant) return null;
      const d = selectedVpnVariant.days;
      const m = d ? Math.max(1, Math.round(d / 30)) : null;
      const len = d ? (d % 30 === 0 ? `${m} Month${m! > 1 ? 's' : ''}` : `${d} Days`) : selectedVpnVariant.planLabel;
      return {
        name: `${flagForCountry(selectedVpnVariant.countryCode)} ${len}`,
        price: selectedVpnVariant.price,
        was: selectedVpnVariant.compareAt ?? null,
      };
    }
    if (!Array.isArray(product?.variants)) return null;
    const v = (product.variants as any[]).find((x) => String(x.id) === selectedVariantId);
    return v ? { name: String(v.name), price: Number(v.price), was: v.compareAtPrice ?? null } : null;
  })();


  // Total available for product (fallback if per-variant stock not available)
  const totalAvailableForProduct: number =
    typeof product?.availableInventoryCount === 'number'
      ? product.availableInventoryCount
      : 0;

  const currentVariantStock = useMemo(() => {
    if (!isInstant || isOutlineVpn) return null;
    if (!selectedVariantId) return null;
    return instantVariantsStock[selectedVariantId] ?? null;
  }, [isInstant, isOutlineVpn, selectedVariantId, instantVariantsStock]);

  // Quantity rules:
  // - MANUAL products: no quantity input, always 1
  // - outline-vpn: quantity allowed, max 10
  // - INSTANT products: quantity allowed, max = min(stock for selected variant, 10)
  const showQuantityInput = isInstant || isOutlineVpn;
  const outlineMaxPerOrder = 10;

  let maxQuantity = 1;
  if (isOutlineVpn) {
    maxQuantity = outlineMaxPerOrder;
  } else if (isInstant) {
    const stock = currentVariantStock ?? totalAvailableForProduct;
    if (stock && stock > 0) {
      maxQuantity = Math.min(stock, 10);
    } else {
      maxQuantity = 10;
    }
  }

  if (maxQuantity < 1) {
    maxQuantity = 1;
  }

  return (
    <>
      {/* Full-screen order animation while the purchase is processing */}
      {pending && <OrderProcessingOverlay productName={product?.name} />}

      {/* hidden ids */}
      <input type="hidden" name="productId" value={product.id} />
      <input type="hidden" name="productSlug" value={product.slug} />

      {/* For outline-vpn: hidden selected variantId field */}
      {isOutlineVpn && (
        <input
          type="hidden"
          name="variantId"
          value={selectedVpnVariant?.id ?? ''}
        />
      )}

      {/* Error alert – only for non-wallet errors */}
      {otherErrorMessage && (
        <div className="rounded-lg border border-red-700 bg-red-900/30 px-3 py-2 text-xs text-red-100">
          {otherErrorMessage}
        </div>
      )}

      {/* Variants / pricing */}
      <div className="space-y-3">
        {isOutlineVpn ? (
          <>
            {/* COUNTRY TILES */}
            <div className="space-y-2.5">
              <p className="text-[15px] font-semibold text-slate-50">Choose country</p>
              <div role="radiogroup" aria-label="Country" className="grid grid-cols-3 gap-2">
                {countryOptions.map((code) => {
                  const label = COUNTRY_LABELS[code] ?? code;
                  const ok = countryInStock(code);
                  const on = ok && selectedCountry === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={!ok}
                      onClick={() => {
                        setSelectedCountry(code);
                        setSelectedPlan(''); // let effect pick default for new country
                      }}
                      className={`relative flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2.5 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                        on
                          ? 'border-2 border-emerald-500 bg-emerald-500/10'
                          : ok
                            ? 'border border-slate-800 bg-slate-900 hover:border-slate-600'
                            : 'cursor-not-allowed border border-dashed border-slate-700'
                      }`}
                    >
                      {on && (
                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-emerald-950">
                          <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        </span>
                      )}
                      <span className={`text-[28px] leading-none ${ok ? '' : 'opacity-45 grayscale'}`} aria-hidden="true">
                        {flagForCountry(code)}
                      </span>
                      <span className={`text-[12.5px] font-semibold ${on ? 'text-white' : ok ? 'text-slate-200' : 'text-slate-500'}`}>
                        {label}
                      </span>
                      {!ok && <span className="text-[9.5px] font-semibold text-red-400">Out of stock</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* PLAN LIST */}
            {planOptions.length > 0 && (
              <div className="space-y-2">
                <p className="text-[15px] font-semibold text-slate-50">Choose plan</p>
                <div role="radiogroup" aria-label="Plan" className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
                  {planOptions.map((label, idx) => {
                    const v = vpnVariants.find((x) => x.countryCode === selectedCountry && x.planLabel === label);
                    if (!v) return null;
                    const on = selectedPlan === label;
                    const months = v.days ? Math.max(1, Math.round(v.days / 30)) : null;
                    const lengthText = v.days
                      ? v.days % 30 === 0
                        ? `${months} Month${months! > 1 ? 's' : ''}`
                        : `${v.days} Days`
                      : label;
                    const gbText =
                      v.gbPerMonth != null && months
                        ? v.gbPerMonth > 0
                          ? `${(v.gbPerMonth * months).toLocaleString()} GB${months > 1 ? ' in total' : ''}`
                          : 'Unlimited data'
                        : v.days
                          ? label
                          : null;
                    return (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setSelectedPlan(label)}
                        className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400 ${
                          idx === planOptions.length - 1 ? '' : 'border-b border-slate-800'
                        } ${on ? 'bg-emerald-500/10 shadow-[inset_3px_0_0_#10b981]' : 'hover:bg-slate-800/40'}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-[18px] w-[18px] flex-none rounded-full transition ${
                            on ? 'border-[5px] border-emerald-500 bg-emerald-950' : 'border-2 border-slate-600'
                          }`}
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className={`text-sm font-semibold ${on ? 'text-white' : 'text-slate-100'}`}>{lengthText}</span>
                          {gbText && <span className={`text-[11px] ${on ? 'text-slate-400' : 'text-slate-500'}`}>{gbText}</span>}
                        </span>
                        <span className="flex flex-none flex-col items-end">
                          {v.compareAt ? <WasPrice amount={v.compareAt} /> : null}
                          <span className={`text-[15px] font-bold tabular-nums ${on ? 'text-emerald-300' : 'text-slate-50'}`}>
                            {formatKS(v.price)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-[15px] font-semibold text-slate-50">Choose plan</p>
            {Array.isArray(product.planGroups) && product.planGroups.length > 0 && product.variants.length > 0 ? (
              <GroupedPlanCards
                groups={product.planGroups}
                variants={product.variants}
                selectedId={selectedVariantId}
                preferredId={preferredVariantId}
                stockFor={(id) => (isInstant && !isOutlineVpn ? instantVariantsStock[id] ?? 0 : null)}
                onSelect={setSelectedVariantId}
              />
            ) : product.variants.length === 0 ? (
              <p className="text-xs text-slate-500">Pricing not configured for this product.</p>
            ) : (
              <div className="mt-2 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
                {product.variants.map((variant: any, idx: number) => {
                  const variantId = String(variant.id);
                  const variantStock =
                    isInstant && !isOutlineVpn ? instantVariantsStock[variantId] ?? 0 : null;
                  const isVariantOutOfStock = isInstant && !isOutlineVpn && (variantStock ?? 0) <= 0;
                  const isSelected = !isVariantOutOfStock && selectedVariantId === variantId;
                  const months = monthsFromName(variant.name);
                  const perMonth = months && months > 1 ? Math.round(Number(variant.price) / months) : null;
                  const save =
                    perMonth && baseMonthly ? Math.round((1 - perMonth / baseMonthly) * 100) : 0;
                  const last = idx === product.variants.length - 1;

                  return (
                    <label
                      key={variant.id}
                      className={`relative flex items-center gap-3 px-3.5 py-3.5 transition focus-within:ring-2 focus-within:ring-inset focus-within:ring-emerald-400/60 ${
                        last ? '' : 'border-b border-slate-800'
                      } ${
                        isVariantOutOfStock
                          ? 'cursor-default bg-slate-950/40'
                          : isSelected
                            ? 'cursor-pointer bg-emerald-500/10 shadow-[inset_3px_0_0_#10b981]'
                            : 'cursor-pointer hover:bg-slate-800/40'
                      }`}
                    >
                      <input
                        className="sr-only"
                        type="radio"
                        name="variantId"
                        value={variant.id}
                        disabled={isVariantOutOfStock}
                        defaultChecked={preferredVariantId !== null && variantId === preferredVariantId}
                        onChange={() => setSelectedVariantId(variantId)}
                      />
                      <span
                        aria-hidden="true"
                        className={`h-[18px] w-[18px] flex-none rounded-full border-2 transition ${
                          isVariantOutOfStock
                            ? 'border-dashed border-slate-700'
                            : isSelected
                              ? 'border-[5px] border-emerald-500 bg-emerald-950'
                              : 'border-slate-600'
                        }`}
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span
                          className={`text-sm font-semibold ${
                            isVariantOutOfStock ? 'text-slate-500' : isSelected ? 'text-white' : 'text-slate-100'
                          }`}
                        >
                          {variant.name}
                        </span>
                        {isVariantOutOfStock ? (
                          <span className="text-[11px] font-semibold text-red-400">Out of stock</span>
                        ) : null}
                      </span>
                      {isVariantOutOfStock ? (
                        <NotifyMe
                          variantId={variantId}
                          label={[product?.name, variant.name].filter(Boolean).join(' · ')}
                          productSlug={String(product?.slug ?? '')}
                          waiting={alerts.waiting.has(variantId)}
                          loggedIn={alerts.loggedIn}
                          email={alerts.email}
                          onDone={alerts.markWaiting}
                        />
                      ) : (
                        <span className="flex flex-none flex-col items-end">
                          {variant.compareAtPrice ? <WasPrice amount={variant.compareAtPrice} /> : null}
                          <span
                            className={`text-[15px] font-bold tabular-nums ${
                              isSelected ? 'text-emerald-300' : 'text-slate-50'
                            }`}
                          >
                            {formatKS(variant.price)}
                          </span>
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Quantity */}
      {showQuantityInput ? (
        <div className="space-y-1">
          <label
            className="text-xs uppercase text-slate-400"
            htmlFor="quantity"
          >
            Quantity
          </label>
          <input
            id="quantity"
            type="number"
            min={1}
            max={maxQuantity}
            defaultValue={1}
            name="quantity"
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <p className="text-[11px] text-slate-500">
            {isOutlineVpn
              ? 'Maximum 10 VPN keys per order.'
              : `You can buy up to ${maxQuantity} for this selection.`}
          </p>
        </div>
      ) : (
        // MANUAL products: always quantity = 1
        <input type="hidden" name="quantity" value={1} />
      )}

      {/* Manual input fields */}
      {isManual && product.inputSchema && product.inputSchema.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs uppercase text-slate-400">
            Your details
          </p>
          {product.inputSchema.map((field: any) => (
            <div key={field.id} className="space-y-1">
              <label
                htmlFor={`field_${field.id}`}
                className="text-xs text-slate-300"
              >
                {field.label}
                {field.required && (
                  <span className="text-red-400"> *</span>
                )}
              </label>
              <input
                id={`field_${field.id}`}
                name={`field_${field.id}`}
                required={field.required}
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              {field.hint && (
                <p className="rounded-lg bg-sky-500/10 px-2.5 py-1.5 text-[11.5px] leading-relaxed text-sky-200">{field.hint}</p>
              )}
            </div>
          ))}
          <p className="text-[11px] text-slate-500">
            We use these details only to deliver your subscription correctly.
          </p>
        </div>
      )}

      {/* VPN: selected country out of stock */}
      {isOutlineVpn && product.isInStock && selectedCountry && !countryInStock(selectedCountry) && (
        <p className="text-xs text-red-400">
          This country is out of stock right now. Please choose another country.
        </p>
      )}

      {/* Stock message for INSTANT products (whole product) */}
      {(isInstant || isOutlineVpn) && !product.isInStock && (
        <p className="text-xs text-red-400">
          Currently out of stock. Check back soon.
        </p>
      )}

      {/* CTA – disabled while pending or cannot purchase */}
      <button
        ref={buyRef}
        type="submit"
        disabled={
          !product.isInStock ||
          pending ||
          (isOutlineVpn && !!selectedCountry && !countryInStock(selectedCountry))
        }
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span>
          {pending
            ? 'Processing…'
            : selectedPlanForButton
              ? `Buy ${selectedPlanForButton.name} · ${formatKS(selectedPlanForButton.price)}`
              : 'Purchase with wallet'}
        </span>
        {!pending && selectedPlanForButton?.was ? (
          <span className="rounded-md bg-emerald-950/15 px-1.5 py-px text-xs font-semibold text-emerald-950/80 line-through decoration-1">
            {Number(selectedPlanForButton.was).toLocaleString()}
          </span>
        ) : null}
      </button>
      {selectedPlanForButton?.was ? (
        <p className="text-center text-xs font-semibold text-rose-300">
          You save {formatKS(Number(selectedPlanForButton.was) - selectedPlanForButton.price)}
        </p>
      ) : null}

      {/* Small hint under button */}
      <p className="text-[11px] text-slate-500">
        Payment is deducted from your PremiumCity wallet balance.
      </p>

      {/* Phones: Buy bar that appears once the main button has scrolled away */}
      {isOutlineVpn && showStickyBuy && product.isInStock && selectedPlanForButton && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-950/95 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur sm:hidden">
          <div className="mx-auto flex max-w-md items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] text-slate-400">
                {flagForCountry(selectedVpnVariant?.countryCode ?? '')} {COUNTRY_LABELS[selectedVpnVariant?.countryCode ?? ''] ?? ''}
                {' · '}
                {selectedPlanForButton.name.replace(/^\S+\s/, '')}
              </p>
              <p className="text-[17px] font-bold tabular-nums text-white">{formatKS(selectedPlanForButton.price)}</p>
            </div>
            <button
              type="submit"
              disabled={pending || (!!selectedCountry && !countryInStock(selectedCountry))}
              className="min-h-[46px] rounded-xl bg-emerald-500 px-7 text-[15px] font-bold text-emerald-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {pending ? '…' : 'Buy'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function PurchaseForm(props: PurchaseFormProps) {
  return (
    <form action={purchaseProductAction} className="space-y-5">
      <PurchaseFormInner {...props} />
    </form>
  );
}
