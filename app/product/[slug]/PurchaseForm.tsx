'use client';

import { useFormStatus } from 'react-dom';
import OrderProcessingOverlay from '@/components/OrderProcessingOverlay';
import { useMemo, useState, useEffect } from 'react';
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

/** "3 Months", "1 Year", "6 လ" → number of months, else null. */
function monthsFromName(name: unknown): number | null {
  const t = String(name ?? '');
  const y = t.match(/(\d+)\s*(?:years?|yrs?)\b/i);
  if (y) return Number(y[1]) * 12;
  const m = t.match(/(\d+)\s*(?:months?|mos?\b|လ)/i);
  if (m) return Number(m[1]);
  return null;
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
    const candidates = vpnVariants.filter(
      (v) => v.countryCode === selectedCountry
    );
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

  const selectedPlanForButton: { name: string; price: number } | null = (() => {
    if (isOutlineVpn || !Array.isArray(product?.variants)) return null;
    const v = (product.variants as any[]).find((x) => String(x.id) === selectedVariantId);
    return v ? { name: String(v.name), price: Number(v.price) } : null;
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
            {/* COUNTRY SELECT */}
            <div className="space-y-1">
              <label className="text-xs uppercase text-slate-400">
                Choose country
              </label>
              <select
                className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                value={selectedCountry}
                onChange={(e) => {
                  setSelectedCountry(e.target.value);
                  setSelectedPlan(''); // let effect pick default for new country
                }}
              >
                {countryOptions.map((code) => {
                  const label = COUNTRY_LABELS[code] ?? code;
                  return (
                    <option key={code} value={code} disabled={!countryInStock(code)}>
                      {flagForCountry(code)} {label}
                      {countryInStock(code) ? '' : ' — Out of stock'}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* PLAN SELECT */}
            <div className="space-y-1">
              <label className="text-xs uppercase text-slate-400">
                Choose data plan
              </label>
              <select
                className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                value={selectedPlan}
                onChange={(e) => setSelectedPlan(e.target.value)}
              >
                {planOptions.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Price display */}
            {selectedVpnVariant && (
              <p className="text-xs text-slate-400">
                Price{' '}
                <span className="font-semibold text-emerald-300">
                  {formatKS(selectedVpnPrice)}
                </span>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-[15px] font-semibold text-slate-50">Choose plan</p>
            {product.variants.length === 0 ? (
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
                          {!isVariantOutOfStock && save >= 3 && (
                            <span
                              className={`ml-1.5 inline-block rounded-md px-1.5 py-px align-[2px] text-[10px] font-bold ${
                                isSelected ? 'bg-emerald-500 text-emerald-950' : 'bg-emerald-500/15 text-emerald-300'
                              }`}
                            >
                              Save {save}%
                            </span>
                          )}
                        </span>
                        {isVariantOutOfStock ? (
                          <span className="text-[11px] font-semibold text-red-400">Out of stock</span>
                        ) : perMonth ? (
                          <span className={`text-[11px] tabular-nums ${isSelected ? 'text-slate-400' : 'text-slate-500'}`}>
                            {perMonth.toLocaleString()} KS / month
                          </span>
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
                        <span
                          className={`flex-none text-[15px] font-bold tabular-nums ${
                            isSelected ? 'text-emerald-300' : 'text-slate-50'
                          }`}
                        >
                          {formatKS(variant.price)}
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
      </button>

      {/* Small hint under button */}
      <p className="text-[11px] text-slate-500">
        Payment is deducted from your PremiumCity wallet balance.
      </p>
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
