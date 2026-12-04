'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { VpnApp } from '@/lib/vpnApps';

type Result = { ok: boolean; error?: string; message?: string };
type Action = (fd: FormData) => Promise<Result>;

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
  return { busy, res, run };
}

function Msg({ res }: { res: Result | null }) {
  if (!res || (res.ok && !res.message)) return null;
  return <p className={`text-xs ${res.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{res.ok ? res.message : res.error}</p>;
}

export function AppLogo({ name, logoUrl, size = 36 }: { name: string; logoUrl?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (logoUrl && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="flex-none rounded-[10px] object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="flex flex-none items-center justify-center rounded-[10px] bg-slate-500/15 text-sm font-extrabold text-slate-200"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {name.trim().charAt(0) || '?'}
    </span>
  );
}

function AppFields({ app }: { app?: VpnApp }) {
  const [logo, setLogo] = useState(app?.logo_url ?? '');
  const [name, setName] = useState(app?.name ?? '');
  return (
    <div className="flex flex-1 flex-wrap items-center gap-2">
      <AppLogo name={name || '?'} logoUrl={logo} />
      <input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="App name" className={`${input} w-32 flex-none`} required />
      <input name="platforms" defaultValue={app?.platforms ?? ''} placeholder="Runs on (e.g. iPhone · Mac)" className={`${input} w-40 flex-none`} />
      <input
        name="logoUrl"
        value={logo}
        onChange={(e) => setLogo(e.target.value)}
        placeholder="Logo picture link (https://…)"
        className={`${input} min-w-[200px] flex-1`}
      />
    </div>
  );
}

function AppRow({ app, first, last, actions }: { app: VpnApp; first: boolean; last: boolean; actions: Record<string, Action> }) {
  const save = useAction(actions.update);
  const tog = useAction(actions.toggle);
  const mv = useAction(actions.move);
  return (
    <div className={`space-y-1 rounded-xl border border-slate-800 p-3 ${app.is_active ? 'bg-slate-900' : 'bg-slate-900/40 opacity-60'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <form action={save.run} className="flex flex-1 flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={app.id} />
          <AppFields app={app} />
          <button disabled={save.busy} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400">
            {save.busy ? '…' : 'Save'}
          </button>
        </form>
        <div className="flex items-center gap-1">
          {(['up', 'down'] as const).map((dir) => (
            <form key={dir} action={mv.run}>
              <input type="hidden" name="id" value={app.id} />
              <input type="hidden" name="dir" value={dir} />
              <button
                disabled={mv.busy || (dir === 'up' ? first : last)}
                aria-label={dir === 'up' ? 'Move up' : 'Move down'}
                className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-300 disabled:opacity-30"
              >
                {dir === 'up' ? '↑' : '↓'}
              </button>
            </form>
          ))}
          <form action={tog.run}>
            <input type="hidden" name="id" value={app.id} />
            <input type="hidden" name="active" value={String(!app.is_active)} />
            <button disabled={tog.busy} className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300">
              {app.is_active ? 'Hide' : 'Show'}
            </button>
          </form>
        </div>
      </div>
      <Msg res={save.res} />
      <Msg res={tog.res} />
    </div>
  );
}

export function VpnAppsPanel({ apps, ready, actions }: { apps: VpnApp[]; ready: boolean; actions: Record<string, Action> }) {
  const add = useAction(actions.add);
  const [k, setK] = useState(0);
  if (!ready) {
    return (
      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
        Run <code>supabase/migrations/0012_vpn_apps.sql</code> in the Supabase SQL editor to edit this list. Until then the
        product page shows the default apps.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-400">
        Shown on the Outline VPN product page. Paste a link to a square picture for the logo (copy image address); no
        link shows the first letter.
      </p>
      {apps.map((a, i) => (
        <AppRow key={a.id} app={a} first={i === 0} last={i === apps.length - 1} actions={actions} />
      ))}
      <details className="rounded-xl border border-dashed border-slate-700 p-3">
        <summary className="cursor-pointer text-xs font-semibold text-emerald-300">+ Add app</summary>
        <form
          key={k}
          action={async (fd) => {
            await add.run(fd);
            setK((x) => x + 1);
          }}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <AppFields />
          <button disabled={add.busy} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950">
            {add.busy ? '…' : 'Add'}
          </button>
        </form>
        <Msg res={add.res} />
      </details>
    </div>
  );
}
