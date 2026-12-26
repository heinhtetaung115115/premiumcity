'use client';

import { useState, useMemo, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { VpnSlideName, VpnSlides } from '@/components/VpnSlides';
import { PromoBanners } from '@/components/PromoBanners';
import type { PromoBanner } from '@/lib/banners';
import { NewYearBanner } from '@/components/WinterTheme';

type Category = {
  id: string;
  name: string;
  slug: string;
  /** No products yet: tapping it shows the "coming soon" screen. */
  comingSoon?: boolean;
};

/** "HOT DEAL" pill on cards with at least one discounted plan. */
function HotDealBadge() {
  return (
    <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 py-[3px] pl-1.5 pr-2 text-[8px] font-extrabold tracking-wide text-white shadow-[0_4px_12px_rgba(244,63,94,.35)] sm:text-[10px]">
      <svg className="h-2.5 w-2.5 sm:h-3 sm:w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2c1 3.5-1.5 5-1.5 7.5A2.5 2.5 0 0 0 13 12c1.4 0 2-1.2 2-2.5 2 1.6 3 3.8 3 6.1A6 6 0 0 1 6 15.6C6 10.8 10 8.6 12 2z" />
      </svg>
      HOT DEAL
    </span>
  );
}

type Variant = {
  id: string;
  name: string;
  price: number;
  isDefault: boolean;
  isActive: boolean;
  position: number;
  compareAtPrice?: number | null;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  productType: string;
  isInStock: boolean;
  imageUrl?: string | null;
  variants: Variant[];
};

type Props = {
  categories: Category[];
  products: Product[];
  walletBalance?: number | null;
  userName?: string | null;
  avatarUrl?: string | null;
  banners?: PromoBanner[];
};

function formatKS(amount: number) {
  return `${amount.toLocaleString()} KS`;
}

function getLowestPrice(product: Product): number {
  const prices = product.variants.filter((v) => v.isActive).map((v) => v.price);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

type SortOption = 'default' | 'price_low' | 'price_high' | 'name_az' | 'name_za';

type CatKind = 'movie' | 'game' | 'vpn' | 'music' | 'office' | 'ai' | 'other';

function categoryKind(name: string): CatKind {
  const n = name.toLowerCase();
  if (/stream|netflix|video|movie|series|film|tv/.test(n)) return 'movie';
  if (/game|gaming/.test(n)) return 'game';
  if (/vpn|security|outline/.test(n)) return 'vpn';
  if (/music|spotify|audio/.test(n)) return 'music';
  if (/microsoft|office|365|canva|design|productiv/.test(n)) return 'office';
  if (/(^|[^a-z])ai([^a-z]|$)|gpt|claude|gemini|grok|copilot|midjourney|artificial/.test(n)) return 'ai';
  return 'other';
}

/** Accent colour for each kind of category (used by the category pills). */
const CAT_COLORS: Record<CatKind, string> = {
  movie: '#f43f5e',
  game: '#fb923c',
  vpn: '#38bdf8',
  music: '#22c55e',
  office: '#f59e0b',
  ai: '#22d3ee',
  other: '#94a3b8',
};

function categoryIcon(name: string, cls = 'h-6 w-6') {
  const kind = categoryKind(name);
  const svg = (children: ReactNode) => (
    <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
  if (kind === 'movie')
    return svg(
      <>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="M10 9.5l5 2.5-5 2.5z" fill="currentColor" stroke="none" />
      </>
    );
  if (kind === 'game')
    return svg(
      <>
        <rect x="2" y="7" width="20" height="10" rx="4" />
        <path d="M7 12h2M8 11v2" />
        <circle cx="16" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
        <circle cx="17.5" cy="13" r="0.8" fill="currentColor" stroke="none" />
      </>
    );
  if (kind === 'vpn')
    return svg(
      <>
        <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
        <path d="M9 12l2 2 4-4" />
      </>
    );
  if (kind === 'music')
    return svg(
      <>
        <path d="M4 15v-3a8 8 0 0116 0v3" />
        <rect x="3" y="14" width="4" height="6" rx="1.5" />
        <rect x="17" y="14" width="4" height="6" rx="1.5" />
      </>
    );
  if (kind === 'office')
    return svg(
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </>
    );
  if (kind === 'ai')
    return svg(
      <>
        <rect x="5" y="5" width="14" height="14" rx="3.5" fill="currentColor" fillOpacity={0.18} strokeWidth={2.2} />
        <path d="M9 2.5v2.5M15 2.5v2.5M9 19v2.5M15 19v2.5M2.5 9h2.5M2.5 15h2.5M19 9h2.5M19 15h2.5" strokeWidth={2.2} />
        <path d="M12 7.2l1.35 3.45 3.45 1.35-3.45 1.35L12 16.8l-1.35-3.45L7.2 12l3.45-1.35z" fill="currentColor" stroke="none" />
      </>
    );
  return svg(
    <>
      <rect x="4" y="4" width="6" height="6" rx="1.5" />
      <rect x="14" y="4" width="6" height="6" rx="1.5" />
      <rect x="4" y="14" width="6" height="6" rx="1.5" />
      <rect x="14" y="14" width="6" height="6" rx="1.5" />
    </>
  );
}

function CategoryPill({
  label,
  icon,
  color,
  active,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={active ? { background: color, borderColor: color } : undefined}
      className={`inline-flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border py-2 pl-2.5 pr-3.5 text-[13px] font-medium transition active:scale-[0.97] ${
        active ? 'text-[#04130d]' : 'border-[#1e2a40] bg-[#0c1426] text-slate-300 hover:border-slate-600'
      }`}
    >
      <span style={active ? undefined : { color }}>{icon}</span>
      {label}
    </button>
  );
}

function InstantIcon() {
  return (
    <svg className="h-3 w-3 sm:h-3.5 sm:w-3.5" viewBox="0 0 16 16" fill="none">
      <path d="M8.5 1L3 9.5h4.5L7 15l6-8.5H8.5L9 1z" fill="currentColor" opacity="0.9" />
    </svg>
  );
}

function ManualIcon() {
  return (
    <svg className="h-3 w-3 sm:h-3.5 sm:w-3.5" viewBox="0 0 16 16" fill="none">
      <rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5 7h6M5 9.5h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** Shown when a customer opens a category that has no products yet. */
function ComingSoon({ name }: { name: string }) {
  const color = '#a78bfa';
  return (
    <div className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-[radial-gradient(90%_80%_at_50%_0%,rgba(139,92,246,0.22),rgba(15,23,42,0.6)_60%)] px-5 pb-8 pt-10 text-center">
      <div className="cs-stage relative mx-auto h-36 w-36">
        <span className="cs-ring absolute inset-0 rounded-full border border-dashed" style={{ borderColor: `${color}66` }} />
        <span className="cs-orbit absolute inset-0">
          <span className="absolute left-1/2 top-0 -ml-1.5 h-3 w-3 rounded-full" style={{ background: color, boxShadow: `0 0 14px ${color}` }} />
        </span>
        <span className="cs-orbit2 absolute inset-3">
          <span className="absolute bottom-0 left-1/2 -ml-1 h-2 w-2 rounded-full bg-sky-300 shadow-[0_0_10px_#7dd3fc]" />
        </span>
        <span
          className="cs-core absolute inset-8 flex items-center justify-center rounded-[28px] text-white"
          style={{ background: `linear-gradient(140deg, ${color}, #4c1d95)`, boxShadow: `0 18px 40px -12px ${color}` }}
        >
          {categoryIcon(name, 'h-10 w-10')}
        </span>
      </div>
      <p className="cs-shimmer mt-6 bg-[linear-gradient(90deg,#c4b5fd,#ffffff,#c4b5fd)] bg-[length:200%_100%] bg-clip-text text-2xl font-extrabold text-transparent">
        Coming soon
      </p>
      <p className="mt-1.5 text-sm text-slate-300">{name} products မကြာခင် ရောက်လာပါမယ်</p>
      <p className="mt-0.5 text-xs text-slate-500">We&apos;re adding them now. Check back soon!</p>
    </div>
  );
}

/** Compact wallet row: balance (with hide/show eye) + Top up + Orders tiles. */
function WalletRow({ balance }: { balance: number }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem('pc-hide-balance') === '1');
    } catch {
      /* storage unavailable */
    }
  }, []);
  function toggle() {
    setHidden((h) => {
      try {
        localStorage.setItem('pc-hide-balance', h ? '0' : '1');
      } catch {
        /* storage unavailable */
      }
      return !h;
    });
  }

  return (
    <div className="mb-6 grid grid-cols-[1fr_64px_64px] gap-2 sm:grid-cols-[1fr_96px_96px]">
      <div className="flex min-w-0 items-center gap-2.5 rounded-[18px] border border-emerald-400/30 bg-[linear-gradient(140deg,rgba(16,185,129,0.16),rgba(15,23,42,0.6))] px-3 py-2.5">
        <span className="flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-[11px] bg-emerald-500 text-emerald-950">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="6" width="18" height="13" rx="3" />
            <path d="M3 10h18" />
            <circle cx="16.5" cy="14.5" r="1.2" fill="currentColor" />
          </svg>
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10.5px] text-emerald-300">
            Wallet balance
            <button
              type="button"
              onClick={toggle}
              aria-label={hidden ? 'Show balance' : 'Hide balance'}
              aria-pressed={hidden}
              className="-m-1.5 rounded-md p-1.5 text-emerald-300 transition hover:text-emerald-100"
            >
              {hidden ? (
                <svg className="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                  <path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.3 4.2M6.6 6.6A17 17 0 002 12s3.5 7 10 7a9.8 9.8 0 005.4-1.6" />
                </svg>
              ) : (
                <svg className="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
          <p className="truncate text-lg font-bold tabular-nums text-slate-50">
            {hidden ? '••••••' : balance.toLocaleString()}{' '}
            <span className="text-[11.5px] font-medium text-slate-400">Ks</span>
          </p>
        </div>
      </div>

      <Link
        href="/topup"
        className="flex flex-col items-center justify-center gap-1.5 rounded-[18px] border border-[#1e2a40] bg-[#0c1426] transition hover:border-emerald-500/50 active:scale-[0.97]"
      >
        <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
          <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <span className="text-[10.5px] font-medium text-slate-300">Top up</span>
      </Link>
      <Link
        href="/orders"
        className="flex flex-col items-center justify-center gap-1.5 rounded-[18px] border border-[#1e2a40] bg-[#0c1426] transition hover:border-sky-500/50 active:scale-[0.97]"
      >
        <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-sky-500/15 text-sky-300">
          <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 8h14l-1 12H6z" />
            <path d="M9 8V6a3 3 0 016 0v2" />
          </svg>
        </span>
        <span className="text-[10.5px] font-medium text-slate-300">Orders</span>
      </Link>
    </div>
  );
}

export function HomeClient({ categories, products, walletBalance, userName, avatarUrl, banners = [] }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedCategoryInfo = categories.find((c) => c.id === selectedCategory) ?? null;
  const filteredAndSorted = useMemo(() => {
    let result = [...products];

    if (selectedCategory !== 'all') {
      result = result.filter((p) => p.categoryId === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q)) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }

    switch (sortBy) {
      case 'price_low':
        result.sort((a, b) => getLowestPrice(a) - getLowestPrice(b));
        break;
      case 'price_high':
        result.sort((a, b) => getLowestPrice(b) - getLowestPrice(a));
        break;
      case 'name_az':
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'name_za':
        result.sort((a, b) => b.name.localeCompare(a.name));
        break;
      default:
        break;
    }

    return result;
  }, [products, selectedCategory, sortBy, searchQuery]);

  // AI sits right after the movie/streaming category.
  const topCategories = useMemo(() => {
    const list = [...categories];
    const ai = list.findIndex((c) => categoryKind(c.name) === 'ai');
    if (ai < 0) return list;
    const [aiCat] = list.splice(ai, 1);
    const movie = list.findIndex((c) => categoryKind(c.name) === 'movie');
    list.splice(movie >= 0 ? movie + 1 : list.length, 0, aiCat);
    return list;
  }, [categories]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Profile"
              className="h-10 w-10 rounded-xl object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600">
              <svg className="h-6 w-6 text-white" viewBox="0 0 24 24" fill="none">
                <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="currentColor" />
              </svg>
            </div>
          )}
          <div>
            <p className="text-[11px] text-slate-500">
              {userName ? `Welcome back,` : 'Welcome to'}
            </p>
            <p className="text-base font-semibold text-slate-50">
              {userName || 'PremiumCity'}
            </p>
          </div>
        </div>
      </header>

      {walletBalance != null && <WalletRow balance={walletBalance} />}

      {/* Promo slider; the seasonal greeting shows only when no banners are set */}
      {banners.length > 0 ? <PromoBanners banners={banners} /> : <NewYearBanner />}

      {categories.length > 0 && (
        <div className="mb-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[15px] font-semibold text-slate-50">Categories</p>
          </div>
          {/* Category pills: one row you swipe sideways */}
          <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-2">
              <CategoryPill
                label="All"
                icon={categoryIcon('', 'h-[17px] w-[17px]')}
                color="#34d399"
                active={selectedCategory === 'all'}
                onClick={() => setSelectedCategory('all')}
              />
              {topCategories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <CategoryPill
                    key={cat.id}
                    label={cat.name}
                    icon={categoryIcon(cat.name, 'h-[17px] w-[17px]')}
                    color={CAT_COLORS[categoryKind(cat.name)]}
                    active={active}
                    onClick={() => setSelectedCategory(active ? 'all' : cat.id)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Search only */}
      <div className="mb-5">
        <div className="relative">
          <input
            type="text"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-700/60 bg-slate-900/80 py-2.5 pl-10 pr-3 text-sm text-slate-200 placeholder:text-slate-600 backdrop-blur focus:border-emerald-500 focus:outline-none"
          />
          <svg
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {(selectedCategory !== 'all' || searchQuery.trim()) && (
        <p className="mb-4 text-[10px] text-slate-500 sm:text-xs">
          {filteredAndSorted.length} of {products.length} products
          <button
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
              setSortBy('default');
            }}
            className="ml-2 text-emerald-400 hover:text-emerald-300"
          >
            Reset
          </button>
        </p>
      )}

      <div className="mb-3 flex items-center justify-between">
        <p className="text-[15px] font-semibold text-slate-50">
          {selectedCategory === 'all'
            ? 'All products'
            : categories.find((c) => c.id === selectedCategory)?.name ?? 'Products'}
        </p>
        <span className="text-xs text-slate-500">{filteredAndSorted.length} items</span>
      </div>

      {selectedCategoryInfo?.comingSoon && filteredAndSorted.length === 0 ? (
        <ComingSoon name={selectedCategoryInfo.name} />
      ) : filteredAndSorted.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-10 text-center text-xs text-slate-500">
          No products found. Try a different filter.
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-3 xl:grid-cols-4">
          {filteredAndSorted.map((product) => {
            const sorted = [...product.variants]
              .filter((v) => v.isActive)
              .sort((a, b) => a.price - b.price);
            const cheapest = sorted.length > 0 ? sorted[0] : null;
            const isInstant = product.productType === 'INSTANT';
            const isOutOfStock = product.isInStock === false;
            const hasDeal = sorted.some((v) => v.compareAtPrice && v.compareAtPrice > v.price);

            return (
              <Link key={product.id} href={`/product/${product.slug}`} className="group relative block">
                <div
                  className={`relative flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-300 ${
                    isOutOfStock
                      ? 'border-slate-800/60 bg-slate-900/30'
                      : 'border-slate-800/80 bg-slate-900/50 group-hover:border-emerald-500/40 group-hover:bg-slate-900/70'
                  }`}
                >
                  {/* Product image (square) with icon fallback */}
                  <div className="relative aspect-square w-full overflow-hidden bg-slate-800/40">
                    {product.slug === 'outline-vpn' ? (
                      <VpnSlides imageUrl={product.imageUrl} alt={product.name} dim={isOutOfStock} channel="home" intervalMs={3000} />
                    ) : product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                          isOutOfStock ? 'opacity-50 grayscale' : ''
                        }`}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-emerald-500/[0.08] text-emerald-400">
                        <div className="scale-[1.8]">{categoryIcon(product.categoryName)}</div>
                      </div>
                    )}
                    {/* Instant/Manual badge on the image */}
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-md bg-black/55 px-1.5 py-[3px] text-[8px] font-semibold text-emerald-300 backdrop-blur-sm sm:text-[9px]">
                      {isInstant ? <InstantIcon /> : <ManualIcon />}
                      <span className="hidden sm:inline">{isInstant ? 'Instant' : 'Manual'}</span>
                    </span>
                    {hasDeal && !isOutOfStock && <HotDealBadge />}
                  </div>

                  {/* Info */}
                  <div className="flex flex-1 flex-col p-2.5 sm:p-3">
                    <span className="mb-1 self-start rounded-md bg-slate-800/70 px-1.5 py-[2px] text-[8px] font-medium uppercase tracking-wider text-slate-400 sm:text-[9px]">
                      {product.categoryName}
                    </span>

                    <h2 className="text-[11px] font-semibold leading-snug text-slate-100 line-clamp-2 sm:text-sm">
                      {product.slug === 'outline-vpn' ? <VpnSlideName name={product.name} channel="home" /> : product.name}
                    </h2>

                    <div className="flex-1" />

                    <div className="mt-2 flex items-end justify-between gap-1">
                      <div>
                        {isOutOfStock ? (
                          <span className="text-[10px] font-medium text-red-400/80 sm:text-xs">Out of stock</span>
                        ) : cheapest ? (
                          <>
                            <p className="text-[9px] text-slate-500 sm:text-[10px]">from</p>
                            <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm font-bold tracking-tight text-emerald-400 sm:text-base">
                              {formatKS(cheapest.price)}
                              {cheapest.compareAtPrice && cheapest.compareAtPrice > cheapest.price ? (
                                <span className="rounded bg-rose-400/[0.12] px-1 text-[10px] font-semibold text-rose-300 line-through decoration-1 sm:text-[11px]">
                                  {Number(cheapest.compareAtPrice).toLocaleString()}
                                </span>
                              ) : null}
                            </p>
                          </>
                        ) : (
                          <span className="text-[10px] font-medium text-emerald-400 sm:text-xs">Available</span>
                        )}
                      </div>
                    </div>

                    {/* Buy now button */}
                    <div
                      className={`mt-2.5 flex w-full items-center justify-center rounded-lg py-1.5 text-[11px] font-semibold transition sm:text-xs ${
                        isOutOfStock
                          ? 'bg-slate-800 text-slate-500'
                          : 'bg-emerald-500 text-slate-950 group-hover:bg-emerald-400'
                      }`}
                    >
                      {isOutOfStock ? 'Sold out' : 'Buy now'}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </main>
  );
}
