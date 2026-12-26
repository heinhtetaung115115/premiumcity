'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PromoBanner } from '@/lib/banners';
import { bannerColor } from './bannerStyles';

const ICON_ART: Record<string, ReactNode> = {
  gift: (
    <>
      <rect x="18" y="42" width="64" height="44" rx="6" fill="#fff" opacity=".95" />
      <rect x="12" y="30" width="76" height="16" rx="5" fill="#fde68a" />
      <rect x="45" y="30" width="10" height="56" fill="#f43f5e" />
      <path d="M50 30c-8-14-26-14-22-2 2 5 14 4 22 2zm0 0c8-14 26-14 22-2-2 5-14 4-22 2z" fill="#f43f5e" />
    </>
  ),
  percent: (
    <>
      <circle cx="50" cy="50" r="38" fill="#fef3c7" />
      <path d="M34 66l32-32" stroke="#e11d48" strokeWidth="8" strokeLinecap="round" />
      <circle cx="36" cy="38" r="7" fill="#e11d48" />
      <circle cx="64" cy="62" r="7" fill="#e11d48" />
    </>
  ),
  tag: (
    <>
      <path d="M14 46V18a4 4 0 014-4h28l40 40-32 32z" fill="#fde68a" />
      <circle cx="32" cy="32" r="6" fill="#b45309" />
      <path d="M44 58l16-16" stroke="#b45309" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  fire: (
    <>
      <path d="M50 10c4 16 22 22 22 46a22 22 0 01-44 0c0-12 6-18 10-24 2 8 6 10 8 10 0-12-2-20 4-32z" fill="#fb923c" />
      <path d="M50 50c2 8 12 10 12 20a12 12 0 01-24 0c0-6 4-10 6-12 1 4 3 5 4 5 0-6 0-9 2-13z" fill="#fde047" />
    </>
  ),
  bolt: <path d="M56 8L22 56h22l-6 36 36-50H52z" fill="#fde047" stroke="#ca8a04" strokeWidth="3" strokeLinejoin="round" />,
  rocket: (
    <>
      <path d="M50 10c16 10 22 30 16 52H34C28 40 34 20 50 10z" fill="#e0f2fe" />
      <circle cx="50" cy="38" r="8" fill="#0ea5e9" />
      <path d="M34 62l-10 14 14-4zM66 62l10 14-14-4z" fill="#38bdf8" />
      <path d="M42 66h16l-8 22z" fill="#fbbf24" />
    </>
  ),
  phone: (
    <>
      <rect x="28" y="8" width="44" height="84" rx="10" fill="#e2e8f0" />
      <rect x="33" y="18" width="34" height="58" rx="4" fill="#10b981" />
      <path d="M42 46l6 6 12-12" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="84" r="3" fill="#64748b" />
    </>
  ),
  shield: (
    <>
      <path d="M50 12l30 12v22c0 20-13 34-30 42-17-8-30-22-30-42V24z" fill="#ede9fe" />
      <path d="M38 50l9 9 17-18" fill="none" stroke="#7c3aed" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  play: (
    <>
      <rect x="10" y="22" width="80" height="56" rx="12" fill="#fff" />
      <path d="M42 36l22 14-22 14z" fill="#e11d48" />
    </>
  ),
  music: (
    <>
      <path d="M18 60V48a32 32 0 0164 0v12" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" />
      <rect x="12" y="56" width="18" height="28" rx="7" fill="#22c55e" />
      <rect x="70" y="56" width="18" height="28" rx="7" fill="#22c55e" />
    </>
  ),
  crown: (
    <>
      <path d="M14 34l18 18 18-28 18 28 18-18-8 44H22z" fill="#fde047" stroke="#ca8a04" strokeWidth="3" strokeLinejoin="round" />
      <rect x="22" y="80" width="56" height="8" rx="3" fill="#ca8a04" />
    </>
  ),
  star: (
    <path d="M50 12l11 23 25 3-18 17 5 25-23-12-23 12 5-25-18-17 25-3z" fill="#fef3c7" stroke="#f59e0b" strokeWidth="4" strokeLinejoin="round" />
  ),
  heart: <path d="M50 84S14 62 14 38a18 18 0 0136-6 18 18 0 0136 6c0 24-36 46-36 46z" fill="#fb7185" stroke="#fff" strokeWidth="3" />,
  wallet: (
    <>
      <rect x="12" y="26" width="76" height="54" rx="10" fill="#d1fae5" />
      <path d="M12 38h76" stroke="#10b981" strokeWidth="6" />
      <rect x="60" y="48" width="28" height="18" rx="6" fill="#10b981" />
      <circle cx="70" cy="57" r="4" fill="#fff" />
    </>
  ),
  clock: (
    <>
      <circle cx="50" cy="52" r="36" fill="#fff" />
      <path d="M50 30v24l14 9" stroke="#0f172a" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M30 12l-12 10M70 12l12 10" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  snow: (
    <g stroke="#e0f2fe" strokeWidth="6" strokeLinecap="round">
      <path d="M50 12v76M17 31l66 38M17 69l66-38" />
      <path d="M40 18l10 8 10-8M40 82l10-8 10 8" fill="none" />
    </g>
  ),
};

/** Banner icon picture (also used by the admin icon picker). */
export function BannerIconArt({ icon, className = '' }: { icon: string; className?: string }) {
  if (icon === 'none') return null;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      {ICON_ART[icon] ?? ICON_ART.gift}
    </svg>
  );
}

function BannerArt({ icon }: { icon: string }) {
  if (icon === 'none') return null;
  return (
    <BannerIconArt icon={icon} className="pb-bob h-[88px] w-[88px] flex-shrink-0 drop-shadow-[0_10px_12px_rgba(0,0,0,0.35)]" />
  );
}

/** "Ends in 2d 05:12:09" — ticks every second, only after the page has loaded. */
function Countdown({ endsAt, onImage = false }: { endsAt: string; onImage?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  const left = new Date(endsAt).getTime() - now;
  if (left <= 0) return null;
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hms = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-white ${
        onImage ? 'bg-black/55 backdrop-blur' : 'bg-black/25'
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2" />
      </svg>
      Ends in {d > 0 ? `${d}d ` : ''}
      {hms}
    </span>
  );
}

/** Polished banner button: gold gradient pill, arrow badge, soft glow and a light sweep. */
function BannerButton({ label }: { label: string }) {
  return (
    <span className="pb-shine relative inline-flex items-center gap-1.5 overflow-hidden rounded-full bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 py-1 pl-3.5 pr-1 text-xs font-extrabold text-slate-900 shadow-[0_8px_20px_-6px_rgba(251,191,36,0.75),inset_0_1px_0_rgba(255,255,255,0.7)] ring-1 ring-white/50 sm:py-1.5 sm:pl-4 sm:text-sm">
      {label}
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-amber-300 sm:h-7 sm:w-7">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </span>
  );
}

function Slide({ b }: { b: PromoBanner }) {
  const inner =
    b.kind === 'image' && b.imageUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <div className="relative h-full w-full">
        <img src={b.imageUrl} alt={b.title || 'Promotion'} className="h-full w-full object-cover" draggable={false} />
        {b.endsAt && (
          <div className="absolute bottom-2.5 left-2.5">
            <Countdown endsAt={b.endsAt} onImage />
          </div>
        )}
        {b.buttonLabel && b.link && (
          <span className="absolute bottom-2.5 right-2.5 sm:bottom-4 sm:right-4">
            <BannerButton label={b.buttonLabel} />
          </span>
        )}
      </div>
    ) : (
      <div
        className={`relative flex h-full w-full items-center overflow-hidden py-4 pl-[18px] pr-2.5 ${
          bannerColor(b.color).animated ? 'pb-moving' : ''
        }`}
        style={{
          background: bannerColor(b.color).bg,
          backgroundSize: bannerColor(b.color).animated ? '300% 300%' : undefined,
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_100%_0%,rgba(255,255,255,0.18),transparent_60%)]" />
        <div className="relative z-[1] flex min-w-0 flex-1 flex-col items-start gap-[3px]">
          {(b.tag || b.endsAt) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {b.tag && (
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10.5px] font-semibold text-white">{b.tag}</span>
              )}
              {b.endsAt && <Countdown endsAt={b.endsAt} />}
            </div>
          )}
          <p className="mt-1 line-clamp-2 text-[19px] font-bold leading-tight text-white">{b.title}</p>
          {b.subtitle && <p className="line-clamp-2 text-xs leading-snug text-white/80">{b.subtitle}</p>}
          {b.buttonLabel && b.link && (
            <span className="mt-2">
              <BannerButton label={b.buttonLabel} />
            </span>
          )}
        </div>
        <div className="relative z-[1]">
          <BannerArt icon={b.icon} />
        </div>
      </div>
    );

  const cls = 'block h-full w-full flex-shrink-0 snap-center';
  if (!b.link) return <div className={cls}>{inner}</div>;
  const external = /^https?:\/\//i.test(b.link);
  return external ? (
    <a href={b.link} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={b.link} className={cls}>
      {inner}
    </Link>
  );
}

