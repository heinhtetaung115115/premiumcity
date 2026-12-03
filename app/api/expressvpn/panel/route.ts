// app/api/expressvpn/panel/route.ts
// ExpressVPN "OTP link" deliveries: returns the account email, the activation
// code we stored, and (when asked with codes=1) the newest sign-in code read
// live from the supplier link. The link itself never leaves the server.

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth';
import { getServiceSupabaseClient } from '@/lib/supabase';
import { fetchNetflixPanel, type NetflixMessage } from '@/lib/netflix';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Newest message with a code, preferring ones that are clearly from ExpressVPN. */
function pickCode(messages: NetflixMessage[]): { code: string; receivedAt: number | null } | null {
  const withCode = messages.filter((m) => m.code);
  const isExpress = (m: NetflixMessage) => /express/i.test(`${m.from ?? ''} ${m.subject ?? ''} ${m.body ?? ''}`);
  const pool = withCode.some(isExpress) ? withCode.filter(isExpress) : withCode;
  if (!pool.length) return null;
  const sorted = [...pool].sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
  return { code: String(sorted[0].code), receivedAt: sorted[0].timestamp ?? null };
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authConfig);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });

    const url = new URL(req.url);
    const orderItemId = url.searchParams.get('orderItemId') ?? '';
    const wantCode = url.searchParams.get('codes') === '1';
    if (!orderItemId) return NextResponse.json({ error: 'missing orderItemId' }, { status: 400 });

    const supabase = getServiceSupabaseClient();
    const { data: invRows } = await supabase
      .from('inventory_items')
      .select('payload')
      .eq('order_item_id', orderItemId)
      .limit(10);
    const rows = ((invRows ?? []) as any[]).filter((r) => r?.payload?.type === 'otp_panel' && r?.payload?.link);
    const payload: any = rows[rows.length - 1]?.payload;
    if (!payload) return NextResponse.json({ error: 'No sign-in link for this item.' }, { status: 404 });

    // Ownership is the security boundary.
    const { data: item } = await supabase.from('order_items').select('order_id').eq('id', orderItemId).maybeSingle();
    if (!item) return NextResponse.json({ error: 'not found' }, { status: 404 });
    const { data: order } = await supabase.from('orders').select('user_id').eq('id', (item as any).order_id).maybeSingle();
    if (!order || (order as any).user_id !== userId) return NextResponse.json({ error: 'not found' }, { status: 404 });

    const panel = await fetchNetflixPanel(String(payload.link));
    if (!panel.ok) return NextResponse.json({ error: panel.error ?? 'Unavailable right now.' }, { status: 502 });

    return NextResponse.json({
      email: (typeof payload.email === 'string' && payload.email) || panel.profile?.email || null,
      activationCode: typeof payload.activationCode === 'string' ? payload.activationCode : null,
      note: typeof payload.note === 'string' && payload.note.trim() ? payload.note : null,
      code: wantCode ? pickCode(panel.messages) : null,
      checkedAt: Date.now(),
    });
  } catch (e: any) {
    console.error('[expressvpn/panel] crashed:', e);
    return NextResponse.json({ error: 'Server error. Please try again.' }, { status: 500 });
  }
}
