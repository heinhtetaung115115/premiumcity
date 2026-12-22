'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Result = { ok: boolean; error?: string; message?: string };
type Action = (fd: FormData) => Promise<Result>;

export type PlanView = {
  variantId: string;
  name: string;
  displayName: string;
  price: number;
  isActive: boolean;
  gbPerMonth: number;
  durationDays: number;
  compareAt?: number | null;
};

export type CountryView = {
  code: string;
  name: string;
  flag: string;
  plans: PlanView[];
  serverCount: number; // working servers that take new customers
  manualInStock: boolean;
  inStock: boolean;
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
      if (r.ok) router.refresh();
    } catch {
      setRes({ ok: false, error: 'Request failed — try again.' });
    } finally {
      setBusy(false);
    }
  }
  return { busy, res, run, setRes };
}

function Msg({ res }: { res: Result | null }) {
  if (!res || (res.ok && !res.message)) return null;
  return <p className={`text-xs ${res.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{res.ok ? res.message : res.error}</p>;
}

function lengthLabel(days: number) {
  if (days % 30 === 0) {
    const m = days / 30;
    return `${m} month${m > 1 ? 's' : ''}`;
  }
  return `${days} day${days > 1 ? 's' : ''}`;
}

/** GB / length / price fields shared by add + edit. */
function PlanFields({ plan }: { plan?: PlanView }) {
  const startUnit = plan && plan.durationDays % 30 !== 0 ? 'days' : 'months';
  const [unit, setUnit] = useState<'months' | 'days'>(startUnit);
  const [gb, setGb] = useState(String(plan?.gbPerMonth ?? 100));
  const [len, setLen] = useState(String(plan ? (startUnit === 'days' ? plan.durationDays : plan.durationDays / 30) : 1));
  const months = unit === 'days' ? Math.max(1, Math.round(Number(len) / 30)) : Number(len) || 1;
  const total = Number(gb) > 0 ? Math.round(Number(gb) * months) : 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">GB per month</span>
          <input name="gbPerMonth" type="number" min={0} value={gb} onChange={(e) => setGb(e.target.value)} className={input} />
        </label>
        <div>
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Length</span>
          <div className="flex gap-1">
            <input name="length" type="number" min={1} value={len} onChange={(e) => setLen(e.target.value)} className={`${input} w-14 px-2`} />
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
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Price (Ks)</span>
          <input name="price" inputMode="numeric" defaultValue={plan?.price ?? ''} placeholder="e.g. 4000" className={input} required />
        </label>
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Original (crossed)</span>
          <input name="compareAtPrice" inputMode="numeric" defaultValue={plan?.compareAt ?? ''} placeholder="no discount" className={input} />
        </label>
        <label className="block">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">Name (optional)</span>
          <input name="name" defaultValue={plan?.displayName ?? ''} placeholder="auto" className={input} />
        </label>
      </div>
      <p className="text-[11px] text-slate-400">
        Customer gets <b className="text-slate-200">{total > 0 ? `${total} GB in total` : 'unlimited data'}</b> for{' '}
        <b className="text-slate-200">{lengthLabel(unit === 'days' ? Number(len) || 1 : (Number(len) || 1) * 30)}</b>
      </p>
    </>
  );
}

function PlanItem({ plan, update, toggle }: { plan: PlanView; update: Action; toggle: Action }) {
  const [editing, setEditing] = useState(false);
  const up = useAction(update);
  const tg = useAction(toggle);
  const months = Math.max(1, Math.round(plan.durationDays / 30));
  const total = plan.gbPerMonth > 0 ? `${plan.gbPerMonth * months} GB` : 'Unlimited';

  if (editing) {
    return (
      <form
        action={async (fd) => {
          await up.run(fd);
        }}
        className="space-y-2 rounded-xl border border-emerald-500/30 bg-slate-950/60 p-3"
      >
        <input type="hidden" name="variantId" value={plan.variantId} />
        <PlanFields plan={plan} />
        <div className="flex gap-2">
          <button disabled={up.busy} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950">
            {up.busy ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white">
            Close
          </button>
        </div>
        <Msg res={up.res} />
      </form>
    );
  }

  return (
    <div className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${plan.isActive ? 'bg-slate-950/50' : 'bg-slate-950/20 opacity-60'}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-100">
          {plan.displayName}
          {!plan.isActive && <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">Hidden</span>}
        </p>
        <p className="text-[11px] text-slate-500">
          {total} · {lengthLabel(plan.durationDays)}
        </p>
      </div>
      <p className="flex flex-col items-end text-sm font-semibold tabular-nums text-emerald-300">
        {plan.compareAt ? (
          <span className="text-[11px] font-normal text-slate-500 line-through decoration-rose-400">{plan.compareAt.toLocaleString()}</span>
        ) : null}
        {plan.price.toLocaleString()} Ks
      </p>
      <button type="button" onClick={() => setEditing(true)} className="rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-emerald-400">
        Edit
      </button>
      <form action={tg.run}>
        <input type="hidden" name="variantId" value={plan.variantId} />
        <input type="hidden" name="active" value={String(!plan.isActive)} />
        <button disabled={tg.busy} className="rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-400 hover:border-slate-500">
          {plan.isActive ? 'Hide' : 'Show'}
        </button>
      </form>
      {tg.res && !tg.res.ok && <Msg res={tg.res} />}
    </div>
  );
}

function AddPlanForm({ country, action }: { country: string; action: Action }) {
  const a = useAction(action);
  const [key, setKey] = useState(0);
  return (
    <form
      key={key}
      action={async (fd) => {
        await a.run(fd);
        setKey((k) => k + 1);
      }}
      className="space-y-2"
    >
      <input type="hidden" name="country" value={country} />
      <PlanFields />
      <button disabled={a.busy} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400">
        {a.busy ? 'Adding…' : 'Add plan'}
      </button>
      <Msg res={a.res} />
    </form>
  );
}

function StockSwitch({ country, on, action }: { country: string; on: boolean; action: Action }) {
  const a = useAction(action);
  return (
    <form action={a.run} className="flex items-center gap-2">
      <input type="hidden" name="country" value={country} />
      <input type="hidden" name="inStock" value={String(!on)} />
      <button
        disabled={a.busy}
        aria-pressed={on}
        title={on ? 'Selling — click to stop selling' : 'Not selling — click to sell'}
        className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-emerald-500' : 'bg-slate-700'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
      {a.res && !a.res.ok && <Msg res={a.res} />}
    </form>
  );
}

function CopyForm({ to, from, action }: { to: string; from: { code: string; name: string }[]; action: Action }) {
  const a = useAction(action);
  if (!from.length) return null;
  return (
    <form action={a.run} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="to" value={to} />
      <span className="text-xs text-slate-400">Copy plans from</span>
      <select name="from" className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100">
        {from.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
      <button disabled={a.busy} className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10">
        {a.busy ? 'Copying…' : 'Copy'}
      </button>
      <Msg res={a.res} />
    </form>
  );
}

function CountryCard({
  c,
  others,
  actions,
}: {
  c: CountryView;
  others: { code: string; name: string }[];
  actions: { add: Action; update: Action; toggle: Action; copy: Action; stock: Action };
}) {
  const visible = c.plans.filter((p) => p.isActive).length;
  let status: { text: string; cls: string };
  if (!visible) status = { text: 'No plans yet — add one to sell', cls: 'bg-slate-800 text-slate-300' };
  else if (!c.serverCount) status = { text: 'Out of stock — add a server', cls: 'bg-amber-500/15 text-amber-300' };
  else if (!c.manualInStock) status = { text: 'Turned off', cls: 'bg-slate-800 text-slate-300' };
  else status = { text: 'On sale', cls: 'bg-emerald-500/15 text-emerald-300' };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-3xl leading-none">{c.flag}</span>
          <div>
            <p className="font-semibold text-slate-100">
              {c.name} <span className="text-xs font-normal text-slate-500">{c.code}</span>
            </p>
            <p className="text-[11px] text-slate-400">
              {c.serverCount} server{c.serverCount === 1 ? '' : 's'} taking customers · {visible} plan{visible === 1 ? '' : 's'} on sale
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <StockSwitch country={c.code} on={c.manualInStock} action={actions.stock} />
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${status.cls}`}>{status.text}</span>
        </div>
      </div>

      {c.plans.length > 0 && (
        <div className="space-y-1.5">
          {c.plans.map((p) => (
            <PlanItem key={p.variantId} plan={p} update={actions.update} toggle={actions.toggle} />
          ))}
        </div>
      )}

      <details className="rounded-xl border border-slate-800 bg-slate-950/40 p-3" open={!c.plans.length}>
        <summary className="cursor-pointer text-xs font-semibold text-emerald-300">+ Add plan</summary>
        <div className="mt-3 space-y-3">
          <AddPlanForm country={c.code} action={actions.add} />
          {!c.plans.length && <CopyForm to={c.code} from={others} action={actions.copy} />}
        </div>
      </details>
    </div>
  );
}

