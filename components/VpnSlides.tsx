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

export function VpnSlides({
  imageUrl,
  alt,
  wide = false,
  dim = false,
  className = '',
}: {
  imageUrl?: string | null;
  alt: string;
  wide?: boolean;
  dim?: boolean;
  className?: string;
}) {
  const [i, setI] = useState(0);
  const paused = useRef(false);
  const count = 1 + APPS.length;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (!paused.current && document.visibilityState === 'visible') setI((x) => (x + 1) % count);
    }, 4000);
    return () => clearInterval(t);
  }, [count]);

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${dim ? 'opacity-60 grayscale' : ''} ${className}`}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      aria-roledescription="carousel"
    >
      <div
        className="flex h-full w-full transition-transform duration-700 ease-in-out motion-reduce:transition-none"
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

const STEPS: Record<string, { title: string; steps: string[]; en: string }> = {
  Outline: {
    title: 'Outline',
    steps: [
      'ဝယ်ပြီးရင် Key page မှာ Outline key ကို Copy ကူးပါ။',
      'Outline app ဖွင့် → + ကိုနှိပ်ပြီး Key ကို ထည့်ပါ။',
      'Connect ကို နှိပ်ပါ။ Server ပြောင်းရင်လည်း Key အသစ် ပြန်ထည့်စရာ မလိုပါ။',
    ],
    en: 'Copy the Outline key, add it in the Outline app with +, then Connect.',
  },
  Hiddify: {
    title: 'Hiddify',
    steps: [
      'ဝယ်ပြီးရင် Key page မှာ "Hiddify / V2Box link" ကို Copy ကူးပါ။',
      'Hiddify ဖွင့် → + → "Add from clipboard" ကို နှိပ်ပါ။ (သို့) Key page က "Open in Hiddify" ကို တိုက်ရိုက်နှိပ်ပါ။',
      'Connect ကို နှိပ်ပါ။ Server ပြောင်းရင်လည်း အလိုအလျောက် Update ဖြစ်ပါတယ်။',
    ],
    en: 'Copy the Hiddify / V2Box link, add it in Hiddify from the clipboard (or tap Open in Hiddify), then Connect.',
  },
  V2Box: {
    title: 'V2Box',
    steps: [
      'ဝယ်ပြီးရင် Key page မှာ "Hiddify / V2Box link" ကို Copy ကူးပါ။',
      'V2Box ဖွင့် → Subscription (သို့) Config ထဲက + ကိုနှိပ်ပြီး Link ကို ထည့်ပါ။',
      'Server ကိုရွေးပြီး Connect ကို နှိပ်ပါ။',
    ],
    en: 'Copy the Hiddify / V2Box link, add it in V2Box with +, pick the server and Connect.',
  },
  Others: {
    title: 'Others',
    steps: [
      'v2rayNG, Streisand, Shadowrocket စတဲ့ App တွေမှာလည်း သုံးလို့ရပါတယ်။',
      '"Hiddify / V2Box link" ကို Copy ကူးပြီး App ထဲမှာ Subscription အနေနဲ့ ထည့်ပါ။',
      'Server ကိုရွေးပြီး Connect ကို နှိပ်ပါ။',
    ],
    en: 'Other Shadowsocks apps: add the Hiddify / V2Box link as a subscription.',
  },
};

export function WorksInApps() {
  const tabs = Object.keys(STEPS);
  const [tab, setTab] = useState('Hiddify');
  const s = STEPS[tab];
  return (
    <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950 px-5 py-5">
      <div>
        <h2 className="text-[15px] font-semibold text-slate-50">Works in these apps</h2>
        <p className="mt-0.5 text-xs text-slate-400">ဝယ်ပြီးရင် ကြိုက်တဲ့ App မှာ သုံးလို့ရပါတယ်</p>
      </div>
      <div role="tablist" aria-label="Apps" className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
              tab === t ? 'bg-teal-500 text-teal-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <ol className="space-y-2.5" role="tabpanel">
        {s.steps.map((step, k) => (
          <li key={k} className="flex items-start gap-2.5">
            <span className="flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full bg-teal-500/20 text-[11px] font-bold text-teal-300">
              {k + 1}
            </span>
            <span className="text-[12.5px] leading-relaxed text-slate-300">{step}</span>
          </li>
        ))}
      </ol>
      <p className="text-[11px] leading-relaxed text-slate-500">{s.en}</p>
      <p className="rounded-xl bg-slate-500/10 px-3 py-2 text-[11px] leading-relaxed text-slate-400">
        Data နဲ့ သက်တမ်းက App ဘယ်ဟာသုံးသုံး အတူတူပါပဲ။ Same data and days in every app.
      </p>
    </section>
  );
}
