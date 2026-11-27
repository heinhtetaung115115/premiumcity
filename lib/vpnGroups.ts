// lib/vpnGroups.ts
// Business groups: one partner company gets many keys (e.g. 60 staff keys),
// one private link that lists them all, and renews them all together.
// Each key is a normal Viber/Telegram-style plan with group_id set, so the
// usual servers, moves and daily maintenance all work the same way.

import { getServiceSupabaseClient } from './supabase';
import {
  createSubscription,
  dynamicKeyFor,
  getSubscriptionById,
  isExpired,
  keyLabel,
  newCode,
  rotateKey,
  siteUrl,
  statusPageUrl,
  subscriptionLinkFor,
} from './vpn';

const DAY_MS = 24 * 60 * 60 * 1000;
const GB = 1_000_000_000;

export type VpnGroup = {
  id: string;
  code: string;
  name: string;
  contact: string | null;
  country: string | null;
  size: number;
  data_limit_bytes: number;
  expires_at: string;
  created_at: string;
};

export type GroupKeyView = {
  id: string;
  code: string;
  label: string;
  active: boolean;
  expiresAt: string;
  usedBytes: number;
  limitBytes: number;
  dynamicKey: string;
  hiddifyLink: string;
  statusUrl: string;
};

const GROUP_COLS = 'id,code,name,contact,country,size,data_limit_bytes,expires_at,created_at';
const MIGRATION_HINT = 'Run supabase/migrations/0010_vpn_groups.sql in Supabase first.';

export function groupLinkFor(code: string): string {
  return `${siteUrl()}/vpn/team/${code}`;
}

function cleanName(v: string): string {
  return v.replace(/[·|#]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function planNameFor(limitBytes: number): string {
  return `${limitBytes > 0 ? `${Math.round(limitBytes / GB)}GB` : 'Unlimited'} · 1 month`;
}

export async function listGroups(): Promise<{ groups: VpnGroup[]; ready: boolean }> {
  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase.from('vpn_groups').select(GROUP_COLS).order('created_at', { ascending: false }).limit(200);
  if (error) return { groups: [], ready: false };
  return { groups: (data ?? []) as VpnGroup[], ready: true };
}

export async function getGroupByCode(code: string): Promise<VpnGroup | null> {
  if (!/^[A-Za-z0-9]{6,32}$/.test(code)) return null;
  const supabase = getServiceSupabaseClient();
  const { data } = await supabase.from('vpn_groups').select(GROUP_COLS).eq('code', code).maybeSingle();
  return (data as VpnGroup) ?? null;
}

async function getGroup(id: string): Promise<VpnGroup | null> {
  const supabase = getServiceSupabaseClient();
  const { data } = await supabase.from('vpn_groups').select(GROUP_COLS).eq('id', id).maybeSingle();
  return (data as VpnGroup) ?? null;
}

/** Plans in the group (any status except revoked), oldest first. */
async function groupSubs(groupId: string): Promise<any[]> {
  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase
    .from('vpn_subscriptions')
    .select('id,code,source,customer_note,expires_at,status,data_limit_bytes,period_used_prior_bytes,created_at')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true })
    .limit(1000);
  if (error) throw new Error(error.message);
  return ((data ?? []) as any[]).filter((s) => s.status !== 'revoked');
}

/** Ids of every plan that belongs to a group (empty if groups aren't set up yet). */
export async function groupedSubscriptionIds(): Promise<Set<string>> {
  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase.from('vpn_subscriptions').select('id,group_id').limit(10000);
  if (error) return new Set();
  return new Set(((data ?? []) as any[]).filter((r) => r.group_id).map((r) => String(r.id)));
}

/** Per group: keys, and how many still need renewing to the group's end date. */
export async function groupKeyStats(groups: VpnGroup[]): Promise<Record<string, { total: number; behind: number }>> {
  const out: Record<string, { total: number; behind: number }> = {};
  if (!groups.length) return out;
  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase
    .from('vpn_subscriptions')
    .select('group_id,status,expires_at')
    .in('group_id', groups.map((g) => g.id))
    .limit(10000);
  if (error) return out;
  const expById = Object.fromEntries(groups.map((g) => [g.id, new Date(g.expires_at).getTime()]));
  for (const r of (data ?? []) as any[]) {
    if (!r.group_id || r.status === 'revoked') continue;
    const row = (out[r.group_id] ??= { total: 0, behind: 0 });
    row.total++;
    if (new Date(r.expires_at).getTime() < expById[r.group_id] - 60_000) row.behind++;
  }
  return out;
}

