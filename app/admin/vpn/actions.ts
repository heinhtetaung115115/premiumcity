'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/session';
import { getServiceSupabaseClient } from '@/lib/supabase';
import { outlinePing } from '@/lib/outline';
import {
  convertAllToWholePlan,
  createSubscription,
  dynamicKeyFor,
  extendSubscription,
  moveAllCustomers,
  revokeSubscription,
  rotateKey,
  setSubscriptionExpiry,
  setVpnCountryStock,
  statusPageUrl,
  keyLabel,
} from '@/lib/vpn';
import {
  addCountryPlan,
  copyCountryPlans,
  countryName,
  hideServer,
  setPlanActive,
  unhideServer,
  updateCountryPlan,
  setPlanCompareAt,
} from '@/lib/vpnCatalog';
import { createGroup, fillGroup, renewGroup } from '@/lib/vpnGroups';
import { cleanLogoUrl, listVpnApps } from '@/lib/vpnApps';

type Result = { ok: boolean; error?: string; message?: string; link?: string; key?: string };

const GB = 1_000_000_000;

export async function addServerAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const name = String(formData.get('name') ?? '').trim();
  const country = String(formData.get('country') ?? '').trim().toUpperCase();
  const apiUrl = String(formData.get('apiUrl') ?? '').trim().replace(/\/+$/, '');
  const paidUntil = String(formData.get('paidUntil') ?? '').trim();

  if (!name || !country || !apiUrl) return { ok: false, error: 'Name, country and API URL are required.' };
  if (!/^https:\/\//i.test(apiUrl)) return { ok: false, error: 'API URL must start with https:// (copy it from Outline Manager).' };

  const alive = await outlinePing(apiUrl);
  if (!alive) {
    return { ok: false, error: 'Could not reach this Outline server. Check the API URL and that the server is running.' };
  }

  const supabase = getServiceSupabaseClient();
  const isBackup = formData.get('isBackup') === 'on';
  const { error } = await supabase.from('vpn_servers').insert({
    name,
    country,
    api_url: apiUrl,
    paid_until: paidUntil || null,
    is_active: true,
    accepting_new: !isBackup,
    is_backup: isBackup,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/vpn');
  return { ok: true, message: `Server ${name} added.` };
}

export async function updateServerAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('serverId') ?? '');
  if (!id) return { ok: false, error: 'Missing server.' };
  const patch: Record<string, unknown> = {};
  if (formData.has('paidUntil')) patch.paid_until = String(formData.get('paidUntil') || '') || null;
  if (formData.has('acceptingNew')) patch.accepting_new = formData.get('acceptingNew') === 'true';
  if (formData.has('isActive')) patch.is_active = formData.get('isActive') === 'true';
  if (formData.has('isBackup')) {
    const backup = formData.get('isBackup') === 'true';
    patch.is_backup = backup;
    patch.accepting_new = !backup; // backups stay empty until a failover
  }
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase.from('vpn_servers').update(patch).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/vpn');
  return { ok: true };
}

export async function moveAllAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const from = String(formData.get('fromServerId') ?? '');
  const to = String(formData.get('toServerId') ?? '');
  if (!from || !to) return { ok: false, error: 'Pick the server to move to.' };
  try {
    const r = await moveAllCustomers(from, to);
    revalidatePath('/admin/vpn');
    const parts = [`Moved ${r.moved}.`];
    if (r.failed) parts.push(`Failed ${r.failed}: ${r.errors.join(' | ')}`);
    if (r.remaining > 0) parts.push(`${r.remaining} left — press Move again to continue.`);
    if (!r.failed && r.remaining === 0) parts.push('Done. Old server switched off.');
    return { ok: r.failed === 0, message: parts.join(' ') };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Move failed.' };
  }
}

