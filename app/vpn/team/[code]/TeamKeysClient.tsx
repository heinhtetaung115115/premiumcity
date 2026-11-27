'use client';

import { useMemo, useState } from 'react';
import type { GroupKeyView } from '@/lib/vpnGroups';

const GB = 1_000_000_000;

function fmtGb(bytes: number) {
  const gb = bytes / GB;
  return gb >= 10 ? `${Math.round(gb)} GB` : `${gb.toFixed(1)} GB`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Yangon' });
}

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(id: string, text: string) {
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
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
  }
  return { copied, copy };
}

export function TeamKeysClient({
  name,
  country,
  expiresAt,
  ended,
  keys,
}: {
  name: string;
  country: string;
  expiresAt: string;
  ended: boolean;
  keys: (GroupKeyView & { dynamicKey: string; hiddifyLink: string })[];
}) {
  const [q, setQ] = useState('');
  const [app, setApp] = useState<'outline' | 'hiddify'>('outline');
  const { copied, copy } = useCopy();
  const days = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86_400_000));

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? keys.filter((k) => k.label.toLowerCase().includes(t)) : keys;
  }, [q, keys]);

  const nearlyFull = keys.filter((k) => k.limitBytes > 0 && k.usedBytes >= k.limitBytes * 0.9).length;
  const valueOf = (k: GroupKeyView) => (app === 'outline' ? k.dynamicKey : k.hiddifyLink);
  const allText = keys.map((k) => `${k.label}\n${valueOf(k)}`).join('\n\n');

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-1 py-6">
      <header className="rounded-[24px] border border-white/10 bg-slate-900 p-5">
        <p className="text-xs text-slate-400">PremiumCity VPN · Team keys</p>
        <h1 className="mt-1 text-2xl font-bold text-white">{name}</h1>
        <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div>
            <p className="text-2xl font-bold tabular-nums text-white">{keys.length}</p>
            <p className="text-xs text-slate-400">keys · {country}</p>
          </div>
          <div>
            <p className={`text-2xl font-bold tabular-nums ${ended ? 'text-rose-300' : days <= 3 ? 'text-amber-300' : 'text-white'}`}>
              {ended ? 'Ended' : days}
            </p>
            <p className="text-xs text-slate-400">{ended ? fmtDate(expiresAt) : `days left · ends ${fmtDate(expiresAt)}`}</p>
          </div>
          <div>
            <p className={`text-2xl font-bold tabular-nums ${nearlyFull ? 'text-amber-300' : 'text-white'}`}>{nearlyFull}</p>
            <p className="text-xs text-slate-400">keys near their data limit</p>
          </div>
        </div>
        {ended && (
          <p className="mt-4 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200">
            သက်တမ်း ကုန်ဆုံးသွားပါပြီ။ သက်တမ်းတိုးရန် PremiumCity သို့ ဆက်သွယ်ပါ။ Keys stay the same after renewing.
          </p>
        )}
      </header>

      {!ended && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex overflow-hidden rounded-xl border border-slate-700 text-sm">
              {(['outline', 'hiddify'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setApp(a)}
                  className={`px-3 py-2 font-semibold ${app === a ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-300'}`}
                >
                  {a === 'outline' ? 'Outline keys' : 'Hiddify / V2Box links'}
                </button>
              ))}
            </div>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search key name"
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => copy('all', allText)}
              className="rounded-xl border border-emerald-500/50 px-3 py-2 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/10"
            >
              {copied === 'all' ? 'Copied all' : `Copy all ${keys.length}`}
            </button>
          </div>
          <p className="text-xs text-slate-400">
            ဝန်ထမ်းတစ်ယောက်ကို Key တစ်ခုစီ ပေးပါ။ Server ပြောင်းလည်း Key အသစ် ပြန်ထည့်စရာ မလိုပါ။ Give each staff member one key — they keep working after renewals and server changes.
          </p>
        </section>
      )}

      <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        {shown.map((k) => {
          const pct = k.limitBytes > 0 ? Math.min(100, (k.usedBytes / k.limitBytes) * 100) : 0;
          const full = k.limitBytes > 0 && pct >= 90;
          return (
            <li key={k.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-slate-100">{k.label}</p>
                  {!k.active && <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">Ended</span>}
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-800 sm:w-40">
                    <div className={`h-full rounded-full ${full ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${k.limitBytes > 0 ? pct : 0}%` }} />
                  </div>
                  <span className={`text-[11px] tabular-nums ${full ? 'text-amber-300' : 'text-slate-400'}`}>
                    {fmtGb(k.usedBytes)} / {k.limitBytes > 0 ? fmtGb(k.limitBytes) : '∞'}
                  </span>
                </div>
              </div>
              {!ended && k.active && (
                <button
                  type="button"
                  onClick={() => copy(k.id, valueOf(k))}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                    copied === k.id ? 'bg-slate-200 text-slate-900' : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  }`}
                >
                  {copied === k.id ? 'Copied' : 'Copy'}
                </button>
              )}
              <a href={k.statusUrl} target="_blank" className="shrink-0 text-xs text-slate-400 hover:text-emerald-300">
                Details
              </a>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-400">No keys match.</li>}
      </ul>
    </div>
  );
}
