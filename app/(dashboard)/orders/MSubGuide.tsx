'use client';

import { useState } from 'react';

// Links to M-Sub's own official tutorials (tutorial.msubmovie.com), grouped by device.
const BASE = 'https://tutorial.msubmovie.com';
const DOWNLOAD = 'https://app.msubmovie.com';
const PLAY_PHONE = 'https://play.google.com/store/search?q=My%20M-Sub&c=apps';
const PLAY_TV = 'https://play.google.com/store/search?q=My%20M-Sub%20for%20TV&c=apps';

type Guide = { title: string; sub?: string; href: string };
type Device = { id: string; label: string; icon: string; guides: Guide[] };

const DEVICES: Device[] = [
  {
    id: 'android',
    label: 'Android / Tablet',
    icon: 'M7 2.5h10a2 2 0 012 2v15a2 2 0 01-2 2H7a2 2 0 01-2-2v-15a2 2 0 012-2zM11 18.5h2',
    guides: [
      { title: 'App Download (Direct link)', sub: 'app.msubmovie.com', href: DOWNLOAD },
      { title: 'Play Store မှာ "My M-Sub" ရှာပါ', href: PLAY_PHONE },
      { title: 'ဇာတ်ကား/စီးရီး Download လုပ်နည်း', sub: 'Gold / Platinum member', href: `${BASE}/?p=473` },
      { title: 'Full screen နဲ့ ကြည့်နည်း', href: `${BASE}/?p=579` },
      { title: 'Device တစ်ခုကနေ Log out ထွက်နည်း', sub: 'Device အရေအတွက် ပြည့်သွားရင်', href: `${BASE}/?p=561` },
    ],
  },
  {
    id: 'ios',
    label: 'iPhone / iPad',
    icon: 'M7 2.5h10a2 2 0 012 2v15a2 2 0 01-2 2H7a2 2 0 01-2-2v-15a2 2 0 012-2zM10.5 5h3',
    guides: [
      { title: 'iPhone / iPad မှာ App ထည့်နည်း', sub: 'Home Screen ထဲ ထည့်ပြီး သုံးနည်း', href: `${BASE}/?p=837` },
      { title: 'iOS နဲ့ Mac မှာ သုံးနည်း', href: `${BASE}/?p=828` },
      { title: 'Full screen နဲ့ ကြည့်နည်း', href: `${BASE}/?p=579` },
      { title: 'Device တစ်ခုကနေ Log out ထွက်နည်း', href: `${BASE}/?p=561` },
    ],
  },
  {
    id: 'tv',
    label: 'TV / Box',
    icon: 'M4.5 5h15a2 2 0 012 2v8.5a2 2 0 01-2 2h-15a2 2 0 01-2-2V7a2 2 0 012-2zM8 21h8M9 2.5l3 2.5 3-2.5',
    guides: [
      { title: 'Play Store မှာ "My M-Sub for TV" ရှာပါ', sub: 'Android TV / Google TV', href: PLAY_TV },
      { title: 'App Download (Direct link)', sub: 'Play Store မရှိတဲ့ TV / Box အတွက်', href: DOWNLOAD },
      { title: 'Android TV / Google TV App ထည့်နည်း', href: `${BASE}/?p=61` },
      { title: 'Android TV Box မှာ App ထည့်နည်း', href: `${BASE}/?p=740` },
      { title: 'Android TV OS မဟုတ်တဲ့ Box/TV (နည်း ၁)', href: `${BASE}/?p=233` },
      { title: 'Android TV OS မဟုတ်တဲ့ Box/TV (နည်း ၂)', href: `${BASE}/?p=251` },
      { title: 'LG Smart TV (WebOS) မှာ ကြည့်နည်း', href: `${BASE}/?p=848` },
    ],
  },
  {
    id: 'pc',
    label: 'Computer',
    icon: 'M4.5 4h15a1.8 1.8 0 011.8 1.8v8.4a1.8 1.8 0 01-1.8 1.8h-15a1.8 1.8 0 01-1.8-1.8V5.8A1.8 1.8 0 014.5 4zM8 20h8M12 16v4',
    guides: [
      { title: 'Mac မှာ App ထည့်နည်း', sub: 'MacBook · iMac · Mac Mini', href: `${BASE}/?p=864` },
      { title: 'iOS နဲ့ Mac မှာ သုံးနည်း', href: `${BASE}/?p=828` },
      { title: 'Browser နဲ့ ကြည့်မယ်', sub: 'Windows / Mac · msubios.com', href: 'https://msubios.com' },
    ],
  },
];

/** "App download & tutorial" card for M-Sub Movie orders (and the public /guide/msub page). */
export function MSubGuide({ standalone = false }: { standalone?: boolean }) {
  const [device, setDevice] = useState(DEVICES[0].id);
  const [open, setOpen] = useState(standalone);
  const current = DEVICES.find((d) => d.id === device) ?? DEVICES[0];

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-rose-500/25 bg-[linear-gradient(160deg,rgba(225,29,72,0.10),rgba(15,23,42,0.6))]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
      >
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-50">App download &amp; သုံးနည်း</span>
          <span className="block text-[11.5px] text-slate-400">ဖုန်း၊ iPhone၊ TV၊ Computer အတွက် တရားဝင် Tutorial</span>
        </span>
        <svg
          viewBox="0 0 20 20"
          className={`h-4 w-4 flex-shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        >
          <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="space-y-3 px-3.5 pb-3.5">
          <p className="rounded-xl bg-slate-950/50 px-3 py-2 text-[12px] leading-relaxed text-slate-300">
            ကျွန်တော်တို့ ပို့ပေးတဲ့ Email နဲ့ Password ကို App ထဲမှာ Login ဝင်ပြီး ကြည့်လို့ရပါပြီ။ App ထည့်နည်းကို
            အောက်က သုံးမယ့် Device ကိုရွေးပြီး ကြည့်ပါ။
          </p>

          <a
            href={DOWNLOAD}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(244,63,94,0.9)] transition hover:bg-rose-400"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
            My M-Sub App Download
          </a>

          <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Device">
            {DEVICES.map((d) => (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={d.id === device}
                onClick={() => setDevice(d.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center text-[11px] font-medium leading-tight transition ${
                  d.id === device
                    ? 'border-rose-400/60 bg-rose-500/15 text-rose-100'
                    : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:text-slate-200'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={d.icon} />
                </svg>
                {d.label}
              </button>
            ))}
          </div>

          <ul className="space-y-1.5">
            {current.guides.map((g) => (
              <li key={g.href + g.title}>
                <a
                  href={g.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2.5 transition hover:border-rose-400/50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-slate-100">{g.title}</span>
                    {g.sub && <span className="block text-[11px] text-slate-500">{g.sub}</span>}
                  </span>
                  <span className="flex-shrink-0 rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white">ကြည့်မယ်</span>
                </a>
              </li>
            ))}
          </ul>

          <a
            href={BASE}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center text-[12px] font-medium text-rose-300 hover:text-rose-200"
          >
            Tutorial အားလုံး ကြည့်မယ် →
          </a>
        </div>
      )}
    </div>
  );
}