/** Change the customer name on a Viber/Telegram key (the name shown in Outline / Hiddify). */
export async function renameKeyAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('subscriptionId') ?? '').trim();
  const name = String(formData.get('customerName') ?? '').replace(/[·|#]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 32);
  if (!id || !name) return { ok: false, error: 'Enter a name.' };
  if (/\d{5,}/.test(name)) return { ok: false, error: 'Use a name, not a phone number.' };
  const supabase = getServiceSupabaseClient();
  const { data: sub } = await supabase.from('vpn_subscriptions').select('id,source,customer_note').eq('id', id).maybeSingle();
  if (!sub) return { ok: false, error: 'Key not found.' };
  if ((sub as any).source !== 'manual') return { ok: false, error: 'Website keys use the customer account name.' };
  const parts = String((sub as any).customer_note || '').split(/\s*[·|]\s*/).filter(Boolean);
  // Keep the old text as the contact part if it wasn't a name (e.g. "Viber 09xxx").
  const rest = parts.length > 1 || /\d{5,}/.test(parts[0] || '') ? parts.slice(/\d{5,}/.test(parts[0] || '') ? 0 : 1) : [];
  const note = [name, ...rest].join(' · ');
  const { error } = await supabase.from('vpn_subscriptions').update({ customer_note: note }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/admin/vpn');
  return { ok: true, message: `Name set to ${name}. Hiddify updates by itself; Outline shows it when the key is added again.` };
}

export async function createManualKeyAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const customerName = String(formData.get('customerName') ?? '').replace(/[·|#]/g, ' ').replace(/\s+/g, ' ').trim();
  const contact = String(formData.get('note') ?? '').trim();
  const note = contact ? `${customerName} · ${contact}` : customerName;
  const country = String(formData.get('country') ?? '').trim().toUpperCase() || null;
  const serverId = String(formData.get('serverId') ?? '').trim() || null;
  const dataGb = Number(formData.get('dataGb') ?? 0);
  const length = Number(formData.get('length') ?? 1);
  const unit = String(formData.get('unit') ?? 'months') === 'days' ? 'days' : 'months';
  const planName = String(formData.get('planName') ?? '').trim();

  if (!customerName) return { ok: false, error: 'Enter the customer name — it is the key name in Outline / Hiddify.' };
  if (/\d{5,}/.test(customerName)) return { ok: false, error: 'Put the phone number in Contact, not in Customer name.' };
  if (!Number.isFinite(length) || length < 1 || !Number.isInteger(length)) {
    return { ok: false, error: `Enter a whole number of ${unit}.` };
  }
  const durationDays = unit === 'days' ? length : length * 30;
  if (durationDays > 730) return { ok: false, error: 'Maximum is 730 days (24 months).' };
  if (!Number.isFinite(dataGb) || dataGb < 0) return { ok: false, error: 'Data must be 0 (unlimited) or more.' };

  const lengthLabel = `${length} ${unit === 'days' ? 'day' : 'month'}${length > 1 ? 's' : ''}`;

  try {
    const sub = await createSubscription({
      source: 'manual',
      customerNote: note,
      country,
      serverId,
      planName: planName || `${dataGb > 0 ? `${dataGb}GB` : 'Unlimited'} · ${lengthLabel}`,
      dataLimitBytes: Math.round(dataGb * GB),
      durationDays,
      wholePlanData: true, // e.g. 600GB for the whole 3 months, no monthly reset
    });
    revalidatePath('/admin/vpn');
    return { ok: true, link: statusPageUrl(sub.code), key: dynamicKeyFor(sub.code, keyLabel(sub, null)) };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Could not create key.' };
  }
}

export async function adminReplaceKeyAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('subscriptionId') ?? '');
  const target = String(formData.get('targetServerId') ?? '') || null;
  const res = await rotateKey(id, { reason: 'admin', targetServerId: target });
  revalidatePath('/admin/vpn');
  return res.ok ? { ok: true, message: `New key on ${res.serverName ?? 'server'}.` } : { ok: false, error: res.error };
}

function fmtYangonDate(iso: string) {
  const d = new Date(new Date(iso).getTime() + 6.5 * 3600_000);
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  return `${d.getUTCDate()} ${m} ${d.getUTCFullYear()}`;
}

/** +days / -days. Adding to an ended plan counts from today; removing counts from the current end date. */
export async function extendAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('subscriptionId') ?? '');
  const days = Number(formData.get('days') ?? 0);
  if (!id || !Number.isFinite(days) || days === 0 || Math.abs(days) > 730) {
    return { ok: false, error: 'Enter days (e.g. 30 or -1).' };
  }
  let res;
  if (days > 0) {
    res = await extendSubscription(id, days);
  } else {
    const supabase = getServiceSupabaseClient();
    const { data } = await supabase.from('vpn_subscriptions').select('expires_at').eq('id', id).maybeSingle();
    if (!data) return { ok: false, error: 'Plan not found.' };
    const next = new Date(new Date((data as any).expires_at).getTime() + days * 86_400_000).toISOString();
    res = await setSubscriptionExpiry(id, next);
  }
  revalidatePath('/admin/vpn');
  return res.ok
    ? { ok: true, message: `${days > 0 ? 'Added' : 'Removed'} ${Math.abs(days)} day${Math.abs(days) > 1 ? 's' : ''} · now ends ${fmtYangonDate(res.expiresAt!)}.` }
    : { ok: false, error: res.error };
}

