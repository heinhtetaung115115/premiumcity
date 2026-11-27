'use client';

import { useState } from 'react';

/** Shown under ExpressVPN deliveries: how to sign in without an OTP code. */
export function ExpressVpnGuide({ hasCode, standalone = false }: { hasCode: boolean; standalone?: boolean }) {
  // On the shared page (Viber / Telegram customers) the details come by chat, not on this page.
  const where = standalone ? 'ပို့ပေးထားတဲ့' : 'အပေါ်က';
  const [zoom, setZoom] = useState<string | null>(null);

  const ways = [
    {
      title: hasCode ? 'Activation code နဲ့ ဝင်နည်း (အကောင်းဆုံး)' : 'Activation code နဲ့ ဝင်နည်း',
      img: '/guides/expressvpn-activation-code.jpg',
      alt: 'ExpressVPN start screen with "Sign in with activation code" highlighted',
      steps: [
        'App Store / Play Store မှာ ExpressVPN ကို နောက်ဆုံး version ထိ Update လုပ်ပါ။',
        'App ဖွင့်ပြီး "Sign in with activation code" ကို နှိပ်ပါ။ ("Legacy activation code" လို့ ပြတဲ့ ဖုန်းဆိုရင် အဲဒါကို ရွေးပြီး Continue နှိပ်ပါ။)',
        hasCode
          ? `${where} Activation code ကို Copy ကူးပြီး ထည့်ပါ။ OTP code မလိုပါ။`
          : 'Activation code လိုရင် Order ID ကို Copy ကူးပြီး Admin ကို ဆက်သွယ်ပါ။',
      ],
      en: 'Update the app, tap "Sign in with activation code" (or choose "Legacy activation code" and Continue) and paste the code. No OTP needed.',
    },
    {
      title: '"Sign in with activation code" မပါတဲ့ ဖုန်း',
      img: '/guides/expressvpn-logo-login.jpg',
      alt: 'ExpressVPN "Welcome Back" screen with the logo at the top-left highlighted',
      steps: [
        '"Welcome Back!" စာမျက်နှာ ရောက်ရင် ဘယ်ဘက်ထိပ်က ExpressVPN logo လေးကို နှိပ်ပါ။',
        `ပေါ်လာတဲ့နေရာမှာ ${where} Email နဲ့ Password ကို ထည့်ပြီး ဝင်ပါ။`,
      ],
      en: `On the "Welcome Back!" screen, tap the ExpressVPN logo at the top-left, then sign in with the email and password ${standalone ? 'we sent you' : 'above'}.`,
    },
  ];

  return (
    <details open className="mt-3 rounded-2xl border border-white/10 bg-slate-900/60 p-4 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-100">ExpressVPN Login ဝင်နည်း</span>
        <span className="text-[11px] text-slate-400">How to sign in</span>
      </summary>

      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {ways.map((w, i) => (
          <div key={w.img} className="flex gap-3">
            <button
              type="button"
              onClick={() => setZoom(w.img)}
              className="group relative shrink-0 overflow-hidden rounded-xl border border-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400"
              aria-label="Enlarge picture"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.img} alt={w.alt} className="h-40 w-[74px] object-cover transition group-hover:scale-105" loading="lazy" />
              <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                </svg>
              </span>
              <span className="absolute inset-x-0 bottom-0 bg-black/75 py-1 text-center text-[10px] font-semibold leading-tight text-white">
                နှိပ်ပြီး ကြည့်ပါ
                <br />
                <span className="font-normal text-slate-300">Tap to view</span>
              </span>
            </button>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-emerald-300">
                {i + 1}. {w.title}
              </p>
              <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed text-slate-300">
                {w.steps.map((s) => (
                  <li key={s}>• {s}</li>
                ))}
              </ul>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{w.en}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 rounded-xl bg-sky-500/10 px-3 py-2 text-[11px] leading-relaxed text-sky-200">
        Sign in လုပ်တဲ့အခါ &quot;No internet connection&quot; ပြရင် — အခမဲ့ VPN တစ်ခုခု (ဥပမာ Proton VPN, 1.1.1.1) ကို အရင်ဖွင့်ပြီးမှ
        ExpressVPN ကို ပြန် Sign in ဝင်ပါ။ ဝင်ပြီးရင် အဲဒီ VPN ကို ပိတ်ပြီး ExpressVPN ကို သုံးပါ။ If you see &quot;No internet
        connection&quot;, turn on any free VPN first, sign in to ExpressVPN, then turn the free VPN off.
      </p>

      <p className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
        {standalone
          ? 'OTP code တောင်းနေရင် ဘာမှ မနှိပ်ပါနဲ့ — ဝယ်ယူခဲ့တဲ့ Viber / Telegram ကနေ Admin ကို ဆက်သွယ်ပါ။ If it asks for an OTP code, message us where you bought it.'
          : 'OTP code တောင်းနေရင် ဘာမှ မနှိပ်ပါနဲ့ — Order ID ကို Copy ကူးပြီး Admin ကို ဆက်သွယ်ပါ။ If it asks for an OTP code, contact us with your Order ID.'}
      </p>

      {zoom && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoom(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/85 p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-[82vh] w-auto max-w-full rounded-2xl" />
          <span className="rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold text-white">✕ ပိတ်ရန် နှိပ်ပါ · Tap to close</span>
        </div>
      )}
    </details>
  );
}
