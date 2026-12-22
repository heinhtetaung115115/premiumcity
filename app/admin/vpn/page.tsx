import Link from 'next/link';
import { requireAdmin } from '@/lib/session';
import { getServiceSupabaseClient } from '@/lib/supabase';
import { keyLabel, nameFromNote, dynamicKeyFor, fixWholePlanNames, getVpnStock, isExpired, isWholePlanData, listServers, statusPageUrl, subscriptionLinkFor } from '@/lib/vpn';
import { COUNTRIES, countryName, flag, hiddenServerIds, listCountryPlans, planCompareAts } from '@/lib/vpnCatalog';
import { listGroups, groupKeyStats, groupLinkFor } from '@/lib/vpnGroups';
import { BusinessGroupsPanel, type GroupRow } from './BusinessGroups';
import { VpnAppsPanel } from './VpnAppsPanel';
import { listVpnApps } from '@/lib/vpnApps';
import { CountriesPanel, HideServerButton, UnhideServerButton, type CountryView } from './CountryPlans';
import {
  addServerAction,
  adminReplaceKeyAction,
  createManualKeyAction,
  extendAction,
  setExpiryDateAction,
  convertOldPlansAction,
  moveAllAction,
  revokeAction,
  renameKeyAction,
  createGroupAction,
  addVpnAppAction,
  updateVpnAppAction,
  toggleVpnAppAction,
  moveVpnAppAction,
  fillGroupAction,
  renewGroupAction,
  setVpnStockAction,
  addPlanAction,
  updatePlanAction,
  togglePlanAction,
  copyPlansAction,
  hideServerAction,
  unhideServerAction,
  updateServerAction,
} from './actions';
import {
  AddServerForm,
  ConvertOldPlansButton,
  CopyButton,
  CreateManualKeyForm,
  ServerControls,
  SubscriptionActions,
} from './AdminVpnForms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
// Moving all customers to a new server can take a while.
export const maxDuration = 300;

type PageProps = { searchParams?: { q?: string; tab?: string } };

const DAY_MS = 86_400_000;

function fmtGb(b: number) {
  return `${(b / 1e9).toFixed(b >= 1e10 ? 0 : 1)} GB`;
}
function fmtDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Yangon' });
}