/** Set an exact end date (end of that day, Myanmar time). Can also shorten. */
export async function setExpiryDateAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('subscriptionId') ?? '');
  const date = String(formData.get('date') ?? '').trim();
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Pick a date.' };
  // 23:59 Yangon (UTC+06:30) = 17:29 UTC the same day
  const iso = new Date(`${date}T17:29:00.000Z`).toISOString();
  const res = await setSubscriptionExpiry(id, iso);
  revalidatePath('/admin/vpn');
  return res.ok ? { ok: true, message: `Now ends ${fmtYangonDate(res.expiresAt!)}.` } : { ok: false, error: res.error };
}

export async function revokeAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('subscriptionId') ?? '');
  if (!id) return { ok: false, error: 'Missing plan.' };
  await revokeSubscription(id);
  revalidatePath('/admin/vpn');
  return { ok: true, message: 'Revoked. Key deleted.' };
}

export async function setVpnStockAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const country = String(formData.get('country') ?? '').trim().toUpperCase();
  const inStock = formData.get('inStock') === 'true';
  if (!country) return { ok: false, error: 'Missing country.' };
  try {
    await setVpnCountryStock(country, inStock);
  } catch (e: any) {
    return {
      ok: false,
      error: `${e?.message ?? 'Failed'} — run supabase/migrations/0004_vpn_country_stock.sql in Supabase.`,
    };
  }
  revalidatePath('/admin');
  revalidatePath('/admin/vpn');
  revalidatePath('/product/outline-vpn');
  revalidatePath('/');
  return { ok: true };
}

export async function convertOldPlansAction(): Promise<Result> {
  await requireAdmin();
  try {
    const r = await convertAllToWholePlan();
    revalidatePath('/admin/vpn');
    const parts = [`Switched ${r.converted} plan${r.converted === 1 ? '' : 's'}.`];
    if (r.renewed) parts.push(`${r.renewed} had a missing key on the server and got a fresh key (ssconf/Hiddify links update by themselves).`);
    if (r.failed) parts.push(`Failed ${r.failed}: ${r.errors.join(' | ')}`);
    if (r.remaining) parts.push(`${r.remaining} left — press again.`);
    return { ok: r.failed === 0, message: parts.join(' '), error: parts.join(' ') };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed.' };
  }
}

// ── Countries & plans (Outline VPN product) ───────────────

