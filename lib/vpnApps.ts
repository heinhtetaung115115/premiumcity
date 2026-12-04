// lib/vpnApps.ts
// "Works in these apps" list for the Outline VPN product page, edited in /admin/vpn.

import { getServiceSupabaseClient } from './supabase';

export type VpnApp = {
  id: string;
  name: string;
  platforms: string | null;
  logo_url: string | null;
  position: number;
  is_active: boolean;
};

// Shown until migration 0012 is run (and if the table can't be read).
export const DEFAULT_VPN_APPS: VpnApp[] = [
  ['Outline', 'Phone · PC'],
  ['Hiddify', 'Phone · PC'],
  ['V2Box', 'iPhone · Mac'],
  ['Streisand', 'iPhone'],
  ['Shadowrocket', 'iPhone'],
  ['v2rayNG', 'Android'],
  ['NekoBox', 'Android'],
].map(([name, platforms], i) => ({
  id: `default-${i}`,
  name,
  platforms,
  logo_url: null,
  position: i + 1,
  is_active: true,
}));

const COLS = 'id,name,platforms,logo_url,position,is_active';

export async function listVpnApps(opts: { all?: boolean } = {}): Promise<{ apps: VpnApp[]; ready: boolean }> {
  try {
    const supabase = getServiceSupabaseClient();
    let q = supabase.from('vpn_apps').select(COLS).order('position', { ascending: true }).limit(50);
    if (!opts.all) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) return { apps: opts.all ? [] : DEFAULT_VPN_APPS, ready: false };
    return { apps: (data ?? []) as VpnApp[], ready: true };
  } catch {
    return { apps: opts.all ? [] : DEFAULT_VPN_APPS, ready: false };
  }
}

/** Only https picture links (or our own /path) are allowed. */
export function cleanLogoUrl(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!s) return null;
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}
