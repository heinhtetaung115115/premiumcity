import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { VpnSlides, WorksInApps } from '@/components/VpnSlides';
import { listVpnApps } from '@/lib/vpnApps';
import Link from 'next/link';
import { getProductBySlug } from '@/lib/catalog';
import { InsufficientFundsModal } from '@/components/InsufficientFundsModal';
import { PurchaseForm } from './PurchaseForm';

type ProductPageProps = {
  params: { slug: string };
  searchParams?: { error?: string };
};

function formatKS(amount: number) {
  return `${amount.toLocaleString()} KS`;
}

function decodeError(raw: string | undefined | null): string | null {
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

const PLATFORM_ICONS: Record<string, { label: string; path: ReactNode }> = {
  phone: { label: 'Phone', path: <><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M11 18.5h2" /></> },
  tablet: { label: 'Tablet', path: <><rect x="4" y="3" width="16" height="18" rx="2.2" /><path d="M11 18h2" /></> },
  computer: { label: 'Computer', path: <><rect x="3" y="4" width="18" height="12" rx="1.8" /><path d="M8 20h8M12 16v4" /></> },
  tv: { label: 'TV', path: <><rect x="2.5" y="5" width="19" height="12.5" rx="2" /><path d="M8 21h8M9 2.5l3 2.5 3-2.5" /></> },
};

/** "Available on all platforms" icons, set per product in admin. */
function PlatformsBox({ platforms }: { platforms: string[] }) {
  const list = platforms.filter((p) => PLATFORM_ICONS[p]);
  if (list.length === 0) return null;
  return (
    <div className="mb-4 rounded-2xl border border-[#1e2a40] bg-[#0c1426] px-3 pb-2.5 pt-2.5">
      <p className="mb-2 text-center text-xs font-semibold text-slate-300">
        {list.length === 4 ? 'Available on all platforms' : 'Available on'}
      </p>
      <div className="flex justify-around">
        {list.map((p) => (
          <span key={p} className="flex flex-col items-center gap-1 text-emerald-300">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {PLATFORM_ICONS[p].path}
            </svg>
            <span className="text-[10.5px] text-slate-400">{PLATFORM_ICONS[p].label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default async function ProductPage({
  params,
  searchParams,
}: ProductPageProps) {
  const product = await getProductBySlug(params.slug);

  if (!product || product.status !== 'ACTIVE') {
    notFound();
  }

  const errorCode = searchParams?.error || null;
  const showInsufficientModal = errorCode === 'INSUFFICIENT_FUNDS';
  const otherErrorMessage =
    errorCode && errorCode !== 'INSUFFICIENT_FUNDS'
      ? decodeError(errorCode)
      : null;

  const hasVariants = product.variants.length > 0;
  const primaryVariant = hasVariants ? product.variants[0] : null;

  const isInstant = product.productType === 'INSTANT';
  const isManual = product.productType === 'MANUAL';

  // outline-vpn stock is per country (admin switch + working server), not inventory.
  const isOutlineVpn = product.slug === 'outline-vpn';
  const vpnApps = isOutlineVpn ? (await listVpnApps()).apps : [];
  const canPurchase =
    hasVariants &&
    (isOutlineVpn ? product.isInStock : isManual || (isInstant && product.isInStock));

  const categorySlug = product.category?.slug ?? null;

  // Admin-controlled tags: array of { key, value }
  const tags: { key: string; value: string }[] = Array.isArray((product as any).tags)
    ? (product as any).tags.filter(
        (t: any) => t && typeof t.key === 'string' && typeof t.value === 'string' && t.key.trim() && t.value.trim()
      )
    : [];

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      {/* 🔔 Wallet insufficient funds modal */}
      <InsufficientFundsModal showOnMount={showInsufficientModal} />

      {/* Back link */}
      <div className="mb-4">
        <Link
          href={categorySlug ? `/category/${categorySlug}` : '/'}
          className="inline-flex items-center gap-1 text-sm text-emerald-300 hover:text-emerald-200"
        >
          ← Back
        </Link>
      </div>

      <div className="space-y-4">
        {/* ── HERO CARD (Design 1: photo top) ── */}
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
          {/* Product photo */}
          <div
            className={`relative w-full overflow-hidden bg-slate-800/40 ${
              isOutlineVpn ? 'aspect-[16/10]' : 'aspect-square sm:aspect-[4/3]'
            }`}
          >
            {isOutlineVpn ? (
              <VpnSlides imageUrl={(product as any).imageUrl} alt={product.name} wide dim={!product.isInStock} />
            ) : (product as any).imageUrl ? (
              <>
                {/* Blurred copy fills any empty space so the whole photo can show uncropped */}
                <img
                  src={(product as any).imageUrl}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl"
                />
                <img
                  src={(product as any).imageUrl}
                  alt={product.name}
                  className={`relative h-full w-full object-contain ${!product.isInStock && isInstant ? 'opacity-60 grayscale' : ''}`}
                />
              </>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-emerald-500/[0.08] text-emerald-400">
                <svg className="h-16 w-16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4}>
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M10 9l5 3-5 3V9z" fill="currentColor" stroke="none" />
                </svg>
              </div>
            )}
            {/* Delivery + stock badge overlaid */}
            <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-emerald-300 backdrop-blur-sm">
                {isInstant ? '⚡ Instant' : '📦 Manual'}
              </span>
              {(isInstant || isOutlineVpn) && (
                <span
                  className={`inline-flex items-center rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium backdrop-blur-sm ${
                    product.isInStock ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {product.isInStock ? 'In stock' : 'Out of stock'}
                </span>
              )}
            </div>
          </div>

          {/* Info below photo */}
          <div className="p-5">
            <PlatformsBox platforms={(product as any).platforms ?? []} />
            {product.category?.name && (
              <p className="text-[10px] uppercase tracking-wide text-slate-500">
                {product.category.name}
              </p>
            )}
            <h1 className="mt-1 text-2xl font-semibold text-slate-50">{product.name}</h1>

            {/* Sold count — "Hot seller" animated flame */}
            <style
              dangerouslySetInnerHTML={{
                __html: `
@keyframes pcFireFlicker {
  0%, 100% { transform: scale(1) rotate(-2deg); opacity: 1; }
  50%      { transform: scale(1.15) rotate(2deg); opacity: 0.85; }
}
.pc-flame {
  display: inline-block;
  transform-origin: center bottom;
  animation: pcFireFlicker 0.8s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .pc-flame { animation: none; }
}
`,
              }}
            />
            <div className="mt-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-gradient-to-br from-orange-500/[0.15] to-orange-600/[0.05] px-3.5 py-1.5">
                <span className="pc-flame text-base leading-none" aria-hidden="true">
                  🔥
                </span>
                <span className="text-[13px] text-orange-200">
                  <span className="font-bold text-orange-400">
                    {((product as any).soldCount ?? 0).toLocaleString('en-US')}
                  </span>{' '}
                  sold
                </span>
              </span>
            </div>

            {/* ── Admin-controlled pill tags ── */}
            {tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {tags.map((t, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px]"
                  >
                    <span className="text-slate-500">{t.key}</span>
                    <span className="font-medium text-slate-200">{t.value}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ── Details ── */}
        {product.description && (
          <section className="rounded-2xl border border-slate-800 bg-slate-950 px-5 py-4">
            <h2 className="mb-1.5 text-sm font-semibold text-slate-100">Details</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">{product.description}</p>
          </section>
        )}

        {/* ── Delivery info ── */}
        {product.deliveryNote && (
          <section className="rounded-2xl border border-slate-800 bg-slate-950 px-5 py-4">
            <h2 className="mb-1.5 text-sm font-semibold text-slate-100">Delivery info</h2>
            <p className="whitespace-pre-line text-sm text-slate-300">{product.deliveryNote}</p>
          </section>
        )}

        {/* ── Purchase card (plan select + buy) ── */}
        <section className="rounded-2xl border border-slate-800 bg-slate-950 px-5 py-5 shadow-lg shadow-black/40">
          <PurchaseForm
            product={product}
            isManual={isManual}
            isInstant={isInstant}
            canPurchase={canPurchase}
            primaryVariant={primaryVariant}
            otherErrorMessage={otherErrorMessage}
          />
        </section>

        {isOutlineVpn && <WorksInApps apps={vpnApps} />}
      </div>
    </main>
  );
}