function planFields(formData: FormData) {
  const gb = Number(formData.get('gbPerMonth') ?? 0);
  const length = Number(formData.get('length') ?? 1);
  const unit = String(formData.get('unit') ?? 'months') === 'days' ? 'days' : 'months';
  const price = Number(String(formData.get('price') ?? '').replace(/[^\d.]/g, ''));
  const name = String(formData.get('name') ?? '').trim();
  if (!Number.isFinite(gb) || gb < 0) throw new Error('GB per month must be 0 (unlimited) or more.');
  if (!Number.isInteger(length) || length < 1) throw new Error(`Enter a whole number of ${unit}.`);
  if (!Number.isFinite(price) || price <= 0) throw new Error('Enter a price.');
  const days = unit === 'days' ? length : length * 30;
  if (days > 730) throw new Error('Maximum is 24 months.');
  const rawCmp = String(formData.get('compareAtPrice') ?? '').replace(/[^\d.]/g, '');
  const compareAt = rawCmp ? Number(rawCmp) : null;
  if (compareAt !== null && !Number.isFinite(compareAt)) throw new Error('Original price must be a number.');
  return { gbPerMonth: gb, days, price, name, compareAt };
}

function refreshVpnPages() {
  revalidatePath('/admin/vpn');
  revalidatePath('/product/outline-vpn');
  revalidatePath('/');
}

export async function addPlanAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  try {
    const country = String(formData.get('country') ?? '').trim().toUpperCase();
    const f = planFields(formData);
    const newId = await addCountryPlan({ country, ...f });
    if (newId && f.compareAt !== null) await setPlanCompareAt(newId, f.compareAt, f.price);
    refreshVpnPages();
    return { ok: true, message: `Plan added to ${countryName(country)}.` };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed.' };
  }
}

export async function updatePlanAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  try {
    const variantId = String(formData.get('variantId') ?? '');
    const f = planFields(formData);
    await updateCountryPlan({ variantId, ...f });
    if (formData.has('compareAtPrice')) await setPlanCompareAt(variantId, f.compareAt, f.price);
    refreshVpnPages();
    return { ok: true, message: 'Plan saved. Existing customers keep their current plan.' };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed.' };
  }
}

export async function togglePlanAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  try {
    const variantId = String(formData.get('variantId') ?? '');
    const active = String(formData.get('active') ?? '') === 'true';
    await setPlanActive(variantId, active);
    refreshVpnPages();
    return { ok: true, message: active ? 'Plan is visible again.' : 'Plan hidden from the product page.' };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed.' };
  }
}

export async function copyPlansAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  try {
    const from = String(formData.get('from') ?? '');
    const to = String(formData.get('to') ?? '');
    const n = await copyCountryPlans(from, to);
    refreshVpnPages();
    return { ok: true, message: `Copied ${n} plan${n > 1 ? 's' : ''} to ${countryName(to)}. Adjust prices if needed.` };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed.' };
  }
}

export async function hideServerAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  try {
    await hideServer(String(formData.get('serverId') ?? ''));
    refreshVpnPages();
    return { ok: true, message: 'Server hidden.' };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed.' };
  }
}

export async function unhideServerAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  try {
    await unhideServer(String(formData.get('serverId') ?? ''));
    refreshVpnPages();
    return { ok: true, message: 'Server shown again (still switched off — turn it on if needed).' };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed.' };
  }
}

// ── Business groups ─────────────────────────────────────

function groupResultText(created: number, remaining: number, errors: string[]): Result {
  if (remaining > 0) {
    return {
      ok: created > 0,
      error: created > 0 ? undefined : errors[0] || 'Could not create keys.',
      message: `${created} key${created === 1 ? '' : 's'} created, ${remaining} left — press "Create the rest".${errors.length ? ` (${errors[0]})` : ''}`,
    };
  }
  return { ok: true, message: `${created} key${created === 1 ? '' : 's'} created. Send the partner his group link.` };
}

export async function createGroupAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const length = Number(formData.get('length') ?? 1);
  const unit = String(formData.get('unit') ?? 'months') === 'days' ? 'days' : 'months';
  if (!Number.isInteger(length) || length < 1) return { ok: false, error: 'Enter a whole number for the length.' };
  try {
    const group = await createGroup({
      name: String(formData.get('name') ?? ''),
      contact: String(formData.get('contact') ?? ''),
      country: String(formData.get('country') ?? '').trim(),
      size: Number(formData.get('size') ?? 0),
      gbPerKey: Number(formData.get('gbPerKey') ?? 0),
      days: unit === 'days' ? length : length * 30,
    });
    const r = await fillGroup(group.id);
    revalidatePath('/admin/vpn');
    return groupResultText(r.created, r.remaining, r.errors);
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Could not create group.' };
  }
}

