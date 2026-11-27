'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Result = { ok: boolean; error?: string; message?: string };
type Action = (fd: FormData) => Promise<Result>;

export type GroupRow = {
  id: string;
  name: string;
  contact: string | null;
  country: string | null;
  flag: string;
  size: number;
  keys: number;
  behind: number;
  gbPerKey: number;
  expiresAt: string;
  link: string;
};

const input =
  'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none';

function useAction(action: Action) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  async function run(fd: FormData) {
    setBusy(true);
    setRes(null);
    try {
      const r = await action(fd);
      setRes(r);
      router.refresh();
    } catch {
      setRes({ ok: false, error: 'Request timed out — refresh the page and press again; finished keys are kept.' });
    } finally {
      setBusy(false);
    }
  }
  return { busy, res, run };
}

function Msg({ res }: { res: Result | null }) {
  if (!res) return null;
  const text = res.message || res.error;
  if (!text) return null;
  return <p className={`text-xs ${res.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{text}</p>;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Yangon' });
}

function CopyLink({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* ignore */
        }
      }}
      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
    >
      {done ? 'Copied' : 'Copy partner link'}
    </button>
  );
}

function GroupCard({ g, fill, renew }: { g: GroupRow; fill: Action; renew: Action }) {
  const f = useAction(fill);
  const r = useAction(renew);
  const [sure, setSure] = useState(false);
  const days = Math.ceil((new Date(g.expiresAt).getTime() - Date.now()) / 86_400_000);
  const expired = days <= 0;
  const missing = Math.max(0, g.size - g.keys);
  const working = f.busy || r.busy;

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-100">
            {g.flag} {g.name}
          </p>
          <p className="text-[11px] text-slate-400">
            {g.keys}/{g.size} keys · {g.gbPerKey > 0 ? `${g.gbPerKey} GB` : 'Unlimited'} each per month
            {g.contact ? ` · ${g.contact}` : ''}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            expired ? 'bg-rose-500/15 text-rose-300' : days <= 3 ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {expired ? 'Ended' : `${days}d left`} · {fmtDate(g.expiresAt)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CopyLink value={g.link} />
        <a href={g.link} target="_blank" className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-emerald-400">
          Open page
        </a>

        {missing > 0 && (
          <form action={f.run}>
            <input type="hidden" name="groupId" value={g.id} />
            <button disabled={working} className="rounded-lg border border-amber-500/50 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10">
              {f.busy ? 'Creating keys…' : `Create the rest (${missing})`}
            </button>
          </form>
        )}

        {g.behind > 0 ? (
          <form action={r.run}>
            <input type="hidden" name="groupId" value={g.id} />
            <input type="hidden" name="continueOnly" value="true" />
            <button disabled={working} className="rounded-lg border border-amber-500/50 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10">
              {r.busy ? 'Renewing…' : `Finish renewing (${g.behind} left)`}
            </button>
          </form>
        ) : !sure ? (
          <button
            type="button"
            disabled={working || g.keys === 0}
            onClick={() => setSure(true)}
            className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10"
          >
            Renew all {g.keys} keys
          </button>
        ) : (
          <form action={async (fd) => { await r.run(fd); setSure(false); }} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="groupId" value={g.id} />
            <select name="days" defaultValue="30" className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100">
              <option value="30">+1 month</option>
              <option value="60">+2 months</option>
              <option value="90">+3 months</option>
              <option value="7">+7 days</option>
            </select>
            <button disabled={working} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950">
              {r.busy ? 'Renewing…' : 'Confirm renew'}
            </button>
            {!r.busy && (
              <button type="button" onClick={() => setSure(false)} className="text-xs text-slate-400 hover:text-white">
                Cancel
              </button>
            )}
          </form>
        )}
      </div>
      {working && <p className="text-[11px] text-slate-400">This takes about 1–2 seconds per key. Keep this tab open.</p>}
      {sure && !r.busy && (
        <p className="text-[11px] text-slate-400">
          Every key gets the new end date and fresh data from today. Staff keep the same keys — nothing to re-add.
        </p>
      )}
      <Msg res={f.res} />
      <Msg res={r.res} />
    </div>
  );
}

function CreateGroupForm({ action, countries }: { action: Action; countries: { code: string; name: string; flag: string }[] }) {
  const a = useAction(action);
  const [unit, setUnit] = useState<'months' | 'days'>('months');
  const [size, setSize] = useState('60');
  const [name, setName] = useState('');
  const n = Math.max(0, Math.floor(Number(size) || 0));
  const width = Math.max(2, String(n).length);
  const sample = name.trim() || 'Company';

  return (
    <form action={a.run} className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Company name (key names)</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="e.g. Golden Travel" className={input} required />
        </label>
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Contact (optional, only you see it)</span>
          <input name="contact" placeholder="e.g. Ko Min · Viber 09xxxxxxx" className={input} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Country</span>
          <select name="country" className={input} required defaultValue="">
            <option value="" disabled>
              Choose…
            </option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Number of keys</span>
          <input name="size" type="number" min={1} max={300} value={size} onChange={(e) => setSize(e.target.value)} className={input} required />
        </label>
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">GB per key / month</span>
          <input name="gbPerKey" type="number" min={0} defaultValue={100} className={input} />
        </label>
        <div>
          <span className="text-[10px] uppercase tracking-wide text-slate-500">First period</span>
          <div className="flex gap-1">
            <input name="length" type="number" min={1} defaultValue={1} className={`${input} w-16 px-2`} />
            <div className="flex overflow-hidden rounded-lg border border-slate-700">
              {(['days', 'months'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-2 text-[11px] font-semibold ${unit === u ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300'}`}
                >
                  {u === 'days' ? 'D' : 'M'}
                </button>
              ))}
            </div>
            <input type="hidden" name="unit" value={unit} />
          </div>
        </div>
      </div>
      <p className="text-[11px] text-slate-400">
        Keys will be named {sample} {String(1).padStart(width, '0')}, {sample} {String(2).padStart(width, '0')} … {sample}{' '}
        {String(n || 1).padStart(width, '0')}.
      </p>
      <button disabled={a.busy} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60">
        {a.busy ? `Creating ${n} keys… keep this tab open` : `Create ${n || ''} keys`}
      </button>
      <Msg res={a.res} />
    </form>
  );
}

export function BusinessGroupsPanel({
  groups,
  ready,
  countries,
  actions,
}: {
  groups: GroupRow[];
  ready: boolean;
  countries: { code: string; name: string; flag: string }[];
  actions: { create: Action; fill: Action; renew: Action };
}) {
  if (!ready) {
    return (
      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
        Run <code>supabase/migrations/0010_vpn_groups.sql</code> in the Supabase SQL editor to turn on business groups.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {groups.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {groups.map((g) => (
            <GroupCard key={g.id} g={g} fill={actions.fill} renew={actions.renew} />
          ))}
        </div>
      )}
      <details className="rounded-2xl border border-slate-800 bg-slate-900 p-4" open={groups.length === 0}>
        <summary className="cursor-pointer text-sm font-semibold text-emerald-300">+ New business group</summary>
        <div className="mt-3">
          <CreateGroupForm action={actions.create} countries={countries} />
        </div>
      </details>
    </div>
  );
}