export function CountriesPanel({
  countries,
  allCountries,
  unassignedCount,
  actions,
}: {
  countries: CountryView[];
  allCountries: { code: string; name: string; flag: string }[];
  unassignedCount: number;
  actions: { add: Action; update: Action; toggle: Action; copy: Action; stock: Action };
}) {
  const [newCode, setNewCode] = useState('');
  const shown = new Set(countries.map((c) => c.code));
  const addable = allCountries.filter((c) => !shown.has(c.code));
  const withPlans = countries.filter((c) => c.plans.some((p) => p.isActive)).map((c) => ({ code: c.code, name: c.name }));
  const draft: CountryView | null = newCode
    ? (() => {
        const meta = allCountries.find((c) => c.code === newCode)!;
        return { code: newCode, name: meta.name, flag: meta.flag, plans: [], serverCount: 0, manualInStock: true, inStock: false };
      })()
    : null;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 text-xs leading-relaxed text-slate-400">
        A country shows on the Outline VPN page when it has at least one plan. It can be bought when it also has a
        working server with the same country code and its switch is on. Editing a plan never changes keys customers
        already bought.
      </div>
      {unassignedCount > 0 && (
        <p className="text-xs text-amber-300">
          {unassignedCount} older plan{unassignedCount > 1 ? 's have' : ' has'} no country set — they still work but aren&apos;t listed here.
        </p>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {countries.map((c) => (
          <CountryCard key={c.code} c={c} others={withPlans.filter((o) => o.code !== c.code)} actions={actions} />
        ))}
        {draft && (
          <CountryCard key={draft.code} c={draft} others={withPlans} actions={actions} />
        )}
      </div>
      {addable.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-slate-700 p-3">
          <span className="text-sm font-semibold text-slate-200">+ New country</span>
          <select
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
          >
            <option value="">Choose…</option>
            {addable.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
          {newCode && <span className="text-xs text-slate-400">Add its first plan in the card above, or copy plans from another country.</span>}
        </div>
      )}
    </div>
  );
}

export function HideServerButton({ serverId, customers, action }: { serverId: string; customers: number; action: Action }) {
  const a = useAction(action);
  const [sure, setSure] = useState(false);
  return (
    <form action={a.run} className="mt-2 flex flex-wrap items-center gap-2">
      <input type="hidden" name="serverId" value={serverId} />
      {!sure ? (
        <button
          type="button"
          onClick={() => setSure(true)}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:border-slate-500 hover:text-slate-200"
        >
          Hide server
        </button>
      ) : (
        <>
          <button disabled={a.busy} className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-900">
            {a.busy ? 'Checking…' : 'Yes, hide it'}
          </button>
          <span className="text-[11px] text-slate-400">
            {customers > 0 ? 'Only works if no active customers are left on it.' : 'Turns it off and moves it to Hidden servers.'}
          </span>
        </>
      )}
      <Msg res={a.res} />
    </form>
  );
}

export function UnhideServerButton({ serverId, action }: { serverId: string; action: Action }) {
  const a = useAction(action);
  return (
    <form action={a.run} className="flex items-center gap-2">
      <input type="hidden" name="serverId" value={serverId} />
      <button disabled={a.busy} className="rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-emerald-400">
        {a.busy ? '…' : 'Show again'}
      </button>
      <Msg res={a.res} />
    </form>
  );
}
