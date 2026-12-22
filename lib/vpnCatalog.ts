// lib/vpnCatalog.ts
//
// Countries & plans for the Outline VPN product, managed from /admin/vpn.
//
// How it fits together (unchanged data model):
//   product "outline-vpn"
//     └─ product_variants  (one row per plan the customer can buy)
//          vpn_country  = "JP" / "SG" / "US" …   ← which country the key is made in
//          vpn_plan_id  → vpn_plans (GB per month, duration_days)
//          price, is_active (hidden plans stay for old orders)
//   vpn_servers.country = "JP" … a working server makes that country in stock.
//
// Editing GB/days never changes a vpn_plans row that other variants share:
// a new plan row is made instead. Existing customer keys keep their own
// data/expiry, so nothing here touches them.
import { getServiceSupabaseClient } from '@/lib/supabase';

export const OUTLINE_SLUG = 'outline-vpn';
const GB = 1_000_000_000;

export const COUNTRIES: { code: string; name: string }[] = [
  { code: 'SG', name: 'Singapore' },
  { code: 'JP', name: 'Japan' },
  { code: 'TH', name: 'Thailand' },
  { code: 'US', name: 'USA' },
  { code: 'HK', name: 'Hong Kong' },
  { code: 'KR', name: 'South Korea' },
  { code: 'TW', name: 'Taiwan' },
  { code: 'VN', name: 'Vietnam' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'IN', name: 'India' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'AU', name: 'Australia' },
  { code: 'CA', name: 'Canada' },
  { code: 'AE', name: 'UAE' },
];

export function countryName(code: string | null | undefined): string {
  const c = String(code ?? '').toUpperCase();
  return COUNTRIES.find((x) => x.code === c)?.name ?? c;
}