export async function createGroup(input: {
  name: string;
  contact?: string | null;
  country: string;
  size: number;
  gbPerKey: number;
  days: number;
}): Promise<VpnGroup> {
  const name = cleanName(input.name);
  if (!name) throw new Error('Enter the company name.');
  if (/\d{5,}/.test(name)) throw new Error('Put phone numbers in Contact, not in the name.');
  const size = Math.floor(input.size);
  if (!(size >= 1 && size <= 300)) throw new Error('Number of keys must be 1–300.');
  const days = Math.floor(input.days);
  if (!(days >= 1 && days <= 730)) throw new Error('Length must be 1–730 days.');
  if (!(input.gbPerKey >= 0)) throw new Error('GB must be 0 (unlimited) or more.');

  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase
    .from('vpn_groups')
    .insert({
      code: newCode(),
      name,
      contact: (input.contact || '').trim() || null,
      country: input.country.toUpperCase(),
      size,
      data_limit_bytes: Math.round(input.gbPerKey * GB),
      expires_at: new Date(Date.now() + days * DAY_MS).toISOString(),
    })
    .select(GROUP_COLS)
    .single();
  if (error || !data) {
    if (error && /vpn_groups/.test(error.message)) throw new Error(MIGRATION_HINT);
    throw new Error(error?.message ?? 'Could not create group.');
  }
  return data as VpnGroup;
}

/**
 * Create the group's missing keys (numbered "Company 01", "Company 02"…).
 * Stops before the time budget and reports what's left, so it's safe to press again.
 */
export async function fillGroup(
  groupId: string,
  budgetMs = 230_000
): Promise<{ created: number; remaining: number; errors: string[] }> {
  const started = Date.now();
  const group = await getGroup(groupId);
  if (!group) throw new Error('Group not found.');
  const supabase = getServiceSupabaseClient();
  const subs = await groupSubs(group.id);
  const width = Math.max(2, String(group.size).length);
  const usedNumbers = new Set(
    subs.map((s) => Number(String(s.customer_note || '').match(/(\d+)\s*(?:·|$)/)?.[1] ?? 0)).filter(Boolean)
  );

  const out = { created: 0, remaining: 0, errors: [] as string[] };
  let missing = group.size - subs.length;
  let n = 1;
  const exp = new Date(group.expires_at).getTime();
  const days = Math.max(1, Math.ceil((exp - Date.now()) / DAY_MS));

  while (missing > 0) {
    if (Date.now() - started > budgetMs) break;
    while (usedNumbers.has(n)) n++;
    const label = `${group.name} ${pad(n, width)}`;
    try {
      const sub = await createSubscription({
        source: 'manual',
        customerNote: `${label} · group ${group.name}`,
        country: group.country,
        planName: planNameFor(Number(group.data_limit_bytes)),
        dataLimitBytes: Number(group.data_limit_bytes),
        durationDays: days,
        wholePlanData: true,
      });
      // Line the key up with the group's end date and link it to the group.
      const { error } = await supabase
        .from('vpn_subscriptions')
        .update({ group_id: group.id, expires_at: group.expires_at, period_days: days })
        .eq('id', sub.id);
      if (error) throw new Error(error.message);
      await supabase.from('vpn_keys').update({ expires_at: group.expires_at }).eq('subscription_id', sub.id).eq('is_current', true);
      usedNumbers.add(n);
      out.created++;
      missing--;
    } catch (e: any) {
      if (out.errors.length < 3) out.errors.push(`${label}: ${e?.message ?? e}`);
      break; // usually "no server" — no point trying 60 more times
    }
  }
  out.remaining = Math.max(0, missing);
  return out;
}

