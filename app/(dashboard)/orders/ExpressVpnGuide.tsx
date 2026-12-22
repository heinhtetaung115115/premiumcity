'use client';

import { useState } from 'react';

type Platform = 'mobile' | 'pc';

/** "ExpressVPN · 1 Month PC" → pc, everything else → mobile. */
export function expressPlatform(name: string | null | undefined): Platform {
  return /\b(pc|windows|mac|macos|computer|desktop|laptop)\b/i.test(String(name ?? '')) ? 'pc' : 'mobile';
}

function ZoomThumb({ src, alt, onZoom }: { src: string; alt: string; onZoom: (s: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onZoom(src)}
      className="group relative shrink-0 overflow-hidden rounded-xl border border-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400"
      aria-label="Enlarge picture"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-40 w-[74px] object-cover transition group-hover:scale-105" loading="lazy" />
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
  );
}

/**
 * ExpressVPN sign-in guide.
 * Mobile: Sign In → "Sign in with email OTP, Passkey or Login Token" → "Sign In with Password".
 * PC: sign in with the activation code (PC key) as usual.
 * The shared /guide page (standalone, no platform) shows both.
 */
export function ExpressVpnGuide({
  standalone = false,
  platform,
}: {
  hasCode?: boolean;
  standalone?: boolean;
  platform?: Platform;
}) {
  // On the shared page (Viber / Telegram customers) the details come by chat, not on this page.
  const where = standalone ? 'ပို့ပေးထားတဲ့' : 'အပေါ်က';
  const [zoom, setZoom] = useState<string | null>(null);
  const showMobile = !platform || platform === 'mobile';
  const showPc = !platform || platform === 'pc';

  const mobileSteps = [
    {
      img: '/guides/expressvpn-mobile-1-method.jpg',
      alt: 'ExpressVPN "Choose a sign-in method" with the first option, Sign in with email OTP, Passkey or Login Token',
      title: 'Sign-in method ရွေးပါ',
      steps: [
        'App Store / Play Store မှာ ExpressVPN ကို နောက်ဆုံး version ထိ Update လုပ်ပါ။',
        'App ဖွင့် → Sign In → ပထမဆုံးက "Sign in with email OTP, Passkey or Login Token" ကို ရွေးပြီး Continue နှိပ်ပါ။',
      ],
    },
    {
      img: '/guides/expressvpn-mobile-2-password.jpg',
      alt: 'ExpressVPN sign-in page with "Sign In with Password" as the last button',
      title: 'Password နဲ့ ဝင်ပါ',
      steps: [
        'Sign in စာမျက်နှာမှာ အောက်ဆုံးက "Sign In with Password" ကို နှိပ်ပါ။',
        `${where} Email နဲ့ Password ကို ထည့်ပြီး ဝင်ပါ။ OTP code နဲ့ Activation code မလိုပါ။`,
      ],
    },
  ];

  return (
    <details open className="mt-3 rounded-2xl border border-white/10 bg-slate-900/60 p-4 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-100">ExpressVPN Login ဝင်နည်း</span>
        <span className="text-[11px] text-slate-400">How to sign in</span>
      </summary>

      {showMobile && (
        <div className="mt-3 space-y-3">
          {!platform && <p className="text-[12px] font-semibold text-emerald-300">Phone / Tablet</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {mobileSteps.map((w, i) => (
              <div key={w.img} className="flex gap-3">
                <ZoomThumb src={w.img} alt={w.alt} onZoom={setZoom} />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-emerald-300">
                    {i + 1}. {w.title}
                  </p>
                  <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed text-slate-300">
                    {w.steps.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Sign In → &quot;Sign in with email OTP, Passkey or Login Token&quot; → &quot;Sign In with Password&quot;, then enter the
            email and password {standalone ? 'we sent you' : 'above'}. No OTP or activation code needed.
          </p>
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
            &quot;Sign In with Password&quot; မတွေ့ရင် ExpressVPN app ကို နောက်ဆုံး version ထိ Update လုပ်ပြီး ပြန်ကြည့်ပါ။ Don&apos;t see it?
            Update the app to the latest version.
          </p>
        </div>
      )}

      {showPc && (
        <div className={`${showMobile ? 'mt-4 border-t border-white/10 pt-4' : 'mt-3'} space-y-2`}>
          {!platform && <p className="text-[12px] font-semibold text-emerald-300">PC / Laptop</p>}
          <ul className="space-y-1 text-[12px] leading-relaxed text-slate-300">
            <li>• PC မှာ ExpressVPN ကို ဖွင့်ပါ။</li>
            <li>
              • <b className="text-white">&quot;Sign in with activation code&quot;</b> ကို ရွေးပြီး {where} PC Key (Activation code) ကို Copy ကူးထည့်ပါ။
            </li>
          </ul>
          <p className="text-[11px] leading-relaxed text-slate-500">
            On PC, choose &quot;Sign in with activation code&quot; and paste the PC key {standalone ? 'we sent you' : 'above'}.
          </p>
        </div>
      )}

      <p className="mt-3 rounded-xl bg-sky-500/10 px-3 py-2 text-[11px] leading-relaxed text-sky-200">
        Sign in လုပ်တဲ့အခါ &quot;No internet connection&quot; ပြရင် — အခမဲ့ VPN တစ်ခုခု (ဥပမာ Proton VPN, 1.1.1.1) ကို အရင်ဖွင့်ပြီးမှ
        ExpressVPN ကို ပြန် Sign in ဝင်ပါ။ ဝင်ပြီးရင် အဲဒီ VPN ကို ပိတ်ပြီး ExpressVPN ကို သုံးပါ။
      </p>

      <p className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
        {standalone
          ? 'ဝင်မရသေးရင် ဝယ်ယူခဲ့တဲ့ Viber / Telegram ကနေ Admin ကို ဆက်သွယ်ပါ။ Still stuck? Message us where you bought it.'
          : 'ဝင်မရသေးရင် Order ID ကို Copy ကူးပြီး Admin ကို ဆက်သွယ်ပါ။ Still stuck? Contact us with your Order ID.'}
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