export async function fillGroupAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  try {
    const r = await fillGroup(String(formData.get('groupId') ?? ''));
    revalidatePath('/admin/vpn');
    return groupResultText(r.created, r.remaining, r.errors);
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Could not create keys.' };
  }
}

export async function renewGroupAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const continueOnly = formData.get('continueOnly') === 'true';
  try {
    const r = await renewGroup(String(formData.get('groupId') ?? ''), Number(formData.get('days') ?? 30), { continueOnly });
    revalidatePath('/admin/vpn');
    const left = r.remaining + r.failed;
    if (left > 0) {
      return {
        ok: r.renewed > 0,
        error: r.renewed > 0 ? undefined : r.errors[0] || 'Could not renew.',
        message: `${r.renewed} renewed, ${left} left — press "Finish renewing".${r.errors.length ? ` (${r.errors[0]})` : ''}`,
      };
    }
    return { ok: true, message: `All keys renewed until ${new Date(r.expiresAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Yangon' })} with fresh data.` };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Could not renew.' };
  }
}

// ── "Works in these apps" list ──────────────────────────

function appFields(formData: FormData): { name: string; platforms: string | null; logo_url: string | null } | string {
  const name = String(formData.get('name') ?? '').trim().slice(0, 40);
  const platforms = String(formData.get('platforms') ?? '').trim().slice(0, 40) || null;
  const rawLogo = String(formData.get('logoUrl') ?? '').trim();
  const logo_url = cleanLogoUrl(rawLogo);
  if (!name) return 'Enter the app name.';
  if (rawLogo && !logo_url) return 'Logo link must start with https://';
  return { name, platforms, logo_url };
}

function refreshApps() {
  revalidatePath('/admin/vpn');
  revalidatePath('/product/outline-vpn');
}

export async function addVpnAppAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const f = appFields(formData);
  if (typeof f === 'string') return { ok: false, error: f };
  const supabase = getServiceSupabaseClient();
  const { apps } = await listVpnApps({ all: true });
  const position = apps.reduce((m, a) => Math.max(m, a.position), 0) + 1;
  const { error } = await supabase.from('vpn_apps').insert({ ...f, position, is_active: true });
  if (error) return { ok: false, error: /vpn_apps/.test(error.message) ? 'Run migration 0012_vpn_apps.sql first.' : error.message };
  refreshApps();
  return { ok: true, message: `${f.name} added.` };
}

export async function updateVpnAppAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const f = appFields(formData);
  if (typeof f === 'string') return { ok: false, error: f };
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase.from('vpn_apps').update(f).eq('id', id);
  if (error) return { ok: false, error: error.message };
  refreshApps();
  return { ok: true, message: 'Saved.' };
}

export async function toggleVpnAppAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const active = String(formData.get('active') ?? '') === 'true';
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase.from('vpn_apps').update({ is_active: active }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  refreshApps();
  return { ok: true };
}

export async function moveVpnAppAction(formData: FormData): Promise<Result> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const dir = String(formData.get('dir') ?? '') === 'up' ? -1 : 1;
  const { apps } = await listVpnApps({ all: true });
  const i = apps.findIndex((a) => a.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= apps.length) return { ok: true };
  const supabase = getServiceSupabaseClient();
  // Renumber everyone so positions are always clean, then swap the two.
  const order = apps.map((a) => a.id);
  [order[i], order[j]] = [order[j], order[i]];
  for (let k = 0; k < order.length; k++) {
    await supabase.from('vpn_apps').update({ position: k + 1 }).eq('id', order[k]);
  }
  refreshApps();
  return { ok: true };
}
