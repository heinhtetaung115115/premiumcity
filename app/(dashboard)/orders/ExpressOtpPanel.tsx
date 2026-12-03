'use client';

import { useEffect, useState } from 'react';

type PanelData = {
  email: string | null;
  activationCode: string | null;
  note: string | null;
  code: { code: string; receivedAt: number | null } | null;
  checkedAt: number;
};

// ExpressVPN retires activation codes on 31 Dec 2026 (end of day, Yangon time).
const ACTIVATION_CODE_END = Date.UTC(2026, 11, 31, 17, 30);
// Treat a code older than this as probably used up and ask for a new one.
const CODE_FRESH_MS = 15 * 60 * 1000;

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
  }
  return { copied, copy };
}

function minutesAgo(ts: number, now: number) {
  const m = Math.max(0, Math.round((now - ts) / 60000));
  return m === 0 ? 'just now' : `${m} min ago`;
}

function formatCode(code: string) {
  return /^\d{6}$/.test(code) ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

function Row({ label, hint, value, mono, copyKey, copied, onCopy }: any) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-slate-500">
          {label}
          {hint ? <span className="text-amber-400"> · {hint}</span> : null}
        </p>
        <p className={`mt-0.5 truncate text-sm text-slate-100 ${mono ? 'font-mono text-[13px] tracking-wide' : ''}`}>{value}</p>
      </div>
      <button
        type="button"
        onClick={() => onCopy(copyKey, value)}
        className={`min-h-[34px] shrink-0 rounded-lg px-3 text-xs font-semibold ${
          copied === copyKey ? 'bg-emerald-500 text-emerald-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
        }`}
      >
        {copied === copyKey ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export function ExpressOtpPanel({ orderItemId }: { orderItemId: string }) {
  const [data, setData] = useState<PanelData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const { copied, copy } = useCopy();

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    fetch(`/api/expressvpn/panel?orderItemId=${encodeURIComponent(orderItemId)}`, { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!alive) return;
        if (!r.ok) setLoadError(d.error || 'Could not load the account.');
        else setData(d);
      })
      .catch(() => alive && setLoadError('Could not load the account. Check your internet and refresh.'));
    return () => {
      alive = false;
    };
  }, [orderItemId]);

  async function getCode() {
    setChecking(true);
    setCodeError(null);
    try {
      const r = await fetch(`/api/expressvpn/panel?orderItemId=${encodeURIComponent(orderItemId)}&codes=1`, {
        cache: 'no-store',
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setCodeError(d.error || 'Could not check right now. Try again.');
      else setData(d);
      setChecked(true);
      setNow(Date.now());
    } catch {
      setCodeError('Could not check right now. Try again.');
    } finally {
      setChecking(false);
    }
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">{loadError}</div>
    );
  }
  if (!data) {
    return <div className="h-28 animate-pulse rounded-xl bg-slate-900" aria-label="Loading account" />;
  }

  const showActivation = !!data.activationCode && Date.now() < ACTIVATION_CODE_END;
  const code = data.code;
  const stale = code?.receivedAt ? now - code.receivedAt > CODE_FRESH_MS : false;

  return (
    <div className="space-y-2.5">
      {data.email && (
        <Row label="Email" value={data.email} copyKey="email" copied={copied} onCopy={copy} />
      )}
      {showActivation && (
        <Row
          label="Activation code"
          hint="works until 31 Dec"
          value={data.activationCode}
          mono
          copyKey="act"
          copied={copied}
          onCopy={copy}
        />
      )}
      {data.note && <p className="rounded-xl bg-slate-900 px-3 py-2 text-xs text-slate-300">{data.note}</p>}

      {/* Sign-in code */}
      <div
        className={`space-y-3 rounded-2xl border p-3.5 ${
          checked && !code && !codeError ? 'border-dashed border-slate-600 bg-slate-900' : 'border-emerald-500/40 bg-slate-900'
        }`}
        style={
          code
            ? { backgroundImage: 'radial-gradient(120% 100% at 100% 0%, rgba(16,185,129,.18), rgba(16,185,129,0) 60%)' }
            : undefined
        }
        aria-live="polite"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Sign-in code (OTP)</p>
              {!code && <p className="text-xs text-slate-400">App မှာ code ပို့ခိုင်းပြီးမှ နှိပ်ပါ</p>}
            </div>
          </div>
          {code?.receivedAt && (
            <span className={`flex items-center gap-1.5 text-[11px] ${stale ? 'text-amber-300' : 'text-emerald-300'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${stale ? 'bg-amber-400' : 'animate-pulse bg-emerald-400'}`} />
              Received {minutesAgo(code.receivedAt, now)}
            </span>
          )}
        </div>

        {checking ? (
          <div className="flex items-center gap-3 rounded-xl bg-slate-950 px-3 py-3">
            <svg className="h-5 w-5 animate-spin text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              <path d="M12 3a9 9 0 1 0 9 9" />
            </svg>
            <div>
              <p className="text-sm font-semibold text-white">Code ရှာနေပါတယ်…</p>
              <p className="text-xs text-slate-400">Looking for your ExpressVPN email</p>
            </div>
          </div>
        ) : code ? (
          <>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950 px-4 py-3.5">
              <span className="font-mono text-[34px] font-bold tracking-[0.12em] text-white tabular-nums">{formatCode(code.code)}</span>
              <button
                type="button"
                onClick={() => copy('otp', code.code)}
                className={`min-h-[40px] rounded-xl px-3.5 text-[13px] font-bold ${
                  copied === 'otp' ? 'bg-white text-slate-900' : 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400'
                }`}
              >
                {copied === 'otp' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {stale ? (
                <>
                  ဒီ code က ကြာသွားပါပြီ။ App မှာ code အသစ်တောင်းပြီး <b className="text-white">Check again</b> နှိပ်ပါ။
                </>
              ) : (
                <>
                  ExpressVPN app ထဲ ဒီ code ကို ထည့်ပါ။ အလုပ်မလုပ်ရင် App မှာ code အသစ်တောင်းပြီး{' '}
                  <b className="text-white">Check again</b> နှိပ်ပါ။
                </>
              )}
            </p>
          </>
        ) : checked && !codeError ? (
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-200">Code မရောက်သေးပါ</p>
            <p className="text-xs leading-relaxed text-slate-300">
              App မှာ Email ထည့်ပြီး <b className="text-white">Send code</b> နှိပ်ထားလား စစ်ပါ။ စက္ကန့် 30 လောက် စောင့်ပြီး ပြန်နှိပ်ပါ။
              <span className="text-slate-500"> No code yet: ask the app to send one, wait ~30 seconds, then check again.</span>
            </p>
          </div>
        ) : null}

        {codeError && <p className="text-xs text-rose-300">{codeError}</p>}

        {!checking && (
          <button
            type="button"
            onClick={getCode}
            className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold ${
              code
                ? 'border border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400'
            }`}
          >
            {code || checked ? (
              <>
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
                Check again
              </>
            ) : (
              'Get sign-in code'
            )}
          </button>
        )}
      </div>

      {/* Guide */}
      <details open className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-100">ExpressVPN Login ဝင်နည်း</span>
          <span className="text-[11px] text-slate-400">How to sign in</span>
        </summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[12px] leading-relaxed text-slate-300">
          <li>
            App ဖွင့် → <b className="text-white">Sign In</b> → <b className="text-white">&quot;Sign in with email OTP&quot;</b> ကို ရွေးပါ။
          </li>
          <li>
            အပေါ်က <b className="text-white">Email</b> ကို Copy ကူးထည့်ပြီး code ပို့ခိုင်းပါ။
          </li>
          <li>
            ဒီ page ပြန်လာပြီး <b className="text-white">Get sign-in code</b> နှိပ် → Code ကို App ထဲ ထည့်ပါ။
          </li>
        </ol>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Open the app → Sign In → &quot;Sign in with email OTP&quot;, enter the email above, then tap Get sign-in code here.
        </p>
        {showActivation && (
          <p className="mt-3 rounded-xl bg-slate-500/10 px-3 py-2 text-[11px] leading-relaxed text-slate-400">
            Activation code ရွေးစရာ (&quot;Legacy activation code&quot;) ရှိသေးရင် အဲဒါနဲ့လည်း ဝင်လို့ရပါတယ် (31 Dec အထိ)။
          </p>
        )}
        <p className="mt-2 rounded-xl bg-sky-500/10 px-3 py-2 text-[11px] leading-relaxed text-sky-200">
          &quot;No internet connection&quot; ပြရင် အခမဲ့ VPN တစ်ခုခု (ဥပမာ Proton VPN, 1.1.1.1) အရင်ဖွင့်ပြီးမှ Sign in ဝင်ပါ။ ဝင်ပြီးရင်
          အဲဒီ VPN ကို ပိတ်ပါ။
        </p>
      </details>
    </div>
  );
}
