'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PromoBanner } from '@/lib/banners';

const GRADIENTS: Record<string, string> = {
  rose: 'linear-gradient(120deg,#be123c,#7f1d1d)',
  blue: 'linear-gradient(120deg,#0369a1,#1e1b4b)',
  purple: 'linear-gradient(120deg,#6d28d9,#312e81)',
  green: 'linear-gradient(120deg,#059669,#064e3b)',
  amber: 'linear-gradient(120deg,#d97706,#7c2d12)',
};

function BannerArt({ icon }: { icon: string }) {
  if (icon === 'none') return null;
  const art: Record<string, ReactNode> = {
    gift: (
      <>
        <rect x="18" y="42" width="64" height="44" rx="6" fill="#fff" opacity=".95" />
        <rect x="12" y="30" width="76" height="16" rx="5" fill="#fde68a" />
        <rect x="45" y="30" width="10" height="56" fill="#f43f5e" />
        <path d="M50 30c-8-14-26-14-22-2 2 5 14 4 22 2zm0 0c8-14 26-14 22-2-2 5-14 4-22 2z" fill="#f43f5e" />
      </>
    ),
    rocket: (
      <>
        <path d="M50 10c16 10 22 30 16 52H34C28 40 34 20 50 10z" fill="#e0f2fe" />
        <circle cx="50" cy="38" r="8" fill="#0ea5e9" />
        <path d="M34 62l-10 14 14-4zM66 62l10 14-14-4z" fill="#38bdf8" />
        <path d="M42 66h16l-8 22z" fill="#fbbf24" />
      </>
    ),
    shield: (
      <>
        <path d="M50 12l30 12v22c0 20-13 34-30 42-17-8-30-22-30-42V24z" fill="#ede9fe" />
        <path d="M38 50l9 9 17-18" fill="none" stroke="#7c3aed" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    star: (
      <path
        d="M50 12l11 23 25 3-18 17 5 25-23-12-23 12 5-25-18-17 25-3z"
        fill="#fef3c7"
        stroke="#f59e0b"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    ),
  };
  return (
    <svg viewBox="0 0 100 100" className="pb-bob h-[88px] w-[88px] flex-shrink-0 drop-shadow-[0_10px_12px_rgba(0,0,0,0.35)]" aria-hidden>
      {art[icon] ?? art.gift}
    </svg>
  );
}

function Slide({ b }: { b: PromoBanner }) {
  const inner =
    b.kind === 'image' && b.imageUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={b.imageUrl} alt={b.title || 'Promotion'} className="h-full w-full object-cover" draggable={false} />
    ) : (
      <div
        className="relative flex h-full w-full items-center overflow-hidden py-4 pl-[18px] pr-2.5"
        style={{ background: GRADIENTS[b.color] ?? GRADIENTS.rose }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_100%_0%,rgba(255,255,255,0.18),transparent_60%)]" />
        <div className="relative z-[1] flex min-w-0 flex-1 flex-col items-start gap-[3px]">
          {b.tag && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10.5px] font-semibold text-white">{b.tag}</span>
          )}
          <p className="mt-1 line-clamp-2 text-[19px] font-bold leading-tight text-white">{b.title}</p>
          {b.subtitle && <p className="line-clamp-2 text-xs leading-snug text-white/80">{b.subtitle}</p>}
          {b.buttonLabel && b.link && (
            <span className="mt-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-900">{b.buttonLabel}</span>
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

/** Home page promo slider: auto-moves every 4s, swipeable, dots underneath. */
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
    }, 4000);
    return () => clearInterval(t);
  }, [index, count, goTo]);

  if (count === 0) return null;

  return (
    <div className="mb-6">
      <div
        ref={ref}
        onPointerDown={() => (paused.current = true)}
        onPointerUp={() => setTimeout(() => (paused.current = false), 2500)}
        onMouseEnter={() => (paused.current = true)}
        onMouseLeave={() => (paused.current = false)}
        className="flex h-40 snap-x snap-mandatory overflow-x-auto rounded-[22px] shadow-[0_18px_34px_-22px_rgba(0,0,0,0.9)] [scrollbar-width:none] sm:h-48 [&::-webkit-scrollbar]:hidden"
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