export function flag(code: string | null | undefined): string {
  const c = String(code ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '🌐';
  return String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export type VpnPlanRow = {
  variantId: string;
  country: string;
  name: string;
  price: number;
  isActive: boolean;
  position: number;
  planId: string | null;
  gbPerMonth: number; // 0 = unlimited
  durationDays: number;
};

export type CountryBlock = { code: string; name: string; plans: VpnPlanRow[] };

export async function getOutlineProductId(): Promise<string | null> {
  const supabase = getServiceSupabaseClient();
  const { data } = await supabase.from('products').select('id').eq('slug', OUTLINE_SLUG).maybeSingle();
  return (data as any)?.id ?? null;
}

export function lengthLabel(days: number): string {
  if (days % 30 === 0) {
    const m = days / 30;
    return `${m} Month${m > 1 ? 's' : ''}`;
  }
  return `${days} Day${days > 1 ? 's' : ''}`;
}

export function defaultPlanName(gbPerMonth: number, days: number): string {
  const months = Math.max(1, Math.round(days / 30));
  const total = gbPerMonth > 0 ? `${Math.round(gbPerMonth * months)}GB` : 'Unlimited';
  return `${total} · ${lengthLabel(days)}`;
}

/** All Outline VPN plans grouped by country (hidden plans included). */
export async function listCountryPlans(): Promise<{ productId: string | null; countries: CountryBlock[]; unassigned: VpnPlanRow[] }> {
  const supabase = getServiceSupabaseClient();
  const productId = await getOutlineProductId();
  if (!productId) return { productId: null, countries: [], unassigned: [] };

  const { data: vrows } = await supabase
    .from('product_variants')
    .select('id,name,price,is_active,position,vpn_country,vpn_plan_id')
    .eq('product_id', productId)
    .limit(1000);
  const variants = (vrows ?? []) as any[];

  const planIds = Array.from(new Set(variants.map((v) => v.vpn_plan_id).filter(Boolean)));
  const planById: Record<string, any> = {};
  if (planIds.length) {
    const { data: prows } = await supabase
      .from('vpn_plans')
      .select('id,name,data_limit_bytes,duration_days')
      .in('id', planIds);
    for (const p of (prows ?? []) as any[]) planById[String(p.id)] = p;
  }

  const byCountry: Record<string, VpnPlanRow[]> = {};
  const unassigned: VpnPlanRow[] = [];
  for (const v of variants) {
    const plan = v.vpn_plan_id ? planById[String(v.vpn_plan_id)] : null;
    const row: VpnPlanRow = {
      variantId: String(v.id),
      country: String(v.vpn_country ?? '').toUpperCase(),
      name: String(v.name ?? ''),
      price: Number(v.price ?? 0),
      isActive: v.is_active !== false,
      position: Number(v.position ?? 0),
      planId: v.vpn_plan_id ?? null,
      gbPerMonth: plan ? Math.round(Number(plan.data_limit_bytes || 0) / GB) : 0,
      durationDays: plan ? Number(plan.duration_days || 30) : 30,
    };
    if (!row.country || !row.planId) unassigned.push(row);
    else (byCountry[row.country] ??= []).push(row);
  }

  const countries = Object.keys(byCountry)
    .sort((a, b) => countryName(a).localeCompare(countryName(b)))
    .map((code) => ({
      code,
      name: countryName(code),
      plans: byCountry[code].sort((a, b) => a.position - b.position || a.durationDays - b.durationDays || a.price - b.price),
    }));
  return { productId, countries, unassigned };
}

async function createPlanRow(name: string, gbPerMonth: number, days: number): Promise<string> {
  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase
    .from('vpn_plans')
    .insert({ name, data_limit_bytes: Math.round(Math.max(0, gbPerMonth) * GB), duration_days: Math.round(days) })
    .select('id')
    .maybeSingle();
  if (error || !(data as any)?.id) throw new Error(`Could not create plan: ${error?.message ?? 'no id'}`);
  return String((data as any).id);
}

function variantName(country: string, displayName: string) {
  // Keep the country code in the name so old pages and admin lists stay readable.
  return `${country} ${displayName}`.trim();
}

/** Add a plan for a country (creates the vpn_plans row + product variant). */
export async function addCountryPlan(input: {
  country: string;
  name?: string;
  gbPerMonth: number;
  days: number;
  price: number;
}): Promise<string | null> {
  const supabase = getServiceSupabaseClient();
  const productId = await getOutlineProductId();
  if (!productId) throw new Error('The outline-vpn product was not found.');
  const country = input.country.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new Error('Pick a country.');
  if (!(input.days >= 1)) throw new Error('Length must be at least 1 day.');
  if (!(input.price >= 0)) throw new Error('Enter a price.');
  const display = (input.name || '').trim() || defaultPlanName(input.gbPerMonth, input.days);
  const planId = await createPlanRow(display, input.gbPerMonth, input.days);

  const { data: existing } = await supabase
    .from('product_variants')
    .select('position')
    .eq('product_id', productId)
    .order('position', { ascending: false })
    .limit(1);
  const nextPos = Number(((existing ?? []) as any[])[0]?.position ?? 0) + 1;

  const { data: created, error } = await supabase
    .from('product_variants')
    .insert({
      product_id: productId,
      name: variantName(country, display),
      price: Math.round(input.price),
      is_default: false,
      is_active: true,
      position: nextPos,
      vpn_country: country,
      vpn_plan_id: planId,
    })
    .select('id')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (created as any)?.id ? String((created as any).id) : null;
}

/** Crossed-out "original price" for a plan (null = no discount). */
export async function setPlanCompareAt(variantId: string, value: number | null, price: number): Promise<void> {
  if (value !== null && value <= price) throw new Error('Original price must be higher than the price (or leave it empty).');
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase.from('product_variants').update({ compare_at_price: value }).eq('id', variantId);
  if (error) {
    throw new Error(/compare_at_price/.test(error.message) ? 'Run migration 0013_compare_at_price.sql in Supabase first.' : error.message);
  }
}

/** Original prices for plans; empty if the column isn't there yet. */
export async function planCompareAts(variantIds: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (!variantIds.length) return out;
  try {
    const supabase = getServiceSupabaseClient();
    const { data, error } = await supabase.from('product_variants').select('id,compare_at_price').in('id', variantIds);
    if (error) return out;
    for (const r of (data ?? []) as any[]) if (r.compare_at_price != null) out[String(r.id)] = Number(r.compare_at_price);
  } catch {
    /* none */
  }
  return out;
}

/** Edit a plan. GB/length changes get a fresh vpn_plans row if the old one is shared. */
export async function updateCountryPlan(input: {
  variantId: string;
  name?: string;
  gbPerMonth: number;
  days: number;
  price: number;
}): Promise<void> {
  const supabase = getServiceSupabaseClient();
  const { data: v } = await supabase
    .from('product_variants')
    .select('id,vpn_country,vpn_plan_id')
    .eq('id', input.variantId)
    .maybeSingle();
  if (!v) throw new Error('Plan not found.');
  const country = String((v as any).vpn_country ?? '').toUpperCase();
  const display = (input.name || '').trim() || defaultPlanName(input.gbPerMonth, input.days);

  let planId: string | null = (v as any).vpn_plan_id ?? null;
  let needNew = !planId;
  if (planId) {
    const { data: plan } = await supabase
      .from('vpn_plans')
      .select('id,data_limit_bytes,duration_days')
      .eq('id', planId)
      .maybeSingle();
    const sameGb = Math.round(Number((plan as any)?.data_limit_bytes || 0) / GB) === Math.round(input.gbPerMonth);
    const sameDays = Number((plan as any)?.duration_days || 0) === Math.round(input.days);
    if (!sameGb || !sameDays) {
      const { data: users } = await supabase.from('product_variants').select('id').eq('vpn_plan_id', planId).limit(5);
      const shared = ((users ?? []) as any[]).some((u) => String(u.id) !== String(input.variantId));
      if (shared) needNew = true;
      else {
        const { error } = await supabase
          .from('vpn_plans')
          .update({ name: display, data_limit_bytes: Math.round(Math.max(0, input.gbPerMonth) * GB), duration_days: Math.round(input.days) })
          .eq('id', planId);
        if (error) throw new Error(error.message);
      }
    }
  }
  if (needNew) planId = await createPlanRow(display, input.gbPerMonth, input.days);

  const { error } = await supabase
    .from('product_variants')
    .update({ name: variantName(country, display), price: Math.round(input.price), vpn_plan_id: planId })
    .eq('id', input.variantId);
  if (error) throw new Error(error.message);
}

/** Hide / show a plan on the product page (never deleted: old orders use it). */
export async function setPlanActive(variantId: string, active: boolean): Promise<void> {
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase.from('product_variants').update({ is_active: active }).eq('id', variantId);
  if (error) throw new Error(error.message);
}

/** Copy every visible plan of one country to another (prices can be edited after). */
export async function copyCountryPlans(from: string, to: string): Promise<number> {
  const supabase = getServiceSupabaseClient();
  const productId = await getOutlineProductId();
  if (!productId) throw new Error('The outline-vpn product was not found.');
  const src = from.trim().toUpperCase();
  const dst = to.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(dst)) throw new Error('Pick a country.');
  if (src === dst) throw new Error('Pick a different country.');

  const { data: rows } = await supabase
    .from('product_variants')
    .select('name,price,position,vpn_plan_id,is_active')
    .eq('product_id', productId)
    .eq('vpn_country', src)
    .limit(200);
  const list = ((rows ?? []) as any[]).filter((r) => r.is_active !== false && r.vpn_plan_id);
  if (!list.length) throw new Error(`${countryName(src)} has no visible plans to copy.`);

  const { data: maxRow } = await supabase
    .from('product_variants')
    .select('position')
    .eq('product_id', productId)
    .order('position', { ascending: false })
    .limit(1);
  let pos = Number(((maxRow ?? []) as any[])[0]?.position ?? 0);

  for (const r of list) {
    const display = String(r.name ?? '').replace(new RegExp(`^${src}\\s+`, 'i'), '');
    pos += 1;
    const { error } = await supabase.from('product_variants').insert({
      product_id: productId,
      name: variantName(dst, display),
      price: Number(r.price ?? 0),
      is_default: false,
      is_active: true,
      position: pos,
      vpn_country: dst,
      vpn_plan_id: r.vpn_plan_id,
    });
    if (error) throw new Error(error.message);
  }
  return list.length;
}

/** Customers whose current key lives on this server and whose plan is still active. */
export async function activeCustomersOnServer(serverId: string): Promise<number> {
  const supabase = getServiceSupabaseClient();
  const { data: keys } = await supabase
    .from('vpn_keys')
    .select('subscription_id')
    .eq('vpn_server_id', serverId)
    .eq('is_current', true)
    .limit(5000);
  const subIds = Array.from(new Set(((keys ?? []) as any[]).map((k) => k.subscription_id).filter(Boolean)));
  if (!subIds.length) return 0;
  let count = 0;
  for (let i = 0; i < subIds.length; i += 200) {
    const { data: subs } = await supabase
      .from('vpn_subscriptions')
      .select('id,status,expires_at')
      .in('id', subIds.slice(i, i + 200));
    count += ((subs ?? []) as any[]).filter(
      (s) => s.status === 'active' && new Date(s.expires_at).getTime() > Date.now()
    ).length;
  }
  return count;
}

/** Hide a server from the admin list. Refused while active customers are on it. */
export async function hideServer(serverId: string): Promise<void> {
  const n = await activeCustomersOnServer(serverId);
  if (n > 0) throw new Error(`${n} active customer${n > 1 ? 's are' : ' is'} still on this server — move them first.`);
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase
    .from('vpn_servers')
    .update({ hidden_at: new Date().toISOString(), is_active: false, accepting_new: false })
    .eq('id', serverId);
  if (error) {
    if (/hidden_at/.test(error.message)) throw new Error('Run supabase/migrations/0009_vpn_server_hidden.sql in Supabase first.');
    throw new Error(error.message);
  }
}

export async function unhideServer(serverId: string): Promise<void> {
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase.from('vpn_servers').update({ hidden_at: null }).eq('id', serverId);
  if (error) throw new Error(error.message);
}

/** ids of hidden servers (empty if the column doesn't exist yet). */
export async function hiddenServerIds(): Promise<Set<string>> {
  const supabase = getServiceSupabaseClient();
  const { data, error } = await supabase.from('vpn_servers').select('id,hidden_at').limit(1000);
  if (error) return new Set();
  return new Set(((data ?? []) as any[]).filter((r) => r.hidden_at).map((r) => String(r.id)));
}