/** Home page promo slider: auto-moves every 3s, swipeable, dots underneath. */
export function PromoBanners({ banners }: { banners: PromoBanner[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const paused = useRef(false);
  const count = banners.length;

  const goTo = useCallback((i: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);

  // Track which slide is showing while the customer swipes.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  // Auto-advance (skipped for reduced motion, a single banner, or while touched).
  useEffect(() => {
    if (count < 2) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (paused.current || document.hidden) return;
      goTo((index + 1) % count);
    }, 3000);
    return () => clearInterval(t);
  }, [index, count, goTo]);

  if (count === 0) return null;

  return (
    <div className="mx-auto mb-6 w-full sm:max-w-[760px]">
      <div
        ref={ref}
        onPointerDown={() => (paused.current = true)}
        onPointerUp={() => setTimeout(() => (paused.current = false), 2500)}
        onMouseEnter={() => (paused.current = true)}
        onMouseLeave={() => (paused.current = false)}
        className="flex h-40 snap-x snap-mandatory overflow-x-auto rounded-[22px] shadow-[0_18px_34px_-22px_rgba(0,0,0,0.9)] [scrollbar-width:none] sm:h-auto sm:aspect-[12/5] [&::-webkit-scrollbar]:hidden"
      >
        {banners.map((b) => (
          <Slide key={b.id} b={b} />
        ))}
      </div>
      {count > 1 && (
        <div className="mt-2 flex justify-center gap-1.5">
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-label={`Show banner ${i + 1}`}
              onClick={() => goTo(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index ? 'w-[18px] bg-emerald-400' : 'w-1.5 bg-slate-700'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
