'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Outline VPN photo + two "also works in" slides (Hiddify, V2Box), sliding
 * every 4 seconds. The extra slides are drawn here, not images, so they stay
 * sharp at any size and copy no app's logo.
 */
const APPS = [
  {
    name: 'Hiddify',
    bg: 'radial-gradient(90% 85% at 85% 5%, #14b8a6 0%, #0f766e 30%, #022c22 70%, #020617 100%)',
    soft: '#ccfbf1',
    accent: 'rgba(20,184,166,.5)',
    ring: '#5eead4',
    rowHi: 0,
  },
  {
    name: 'V2Box',
    bg: 'radial-gradient(90% 85% at 85% 5%, #3b82f6 0%, #1d4ed8 30%, #172554 70%, #020617 100%)',
    soft: '#dbeafe',
    accent: 'rgba(59,130,246,.55)',
    ring: '#93c5fd',
    rowHi: 1,
  },
];

function AppSlide({ app, wide }: { app: (typeof APPS)[number]; wide: boolean }) {
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: app.bg }}>
      <span
        className="absolute left-3 top-3 rounded-md px-2 py-[3px] text-[9px] font-bold tracking-wide sm:text-[10px]"
        style={{ background: 'rgba(255,255,255,.14)', color: app.soft }}
      >
        ALSO WORKS IN
      </span>
      {/* simple phone drawing */}
      <div
        aria-hidden="true"
        className={`absolute flex flex-col gap-[6%] rounded-[18%/10%] border-[3px] border-white/20 bg-slate-950/55 ${
          wide ? 'right-[7%] top-[12%] h-[76%] w-[25%] p-[2.5%]' : '-right-[4%] top-[20%] h-[56%] w-[34%] p-[3%]'
        }`}
      >
        <span className="h-[4%] w-1/2 rounded bg-white/25" />
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-[13%] rounded-md"
            style={{ background: i === app.rowHi ? app.accent : 'rgba(255,255,255,.12)' }}
          />
        ))}
        <span className="mx-auto mt-[6%] aspect-square w-[42%] rounded-full border-[3px]" style={{ borderColor: app.ring }} />
      </div>
      <div className={`absolute bottom-[9%] left-3 ${wide ? 'right-[38%] sm:left-5' : 'right-[36%]'}`}>
        <p className={`font-extrabold leading-none text-white ${wide ? 'text-4xl sm:text-5xl' : 'text-xl sm:text-2xl'}`}>
          {app.name}
        </p>
        <p className={`mt-1.5 leading-snug ${wide ? 'text-xs sm:text-sm' : 'text-[9px] sm:text-[10px]'}`} style={{ color: app.soft }}>
          Key တစ်ခုတည်းနဲ့ {app.name} မှာလည်း သုံးလို့ရပါတယ်
        </p>
      </div>
    </div>
  );
}

/** Fired on every slide change so the card's name can follow the picture. */
const SLIDE_EVENT = 'pc-vpn-slide';

export function VpnSlides({
  imageUrl,
  alt,
  wide = false,
  dim = false,
  className = '',
  channel = 'default',
  intervalMs = 4000,
}: {
  imageUrl?: string | null;
  alt: string;
  wide?: boolean;
  dim?: boolean;
  className?: string;
  channel?: string;
  intervalMs?: number;
}) {
  const [i, setI] = useState(0);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(SLIDE_EVENT, { detail: { channel, index: i } }));
  }, [i, channel]);
  const paused = useRef(false);
  const count = 1 + APPS.length;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (!paused.current && document.visibilityState === 'visible') setI((x) => (x + 1) % count);
    }, intervalMs);
    return () => clearInterval(t);
  }, [count, intervalMs]);

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${dim ? 'opacity-60 grayscale' : ''} ${className}`}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      aria-roledescription="carousel"
    >
      <div
        className="flex h-full w-full transition-transform duration-500 ease-in-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${i * 100}%)` }}
      >
        <div className="h-full w-full flex-none" aria-hidden={i !== 0}>
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={alt} className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-slate-900 to-emerald-950" />
          )}
        </div>
        {APPS.map((app, k) => (
          <div key={app.name} className="h-full w-full flex-none" aria-hidden={i !== k + 1}>
            <AppSlide app={app} wide={wide} />
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1">
        {Array.from({ length: count }).map((_, k) => (
          <span
            key={k}
            className={`h-1.5 rounded-full transition-all duration-300 ${k === i ? 'w-4 bg-emerald-400' : 'w-1.5 bg-white/45'}`}
          />
        ))}
      </div>
    </div>
  );
}

/** Name that follows the slide: "Outline VPN" → "Hiddify VPN" → "V2Box VPN". */
export function VpnSlideName({ name, channel = 'default' }: { name: string; channel?: string }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d?.channel === channel) setIndex(Number(d.index) || 0);
    };
    window.addEventListener(SLIDE_EVENT, on);
    return () => window.removeEventListener(SLIDE_EVENT, on);
  }, [channel]);
  const label = index === 0 ? name : `${APPS[index - 1]?.name ?? ''} VPN`;
  return (
    <span key={label} className="inline-block animate-[pcNameIn_.35s_ease-out] motion-reduce:animate-none">
      {label}
    </span>
  );
}

/** Product page: the apps a key works in (list edited in /admin/vpn). */
export function WorksInApps({ apps }: { apps: { id: string; name: string; platforms: string | null; logo_url: string | null }[] }) {
  if (!apps.length) return null;
  return (
    <section className="space-y-3.5 rounded-2xl border border-slate-800 bg-slate-950 px-5 py-5">
      <div>
        <h2 className="text-[15px] font-semibold text-slate-50">Works in these apps</h2>
        <p className="mt-0.5 text-xs text-slate-400">Key တစ်ခုတည်းနဲ့ ဒီ App တွေအားလုံးမှာ သုံးလို့ရပါတယ်</p>
      </div>
      <ul className="grid grid-cols-2 gap-2">
        {apps.map((a) => (
          <li key={a.id} className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900 p-2.5">
            <AppIcon name={a.name} logoUrl={a.logo_url} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-slate-100">{a.name}</span>
              {a.platforms && <span className="block truncate text-[10.5px] text-slate-500">{a.platforms}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-relaxed text-slate-500">
        ဝယ်ပြီးရင် Key page မှာ Outline key နဲ့ Hiddify / V2Box link ကို Copy ကူးနိုင်ပါတယ်။
      </p>
    </section>
  );
}

function AppIcon({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const [broken, setBroken] = useState(false);
  if (logoUrl && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="h-[34px] w-[34px] flex-none rounded-[10px] object-cover"
      />
    );
  }
  return (
    <span aria-hidden="true" className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] bg-slate-500/15 text-sm font-extrabold text-slate-200">
      {name.trim().charAt(0) || '?'}
    </span>
  );
}