/**
 * Renew every key in the group to the group's next end date, with fresh data
 * for the new month. The key codes stay the same, so staff keep their keys.
 * Safe to press again: keys already at the new date are skipped.
 */
export async function renewGroup(
  groupId: string,
  days: number,
  opts: { continueOnly?: boolean } = {},
  budgetMs = 230_000
): Promise<{ renewed: number; remaining: number; failed: number; errors: string[]; expiresAt: string }> {
  const started = Date.now();
  let group = await getGroup(groupId);
  if (!group) throw new Error('Group not found.');
  const supabase = getServiceSupabaseClient();

  // Move the group's end date first, unless we're finishing an earlier renewal.
  if (!opts.continueOnly) {
    const d = Math.floor(days);
    if (!(d >= 1 && d <= 365)) throw new Error('Days must be 1–365.');
    const base = Math.max(Date.now(), new Date(group.expires_at).getTime());
    const newExp = new Date(base + d * DAY_MS).toISOString();
    const { error } = await supabase.from('vpn_groups').update({ expires_at: newExp }).eq('id', group.id);
    if (error) throw new Error(error.message);
    group = { ...group, expires_at: newExp };
  }

  const target = new Date(group.expires_at).getTime();
  const subs = await groupSubs(group.id);
  const out = { renewed: 0, remaining: 0, failed: 0, errors: [] as string[], expiresAt: group.expires_at };

  for (const s of subs) {
    if (new Date(s.expires_at).getTime() >= target - 60_000) continue; // already done
    if (Date.now() - started > budgetMs) {
      out.remaining++;
      continue;
    }
    try {
      const sub = await getSubscriptionById(s.id);
      if (!sub) continue;
      const nowIso = new Date().toISOString();
      const wasExpired = isExpired(sub);
      // New end date + one data period that lasts until it.
      await supabase
        .from('vpn_subscriptions')
        .update({
          expires_at: group.expires_at,
          period_days: Math.max(1, Math.ceil((target - Date.now()) / DAY_MS)),
        })
        .eq('id', sub.id);
      // Fresh key with full data (the permanent key / Hiddify link follow it).
      const res = await rotateKey(sub.id, {
        reason: wasExpired ? 'reactivate' : 'new_period',
        newPeriodStart: nowIso,
      });
      if (!res.ok) {
        // Put the old date back so pressing again retries this key.
        await supabase.from('vpn_subscriptions').update({ expires_at: s.expires_at }).eq('id', sub.id);
        throw new Error(res.error || 'could not renew');
      }
      await supabase.from('vpn_keys').update({ expires_at: group.expires_at }).eq('subscription_id', sub.id).eq('is_current', true);
      out.renewed++;
    } catch (e: any) {
      out.failed++;
      if (out.errors.length < 3) out.errors.push(`${String(s.customer_note || s.code).split('·')[0].trim()}: ${e?.message ?? e}`);
    }
  }
  return out;
}

/** Keys + usage for the partner's page (stored usage only, so it loads fast). */
export async function groupView(group: VpnGroup): Promise<GroupKeyView[]> {
  const supabase = getServiceSupabaseClient();
  const subs = await groupSubs(group.id);
  const ids = subs.map((s) => s.id);
  const usedBySub: Record<string, number> = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await supabase
      .from('vpn_keys')
      .select('subscription_id,used_bytes')
      .in('subscription_id', ids.slice(i, i + 200))
      .eq('is_current', true);
    for (const k of (data ?? []) as any[]) usedBySub[k.subscription_id] = Number(k.used_bytes) || 0;
  }
  return subs.map((s) => {
    const label = keyLabel(s, null);
    const active = !isExpired(s);
    return {
      id: s.id,
      code: s.code,
      label,
      active,
      expiresAt: s.expires_at,
      usedBytes: (Number(s.period_used_prior_bytes) || 0) + (usedBySub[s.id] ?? 0),
      limitBytes: Number(s.data_limit_bytes) || 0,
      dynamicKey: dynamicKeyFor(s.code, label),
      hiddifyLink: subscriptionLinkFor(s.code, label),
      statusUrl: statusPageUrl(s.code),
    };
  });
}
