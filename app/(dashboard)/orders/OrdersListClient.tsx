'use client';

import ManualOrderWaiting from './ManualOrderWaiting';
import { FixInfoCard } from './FixInfoCard';
import { ExpressVpnGuide, expressPlatform } from './ExpressVpnGuide';
import { MSubGuide } from './MSubGuide';
import { ExpressOtpPanel } from './ExpressOtpPanel';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Copy, Bell } from 'lucide-react';
import { credentialToRows } from '@/lib/deliveryTypes';
import { NetflixPanel } from './NetflixPanel';
import { AccountPanelCard } from './AccountPanelCard';

type OrdersListClientProps = {
  orders: any[];
  page?: number;
  totalPages?: number;
  total?: number;
};

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateOnly(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

/** Compact VPN summary on the Orders page: expiry, data, and a button to the key page. */
function VpnOrderCard({
  vpnKey,
  fallbackCountry,
  fallbackPlan,
  index,
}: {
  vpnKey: any;
  fallbackCountry: string | null;
  fallbackPlan: string | null;
  index: number | null;
}) {
  const country = vpnKey.country || fallbackCountry;
  const plan = vpnKey.planName || fallbackPlan || 'VPN';
  const expiresAt: string | null = vpnKey.expiresAt || null;
  const limit = typeof vpnKey.dataLimitBytes === 'number' ? vpnKey.dataLimitBytes : Number(vpnKey.dataLimitBytes) || 0;
  const used = typeof vpnKey.usedBytes === 'number' ? vpnKey.usedBytes : Number(vpnKey.usedBytes) || 0;
  const msLeft = expiresAt ? new Date(expiresAt).getTime() - Date.now() : 0;
  const active = !!expiresAt && msLeft > 0;
  const daysLeft = Math.max(0, Math.ceil(msLeft / 86_400_000));
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const gb = (b: number) => `${(b / 1e9).toFixed(b >= 1e10 ? 0 : 1)} GB`;
  const bar = pct >= 90 ? 'bg-rose-400' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-400';

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950">
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-lg">
            {getFlagEmoji(country)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-100">
              {plan}
              {index ? <span className="text-slate-500"> · Key {index}</span> : null}
            </p>
            <p className="text-[11px] text-slate-500">{country || 'VPN'}</p>
          </div>
        </div>
        <span
          className={`flex-shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
          }`}
        >
          {active ? 'Active' : 'Expired'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 px-3.5 pt-3">
        <div className="rounded-xl bg-slate-950/80 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Expires</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-100">{expiresAt ? formatDateOnly(expiresAt) : '—'}</p>
          <p className={`text-[11px] ${active && daysLeft <= 3 ? 'text-amber-300' : 'text-slate-500'}`}>
            {active ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : 'Ended'}
          </p>
        </div>
        <div className="rounded-xl bg-slate-950/80 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Data</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-100">
            {gb(used)}
            <span className="font-normal text-slate-500"> / {limit > 0 ? gb(limit) : '∞'}</span>
          </p>
          {limit > 0 ? (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">Unlimited</p>
          )}
        </div>
      </div>

      <div className="p-3.5">
        {vpnKey.statusUrl && active ? (
          <a
            href={vpnKey.statusUrl}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_-12px_rgba(99,102,241,0.8)] transition hover:bg-indigo-400 active:scale-[0.99]"
          >
            Key ကြည့်မယ်
            <span aria-hidden>→</span>
          </a>
        ) : (
          <p className="rounded-xl bg-slate-900 py-2 text-center text-xs text-slate-500">
            {active ? 'Key page not available — contact us' : 'သက်တမ်းကုန်ဆုံးပါပြီ · Plan expired'}
          </p>
        )}
      </div>
    </div>
  );
}

function getFlagEmoji(country: string | null | undefined) {
  if (!country) return '🌐';
  const cRaw = country.trim();
  const cUpper = cRaw.toUpperCase();

  // Explicit mapping for codes
  const CODE_MAP: Record<string, string> = {
    SG: '🇸🇬',
    JP: '🇯🇵',
    TH: '🇹🇭',
  };

  // Explicit mapping for full names
  const NAME_MAP: Record<string, string> = {
    SINGAPORE: '🇸🇬',
    JAPAN: '🇯🇵',
    THAILAND: '🇹🇭',
  };

  if (CODE_MAP[cUpper]) return CODE_MAP[cUpper];
  if (NAME_MAP[cUpper]) return NAME_MAP[cUpper];

  // Generic ISO-2 -> emoji
  if (cUpper.length === 2 && /^[A-Z]{2}$/.test(cUpper)) {
    const codePoints = [...cUpper].map(
      (ch) => 0x1f1e6 + ch.charCodeAt(0) - 65
    );
    return String.fromCodePoint(...codePoints);
  }

  return '🌐';
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-full border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:border-emerald-500"
    >
      <Copy className="h-3.5 w-3.5" />
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

function CopyIdButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy(e: React.MouseEvent) {
    // Prevent the <summary> from toggling the details open/closed
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(value).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {}
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900/60 px-2 py-0.5 text-[10px] text-slate-300 hover:border-emerald-500 hover:text-emerald-300"
    >
      <Copy className="h-3 w-3" />
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

function CredentialsBlock({ credentials }: { credentials: any[] }) {
  if (!credentials || credentials.length === 0) return null;

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] to-emerald-700/[0.02] p-4">
      <div className="mb-3 flex items-center gap-2">
        <svg className="h-4 w-4 text-emerald-400" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm4.7 7.7l-5.4 5.4a1 1 0 01-1.4 0l-2.6-2.6a1 1 0 011.4-1.4l1.9 1.9 4.7-4.7a1 1 0 011.4 1.4z" />
        </svg>
        <span className="text-xs font-semibold text-emerald-200">Your account is ready</span>
      </div>

      <div className="space-y-3">
        {credentials.map((cred, idx) => {
          const rows = credentialToRows(cred);
          if (!rows.length) return null;

          return (
            <div key={idx} className="space-y-2">
              {credentials.length > 1 && (
                <p className="text-[10px] uppercase tracking-wide text-slate-500">
                  Account #{idx + 1}
                </p>
              )}

              {rows.map((row) => (
                <div key={row.label}>
                  <p className="mb-1 text-[9px] uppercase tracking-[0.05em] text-slate-500">
                    {row.label}
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5">
                    <span className="min-w-0 break-all font-mono text-[13px] text-slate-100">
                      {row.value}
                    </span>
                    {row.copyable && (
                      <div className="flex-shrink-0">
                        <CopyButton value={row.value} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
        ⚠ Please don&apos;t change the account password. If it stops working, copy your Order ID above and contact support.
      </p>
    </div>
  );
}

type StatusTone = 'done' | 'prep' | 'info' | 'cancel' | 'other';

function getStatusBadge(statusUpper: string, isPreparing: boolean): { label: string; tone: StatusTone } {
  if (statusUpper === 'COMPLETED') return { label: 'Completed', tone: 'done' };
  if (statusUpper === 'CANCELLED') return { label: 'Cancelled', tone: 'cancel' };
  if (isPreparing) return { label: 'Preparing', tone: 'prep' };
  const raw = statusUpper || 'PENDING';
  return { label: raw.charAt(0) + raw.slice(1).toLowerCase(), tone: 'other' };
}

const STATUS_STYLES: Record<StatusTone, { pill: string; dot: string; pulse?: boolean }> = {
  done: { pill: 'bg-emerald-500/15 text-emerald-300', dot: 'bg-emerald-400' },
  prep: { pill: 'bg-amber-500/15 text-amber-300', dot: 'bg-amber-400', pulse: true },
  info: { pill: 'bg-orange-500/15 text-orange-300', dot: 'bg-orange-400', pulse: true },
  cancel: { pill: 'bg-rose-500/15 text-rose-300', dot: 'bg-rose-400' },
  other: { pill: 'bg-slate-700/60 text-slate-300', dot: 'bg-slate-400' },
};

function StatusPill({ tone, label }: { tone: StatusTone; label: string }) {
  const st = STATUS_STYLES[tone];
  return (
    <span className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${st.pill}`}>
      <i className={`h-1.5 w-1.5 rounded-full ${st.dot} ${st.pulse ? 'animate-pulse' : ''}`} />
      {label}
    </span>
  );
}

const TILE_COLORS = [
  'from-sky-500 to-blue-900',
  'from-rose-500 to-red-900',
  'from-emerald-500 to-green-900',
  'from-violet-500 to-indigo-900',
  'from-amber-500 to-orange-900',
  'from-cyan-400 to-violet-700',
];

/** Product photo, or a coloured first-letter tile when there's no photo. */
function ProductTile({ name, image }: { name: string; image?: string | null }) {
  const [broken, setBroken] = useState(false);
  if (image && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        onError={() => setBroken(true)}
        className="h-[46px] w-[46px] flex-shrink-0 rounded-[14px] bg-slate-800 object-cover"
      />
    );
  }
  const letter = (name.trim()[0] || '?').toUpperCase();
  const color = TILE_COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TILE_COLORS.length];
  return (
    <div
      className={`flex h-[46px] w-[46px] flex-shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br ${color} text-xl font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]`}
    >
      {letter}
    </div>
  );
}

export function OrdersListClient({ orders, page = 1, totalPages = 1, total = 0 }: OrdersListClientProps) {
  const [hasNotificationSupport, setHasNotificationSupport] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission | 'default'>('default');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  // Detect Notification support on client
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('Notification' in window) {
      setHasNotificationSupport(true);
      setPermission(Notification.permission);
      if (Notification.permission === 'granted') {
        setNotificationsEnabled(true);
      }
    }
  }, []);

  async function handleEnableNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        setNotificationsEnabled(true);
      }
    } catch {
      // ignore
    }
  }

  // Browser notification for manual orders delivered
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !notificationsEnabled ||
      !('Notification' in window)
    ) {
      return;
    }

    if (Notification.permission !== 'granted') return;

    try {
      const stored = window.localStorage.getItem('pc_notified_orders');
      const seen = new Set<string>(stored ? JSON.parse(stored) : []);

      let changed = false;

      orders.forEach((order: any) => {
        const status = String(order.status || '').toUpperCase();
        const items: any[] = Array.isArray(order.items) ? order.items : [];

        const hasManualDelivered = items.some((item) => {
          const type = String(
            item.productType || item.product_type || ''
          ).toUpperCase();
          const creds = Array.isArray(item.credentials)
            ? item.credentials
            : [];
          return type === 'MANUAL' && creds.length > 0;
        });

        if (
          status === 'COMPLETED' &&
          hasManualDelivered &&
          !seen.has(order.id)
        ) {
          new Notification('Your PremiumCity order is ready', {
            body: `Order ${order.id} has been delivered. You can now view your access details in the Orders page.`,
            tag: `premiumcity-order-${order.id}`,
          });
          seen.add(order.id);
          changed = true;
        }
      });

      if (changed) {
        window.localStorage.setItem(
          'pc_notified_orders',
          JSON.stringify(Array.from(seen))
        );
      }
    } catch {
      // ignore
    }
  }, [orders, notificationsEnabled]);

  return (
    <div className="space-y-4">
      {/* Notification toggle / status */}
      {hasNotificationSupport && (
        <div className="mb-1 flex items-center justify-end gap-2 text-[11px] text-slate-500">
          <Bell
            className={`h-3.5 w-3.5 ${
              notificationsEnabled && permission === 'granted'
                ? 'text-emerald-400'
                : 'text-slate-500'
            }`}
          />
          {permission === 'granted' ? (
            <span>Browser notifications enabled for delivered orders</span>
          ) : permission === 'denied' ? (
            <span>Notifications blocked in browser settings</span>
          ) : (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="rounded-full border border-slate-700 px-3 py-1 text-[11px] text-slate-200 hover:border-emerald-500"
            >
              Enable order notifications
            </button>
          )}
        </div>
      )}

      {orders.map((order: any) => {
        const createdAt = formatDate(order.createdAt || order.created_at);
        const statusRaw = (order.status || '').toString();
        const statusUpper = statusRaw.toUpperCase();
        const total = Number(order.totalAmount ?? order.total_amount ?? 0);
        const totalDisplay = `${total.toLocaleString('en-US')} Ks`;

        const items: any[] = Array.isArray(order.items) ? order.items : [];

        // Smart hybrid: auto-expand orders that are still being prepared
        // (manual, not cancelled, no credentials delivered yet) so the customer
        // sees the tracker without tapping. Completed orders stay collapsed.
        const anyManualPending = items.some((item) => {
          const type = String(item.productType || item.product_type || '').toUpperCase();
          const creds = Array.isArray(item.credentials) ? item.credentials : [];
          const vpnKeys = Array.isArray(item.vpnKeys) ? item.vpnKeys : [];
          return type === 'MANUAL' && creds.length === 0 && vpnKeys.length === 0;
        });
        const autoOpen = anyManualPending && statusUpper !== 'CANCELLED' && statusUpper !== 'COMPLETED';

        const shortId = String(order.id).slice(0, 8);

        // Header info from the first item
        const firstItem = items[0] || {};
        const headerName =
          firstItem.productName || firstItem.product_name || 'Order';
        const itemCount = items.length;
        const headerVariant = firstItem.variantName || firstItem.variant_name || '';

        // Status badge styling
        const needsInfo = items.some((it: any) => it?.fix?.request);
        const badge = needsInfo
          ? { label: 'Needs your info', tone: 'info' as const }
          : getStatusBadge(statusUpper, anyManualPending);

        return (
          <Card
            key={order.id}
            className={`order-card overflow-hidden rounded-[20px] border bg-[#111a2e] p-0 transition-colors ${
              needsInfo ? 'border-orange-500/45' : 'border-[#1f2b45]'
            }`}
          >
            <details className="group" open={autoOpen}>
              <summary className="flex cursor-pointer list-none flex-col gap-3 p-3.5 [&::-webkit-details-marker]:hidden">
                {/* Top row: photo + name/plan + price */}
                <div className="flex items-center gap-3">
                  <ProductTile name={headerName} image={firstItem.productImage} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-slate-100">
                      {headerName}
                      {itemCount > 1 && (
                        <span className="ml-1 text-xs font-normal text-slate-400">+{itemCount - 1} more</span>
                      )}
                    </p>
                    {headerVariant && <p className="mt-0.5 truncate text-xs text-[#8b9ab4]">{headerVariant}</p>}
                  </div>
                  <p className="flex-shrink-0 text-[15px] font-bold tabular-nums text-slate-50">{totalDisplay}</p>
                </div>

                {/* Bottom row: status + date + Details button */}
                <div className="flex items-center gap-2">
                  <StatusPill tone={badge.tone} label={badge.label} />
                  <span className="min-w-0 flex-1 truncate text-[11.5px] text-slate-500">{createdAt}</span>
                  <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-[#1c2a44] py-1.5 pl-3 pr-2.5 text-xs font-semibold text-sky-300 transition-colors group-open:bg-sky-900 group-open:text-sky-50">
                    <span className="group-open:hidden">Details</span>
                    <span className="hidden group-open:inline">Hide</span>
                    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180" aria-hidden>
                      <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </div>
              </summary>

              {/* ORDER DETAILS */}
              <div className="space-y-3 px-3.5 pb-3.5">
                {items.length > 0 && (
                  <div className="space-y-3">
                    {items.map((item, idx) => {
                      const qty = Number(item.quantity ?? 1);
                      const productName =
                        item.productName || item.product_name || 'Product';
                      const variantName =
                        item.variantName || item.variant_name || null;
                      const productType =
                        item.productType || item.product_type || 'INSTANT';

                      const isManual =
                        String(productType).toUpperCase() === 'MANUAL';

                      const manualInput = item.manualInput || null;
                      const credentials: any[] = Array.isArray(
                        item.credentials
                      )
                        ? item.credentials
                        : [];
                      const hasCreds = credentials.length > 0;

                      // VPN extras
                      const vpnCountry =
                        item.vpnCountry || item.vpn_country || null;
                      const vpnPlanName =
                        item.vpnPlanName || item.vpn_plan_name || null;
                      const vpnExpiresAt =
                        item.vpnExpiresAt || item.vpn_expires_at || null;
                      const vpnDataLimitBytes =
                        item.vpnDataLimitBytes ?? item.vpn_data_limit_bytes;
                      const vpnUsedBytes =
                        item.vpnUsedBytes ?? item.vpn_used_bytes ?? 0;
                      const vpnSsUri = item.vpnSsUri || item.vpn_ss_uri || null;

                      const vpnKeys: any[] = Array.isArray(item.vpnKeys)
                        ? item.vpnKeys
                        : [];

                      // Fallback: if server didn't send vpnKeys but we do have one vpnSsUri, create a single key entry
                      const allVpnKeys =
                        vpnKeys.length > 0
                          ? vpnKeys
                          : vpnSsUri
                          ? [
                              {
                                ssUri: vpnSsUri,
                                country: vpnCountry,
                                planName: vpnPlanName,
                                expiresAt: vpnExpiresAt,
                                dataLimitBytes: vpnDataLimitBytes,
                                usedBytes: vpnUsedBytes,
                              },
                            ]
                          : [];

                      const primaryKey = allVpnKeys[0] || null;

                      const isVpn =
                        allVpnKeys.length > 0 ||
                        Boolean(vpnSsUri || vpnDataLimitBytes || vpnUsedBytes);

                      // Prefer the permanent ssconf:// key (survives server changes)
                      const primarySs =
                        typeof primaryKey?.dynamicKey === 'string'
                          ? primaryKey.dynamicKey
                          : typeof primaryKey?.ssUri === 'string'
                          ? primaryKey.ssUri
                          : typeof vpnSsUri === 'string'
                          ? vpnSsUri
                          : null;

                      const shortKeyDisplay =
                        typeof primarySs === 'string'
                          ? primarySs.length > 40
                            ? primarySs.slice(0, 40) + '…'
                            : primarySs
                          : '';

                      return (
                        <div
                          key={item.id || idx}
                          className="rounded-xl bg-slate-900/80 px-3 py-2"
                        >
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-slate-100">
                              {productName}{' '}
                              {variantName && (
                                <span className="text-xs text-slate-400">
                                  · {variantName}
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {isManual && !isVpn
                                ? 'Manual delivery'
                                : 'Instant delivery'}
                              {' · '}Qty {qty}
                            </p>
                          </div>

                          {/* User submitted details (manual orders) */}
                          {isManual &&
                            !isVpn &&
                            manualInput &&
                            Object.keys(manualInput).length > 0 && (
                              <div className="mt-2 rounded-lg bg-slate-950/70 p-2 text-[11px] text-slate-300">
                                <p className="mb-1 font-semibold text-slate-200">
                                  Your submitted details
                                </p>
                                <ul className="space-y-0.5">
                                  {Object.entries(manualInput).map(
                                    ([k, v]) => {
                                      const rawValue = String(v ?? '');

                                      let display = rawValue;
                                      const lastColon =
                                        rawValue.lastIndexOf(':');
                                      if (
                                        lastColon !== -1 &&
                                        lastColon < rawValue.length - 1
                                      ) {
                                        display = rawValue
                                          .slice(lastColon + 1)
                                          .trim();
                                      }

                                      if (!display) return null;

                                      return (
                                        <li key={k}>
                                          <span className="break-all">
                                            {display}
                                          </span>
                                        </li>
                                      );
                                    }
                                  )}
                                </ul>
                              </div>
                            )}

                          {/* VPN — summary only; key lives on the key page */}
                          {isVpn && allVpnKeys.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {allVpnKeys.map((k: any, i: number) => (
                                <VpnOrderCard
                                  key={k.id || i}
                                  vpnKey={k}
                                  fallbackCountry={vpnCountry}
                                  fallbackPlan={vpnPlanName}
                                  index={allVpnKeys.length > 1 ? i + 1 : null}
                                />
                              ))}
                            </div>
                          )}

                          {/* CREDENTIALS (for instant/manual non-VPN stuff) */}
                          {!isVpn && hasCreds && (
                            (() => {
                              const isNetflix = credentials.some(
                                (c: any) => c && c.type === 'netflix_panel'
                              );
                              const isAccountPanel = credentials.some(
                                (c: any) => c && c.type === 'account_panel'
                              );
                              if (isAccountPanel) return <AccountPanelCard orderItemId={item.id} />;
                              if (credentials.some((c: any) => c && c.type === 'otp_panel')) {
                                return <ExpressOtpPanel orderItemId={item.id} />;
                              }
                              if (isNetflix) return <NetflixPanel orderItemId={item.id} />;
                              const isExpress = /express\s*vpn/i.test(String(productName));
                              const isMSub = /m[\s-]*sub/i.test(String(productName));
                              return (
                                <>
                                  <CredentialsBlock credentials={credentials} />
                                  {isMSub && <MSubGuide />}
                                  {isExpress && (
                                    <ExpressVpnGuide
                                      platform={expressPlatform(`${productName} ${variantName ?? ''}`)}
                                    />
                                  )}
                                </>
                              );
                            })()
                          )}

                          {/* PENDING MANUAL DELIVERY BOX (non VPN only) */}
                          {isManual &&
                            !isVpn &&
                            !hasCreds &&
                            statusUpper !== 'CANCELLED' &&
                            (item.fix?.request ? (
                              <FixInfoCard
                                itemId={String(item.id)}
                                request={item.fix.request}
                                manualInput={item.manualInput || null}
                                fieldLabels={item.fieldLabels || {}}
                              />
                            ) : (
                              <>
                                {item.fix?.resubmittedAt && (
                                  <p className="mt-3 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                                    ✓ Info updated · thank you!
                                  </p>
                                )}
                                <ManualOrderWaiting
                                  orderId={String(order.id)}
                                  createdAt={item.fix?.resubmittedAt || order.createdAt || order.created_at}
                                />
                              </>
                            ))}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Receipt */}
                <div className="rounded-2xl bg-[repeating-linear-gradient(90deg,#1e2a44_0_6px,transparent_6px_11px)] bg-[length:100%_1px] bg-top bg-no-repeat px-3 pt-1.5">
                  <div className="flex items-center justify-between py-1.5 text-xs text-slate-400">
                    <span>Order ID</span>
                    <span className="flex items-center gap-2 font-mono text-slate-300">
                      {shortId}
                      <CopyIdButton value={String(order.id)} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 text-xs text-slate-400">
                    <span>Ordered</span>
                    <span className="text-slate-300">{createdAt}</span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between border-t border-[#16213a] py-2 text-xs text-slate-400">
                    <span>Total</span>
                    <span className="text-[13.5px] font-bold tabular-nums text-slate-50">{totalDisplay}</span>
                  </div>
                </div>
                <p className="text-center text-[11.5px] text-slate-500">
                  ပြဿနာရှိရင်{' '}
                  <Link href="/contact" className="text-sky-300 hover:text-sky-200">
                    Support ကိုပြောပါ
                  </Link>
                </p>
              </div>
            </details>
          </Card>
        );
      })}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-1.5 pt-2">
          <PageLink page={page - 1} disabled={page <= 1} label="‹" />
          {getPageNumbers(page, totalPages).map((p, i) =>
            p === '...' ? (
              <span key={`gap-${i}`} className="px-1 text-xs text-slate-600">
                …
              </span>
            ) : (
              <PageLink key={p} page={p as number} active={p === page} label={String(p)} />
            )
          )}
          <PageLink page={page + 1} disabled={page >= totalPages} label="›" />
        </nav>
      )}

      {total > 0 && (
        <p className="pb-2 text-center text-[11px] text-slate-600">
          Page {page} of {totalPages} · {total} order{total === 1 ? '' : 's'} total
        </p>
      )}
    </div>
  );
}

/** Build a compact page list like [1, '...', 4, 5, 6, '...', 12]. */
function getPageNumbers(current: number, totalPages: number): (number | string)[] {
  const pages: (number | string)[] = [];
  const push = (n: number | string) => pages.push(n);
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) push(i);
    return pages;
  }
  push(1);
  if (current > 3) push('...');
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  for (let i = start; i <= end; i++) push(i);
  if (current < totalPages - 2) push('...');
  push(totalPages);
  return pages;
}

function PageLink({
  page,
  label,
  active,
  disabled,
}: {
  page: number;
  label: string;
  active?: boolean;
  disabled?: boolean;
}) {
  if (disabled) {
    return (
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.03] text-sm text-slate-700">
        {label}
      </span>
    );
  }
  return (
    <Link
      href={`/orders?page=${page}`}
      scroll
      className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm transition ${
        active
          ? 'bg-emerald-500 font-semibold text-slate-950'
          : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
      }`}
    >
      {label}
    </Link>
  );
}