export default async function AdminVpnPage({ searchParams }: PageProps) {
  await requireAdmin();
  const supabase = getServiceSupabaseClient();

  // Plans already on one total but still named with the monthly GB ("200GB · 6 months").
  await fixWholePlanNames().catch(() => 0);

  // Active plans still on the old "GB per month" reset (shown as a one-click switch).
  const { data: oldRows } = await supabase
    .from('vpn_subscriptions')
    .select('expires_at,period_days,period_started_at')
    .eq('status', 'active')
    .limit(5000);
  const oldPlanCount = ((oldRows ?? []) as any[]).filter(
    (r) => new Date(r.expires_at).getTime() > Date.now() && !isWholePlanData(r)
  ).length;
  const q = (searchParams?.q ?? '').trim();
  const tab = searchParams?.tab === 'expired' ? 'expired' : 'active';

  let servers: Awaited<ReturnType<typeof listServers>> = [];
  let setupError: string | null = null;
  try {
    servers = await listServers();
  } catch (e: any) {
    setupError = e?.message ?? String(e);
  }

  // Current keys → customers per server
  const { data: currentKeys, error: keysErr } = await supabase
    .from('vpn_keys')
    .select('id,subscription_id,vpn_server_id,used_bytes')
    .eq('is_current', true)
    .limit(5000);
  if (keysErr && !setupError) setupError = keysErr.message;
  const keyBySub: Record<string, any> = {};
  const countByServer: Record<string, number> = {};
  for (const k of (currentKeys ?? []) as any[]) {
    if (k.subscription_id) keyBySub[k.subscription_id] = k;
    if (k.vpn_server_id) countByServer[k.vpn_server_id] = (countByServer[k.vpn_server_id] ?? 0) + 1;
  }

  const vpnAppsAll = await listVpnApps({ all: true });

  // Business groups (their keys live on the partner page, not in the list below)
  let groupsReady = false;
  let groupRows: GroupRow[] = [];
  try {
    const { groups, ready } = await listGroups();
    groupsReady = ready;
    const stats = await groupKeyStats(groups);
    groupRows = groups.map((g) => ({
      id: g.id,
      name: g.name,
      contact: g.contact,
      country: g.country,
      flag: flag(g.country),
      size: g.size,
      keys: stats[g.id]?.total ?? 0,
      behind: stats[g.id]?.behind ?? 0,
      gbPerKey: Math.round(Number(g.data_limit_bytes) / 1_000_000_000),
      expiresAt: g.expires_at,
      link: groupLinkFor(g.code),
    }));
  } catch {
    groupsReady = false;
  }

  // Plans list
  let subQuery = supabase
    .from('vpn_subscriptions')
    .select('id,code,user_id,source,customer_note,plan_name,country,data_limit_bytes,period_used_prior_bytes,period_days,period_started_at,starts_at,expires_at,status,created_at')
    .order('created_at', { ascending: false })
    .limit(150);
  if (groupsReady && !q) subQuery = subQuery.is('group_id', null);
  if (q) {
    const safe = q.replace(/[,()*]/g, ' ');
    subQuery = subQuery.or(`code.ilike.*${safe}*,customer_note.ilike.*${safe}*,plan_name.ilike.*${safe}*`);
  } else if (tab === 'active') {
    subQuery = subQuery.eq('status', 'active');
  } else {
    subQuery = subQuery.in('status', ['expired', 'revoked']);
  }
  const { data: subRows, error: subsErr } = await subQuery;
  if (subsErr && !setupError) setupError = subsErr.message;
  const subs = (subRows ?? []) as any[];

  // Emails for website customers
  const userIds = Array.from(new Set(subs.map((s) => s.user_id).filter(Boolean)));
  const emailById: Record<string, string> = {};
  const userById: Record<string, any> = {};
  if (userIds.length) {
    const { data: users } = await supabase.from('users').select('id,email,name').in('id', userIds);
    for (const u of (users ?? []) as any[]) {
      emailById[u.id] = u.email;
      userById[u.id] = u;
    }
  }

  let stockRows: Awaited<ReturnType<typeof getVpnStock>>[string][] = [];
  try {
    stockRows = Object.values(await getVpnStock()).sort((a, b) => a.country.localeCompare(b.country));
  } catch {
    stockRows = [];
  }

  const serverLabel = (s: any) => `${s.name || 'Server'} · ${s.country || '?'}`;

  // Hidden servers are old ones the admin put away. Nothing is deleted.
  let hiddenIds = new Set<string>();
  try {
    hiddenIds = await hiddenServerIds();
  } catch {
    hiddenIds = new Set();
  }
  const visibleServers = servers.filter((s) => !hiddenIds.has(s.id));
  const hiddenServers = servers.filter((s) => hiddenIds.has(s.id));
  const activeServers = servers.filter((s) => s.is_active !== false);

  // Countries & plans
  let catalog: Awaited<ReturnType<typeof listCountryPlans>> = { productId: null, countries: [], unassigned: [] };
  try {
    catalog = await listCountryPlans();
  } catch {
    /* shown as empty */
  }
  const stockByCountry = Object.fromEntries(stockRows.map((r) => [r.country, r]));
  const workingServers: Record<string, number> = {};
  const anyServers: Record<string, number> = {};
  for (const s of servers as any[]) {
    if (hiddenIds.has(s.id) || !s.country) continue;
    const c = String(s.country).toUpperCase();
    if (s.is_active !== false) anyServers[c] = (anyServers[c] ?? 0) + 1;
    if (s.is_active !== false && s.accepting_new !== false && !s.is_backup && !s.down_alerted_at) {
      workingServers[c] = (workingServers[c] ?? 0) + 1;
    }
  }
  const planBlocks = Object.fromEntries(catalog.countries.map((c) => [c.code, c]));
  const compareAts = await planCompareAts(catalog.countries.flatMap((c) => c.plans.map((p) => p.variantId)));
  const countryCodes = Array.from(
    new Set([...catalog.countries.map((c) => c.code), ...Object.keys(anyServers)]),
  ).sort((a, b) => {
    const pa = planBlocks[a]?.plans.length ? 0 : 1;
    const pb = planBlocks[b]?.plans.length ? 0 : 1;
    return pa - pb || countryName(a).localeCompare(countryName(b));
  });
  const countryViews: CountryView[] = countryCodes.map((code) => ({
    code,
    name: countryName(code),
    flag: flag(code),
    plans: (planBlocks[code]?.plans ?? []).map((p) => ({
      variantId: p.variantId,
      name: p.name,
      displayName: p.name.replace(new RegExp(`^\\s*${code}\\b\\s*[·\\-–]?\\s*`, 'i'), '') || p.name,
      price: p.price,
      isActive: p.isActive,
      gbPerMonth: p.gbPerMonth,
      durationDays: p.durationDays,
      compareAt: compareAts[p.variantId] ?? null,
    })),
    serverCount: workingServers[code] ?? 0,
    manualInStock: stockByCountry[code]?.manualInStock ?? true,
    inStock: stockByCountry[code]?.inStock ?? false,
  }));
  const allCountries = COUNTRIES.map((c) => ({ code: c.code, name: c.name, flag: flag(c.code) }));
  const serverFormCountries = allCountries.map((c) => ({
    ...c,
    plans: (planBlocks[c.code]?.plans ?? []).filter((p) => p.isActive).length,
    servers: anyServers[c.code] ?? 0,
  }));
  const serverById: Record<string, any> = Object.fromEntries(servers.map((s) => [s.id, s]));

  return (
    <main className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">VPN (Outline)</h1>
          <p className="text-sm text-slate-400">Servers, customer keys, and monthly server moves.</p>
        </div>
        <Link href="/admin" className="text-xs text-emerald-400 hover:text-emerald-300">
          ← Admin
        </Link>
      </div>

      {setupError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          Database not ready: {setupError}. Run <code>supabase/migrations/0002_vpn_subscriptions.sql</code> in the Supabase SQL editor.
        </div>
      )}

      {/* Countries & plans */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Countries &amp; plans</h2>
          <p className="text-sm text-slate-400">What customers see and can buy on the Outline VPN page.</p>
        </div>
        <CountriesPanel
          countries={countryViews}
          allCountries={allCountries}
          unassignedCount={catalog.unassigned.length}
          actions={{
            add: addPlanAction,
            update: updatePlanAction,
            toggle: togglePlanAction,
            copy: copyPlansAction,
            stock: setVpnStockAction,
          }}
        />
      </section>

      {/* Servers */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-100">Servers</h2>
        {visibleServers.length === 0 && <p className="text-sm text-slate-400">No servers yet.</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          {visibleServers.map((s) => {
            const daysLeft = s.paid_until
              ? Math.ceil((new Date(s.paid_until).getTime() - Date.now()) / DAY_MS)
              : null;
            const customers = countByServer[s.id] ?? 0;
            return (
              <div
                key={s.id}
                className={`rounded-2xl border p-4 ${s.is_active === false ? 'border-slate-800 bg-slate-900/30 opacity-70' : 'border-slate-800 bg-slate-900'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-100">
                      {flag(s.country)} {serverLabel(s)}
                    </p>
                    <p className="mt-0.5 break-all text-[11px] text-slate-500">{String(s.api_url).replace(/\/[^/]+$/, '/•••')}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-[11px]">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${s.is_active === false ? 'bg-slate-800 text-slate-400' : 'bg-emerald-500/15 text-emerald-300'}`}>
                      {s.is_active === false ? 'Off' : 'On'}
                    </span>
                    {s.is_backup && (
                      <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-300">Backup</span>
                    )}
                    {s.is_active !== false && (s.health_fail_count ?? 0) >= 2 && (
                      <span className="rounded-full bg-rose-500/20 px-2 py-0.5 font-semibold text-rose-300">Down</span>
                    )}
                    {s.pending_move_to && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">Moving…</span>
                    )}
                    {s.is_active !== false && !s.is_backup && s.accepting_new === false && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">No new sales</span>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-300">
                  <span>👥 {customers} key{customers === 1 ? '' : 's'}</span>
                  <span className={daysLeft != null && daysLeft <= 3 ? 'font-semibold text-amber-300' : ''}>
                    💳 Paid until {s.paid_until ?? '—'}
                    {daysLeft != null ? ` (${daysLeft}d)` : ''}
                  </span>
                  <span className="text-slate-500">
                    Checked {s.last_health_at ? new Date(s.last_health_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Yangon' }) : 'never'}
                  </span>
                </div>
                <ServerControls
                  serverId={s.id}
                  paidUntil={s.paid_until}
                  acceptingNew={s.accepting_new !== false}
                  isActive={s.is_active !== false}
                  isBackup={s.is_backup === true}
                  activeCustomers={customers}
                  otherServers={activeServers.filter((o) => o.id !== s.id).map((o) => ({ id: o.id, label: serverLabel(o) }))}
                  updateAction={updateServerAction}
                  moveAction={moveAllAction}
                />
                <HideServerButton serverId={s.id} customers={customers} action={hideServerAction} />
              </div>
            );
          })}
        </div>

        <details className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-emerald-300">+ Add new server</summary>
          <p className="mt-2 text-xs text-slate-400">
            In Outline Manager, open the server → Settings → copy the <b>Management API URL</b>.
          </p>
          <div className="mt-3">
            <AddServerForm action={addServerAction} countries={serverFormCountries} />
          </div>
        </details>

        {hiddenServers.length > 0 && (
          <details className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
            <summary className="cursor-pointer text-sm font-semibold text-slate-400">
              Hidden servers ({hiddenServers.length})
            </summary>
            <div className="mt-3 divide-y divide-slate-800">
              {hiddenServers.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-slate-300">
                      {flag(s.country)} {serverLabel(s)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {countByServer[s.id] ?? 0} old key{(countByServer[s.id] ?? 0) === 1 ? '' : 's'} on record
                    </p>
                  </div>
                  <UnhideServerButton serverId={s.id} action={unhideServerAction} />
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      {/* Apps list on the product page */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Works in these apps</h2>
        </div>
        <VpnAppsPanel
          apps={vpnAppsAll.apps}
          ready={vpnAppsAll.ready}
          actions={{ add: addVpnAppAction, update: updateVpnAppAction, toggle: toggleVpnAppAction, move: moveVpnAppAction }}
        />
      </section>

      {/* Business groups */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Business groups</h2>
          <p className="text-sm text-slate-400">Many keys for one partner company: one link for him, renewed together.</p>
        </div>
        <BusinessGroupsPanel
          groups={groupRows}
          ready={groupsReady}
          countries={countryViews.filter((c) => c.serverCount > 0).map((c) => ({ code: c.code, name: c.name, flag: c.flag }))}
          actions={{ create: createGroupAction, fill: fillGroupAction, renew: renewGroupAction }}
        />
      </section>

      {/* Manual key */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <h2 className="text-lg font-semibold text-slate-100">Create key for Viber / Telegram customer</h2>
        <p className="mb-3 text-xs text-slate-400">Creates the key and a status link you can send them. The link stops working after expiry.</p>
        <CreateManualKeyForm
          action={createManualKeyAction}
          servers={activeServers.map((s) => ({ id: s.id, label: serverLabel(s), country: s.country || '' }))}
        />
      </section>

      {/* Plans */}
      <section className="space-y-3">
        <ConvertOldPlansButton count={oldPlanCount} action={convertOldPlansAction} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 text-sm">
            <Link
              href="/admin/vpn?tab=active"
              className={`rounded-lg px-3 py-1.5 ${tab === 'active' && !q ? 'bg-emerald-500 font-semibold text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              Active
            </Link>
            <Link
              href="/admin/vpn?tab=expired"
              className={`rounded-lg px-3 py-1.5 ${tab === 'expired' && !q ? 'bg-emerald-500 font-semibold text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              Expired
            </Link>
          </div>
          <form className="flex gap-2">
            <input
              name="q"
              defaultValue={q}
              placeholder="Search code / customer note / plan"
              className="w-64 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-emerald-500"
            />
            <button className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:border-emerald-400">Search</button>
          </form>
        </div>

        {subs.length === 0 && <p className="text-sm text-slate-400">No plans here.</p>}

        <div className="space-y-2">
          {subs.map((s) => {
            const key = keyBySub[s.id];
            const server = key ? serverById[key.vpn_server_id] : null;
            const used = Number(s.period_used_prior_bytes || 0) + Number(key?.used_bytes || 0);
            const limit = Number(s.data_limit_bytes || 0);
            const active = !isExpired(s);
            const daysLeft = Math.max(0, Math.ceil((new Date(s.expires_at).getTime() - Date.now()) / DAY_MS));
            const who = s.customer_note || emailById[s.user_id] || '—';
            return (
              <div key={s.id} className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-100">
                      {who}{' '}
                      <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-normal uppercase text-slate-400">
                        {s.source === 'manual' ? 'Viber/TG' : 'Website'}
                      </span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {s.plan_name || 'VPN'} · {server ? serverLabel(server) : 'no key'} · code {s.code}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className={active ? (daysLeft <= 3 ? 'font-semibold text-amber-300' : 'text-emerald-300') : 'text-slate-500'}>
                      {active ? `${daysLeft}d left` : s.status} · ends {fmtDate(s.expires_at)}
                    </p>
                    <p className="text-slate-400">
                      {fmtGb(used)} / {limit > 0 ? fmtGb(limit) : '∞'} {isWholePlanData(s) ? 'total' : 'this month'}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton value={statusPageUrl(s.code)} label="Copy link" />
                  <CopyButton value={dynamicKeyFor(s.code, keyLabel(s, userById[s.user_id]))} label="Copy key" />
                  <CopyButton value={subscriptionLinkFor(s.code, keyLabel(s, userById[s.user_id]))} label="Copy Hiddify/V2Box link" />
                  <a href={`/vpn/${s.code}`} target="_blank" className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-emerald-400">
                    Open page
                  </a>
                </div>
                <SubscriptionActions
                  subscriptionId={s.id}
                  active={active}
                  servers={activeServers.map((x) => ({ id: x.id, label: serverLabel(x) }))}
                  replaceAction={adminReplaceKeyAction}
                  expiresAt={s.expires_at}
                  extendAction={extendAction}
                  setExpiryAction={setExpiryDateAction}
                  revokeAction={revokeAction}
                  renameAction={s.source === 'manual' ? renameKeyAction : undefined}
                  customerName={s.source === 'manual' ? nameFromNote(s.customer_note) : null}
                />
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
