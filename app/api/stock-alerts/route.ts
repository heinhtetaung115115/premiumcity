// app/api/stock-alerts/route.ts
// GET  ?productId=…  → plans this customer already asked to be notified about
// POST {variantId}   → "Notify me" for an out-of-stock plan (login required)

import { NextResponse } from 'next/server';
import { getOptionalSession } from '@/lib/session';
import { addAlert, alertsForUser } from '@/lib/stockAlerts';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const session: any = await getOptionalSession();
  const userId = session?.user?.id ? String(session.user.id) : null;
  const productId = new URL(req.url).searchParams.get('productId') || '';
  if (!userId || !productId) return NextResponse.json({ loggedIn: !!userId, variantIds: [] });
  return NextResponse.json({ loggedIn: true, email: session.user.email ?? null, variantIds: await alertsForUser(userId, productId) });
}

export async function POST(req: Request) {
  const session: any = await getOptionalSession();
  const userId = session?.user?.id ? String(session.user.id) : null;
  if (!userId) return NextResponse.json({ ok: false, error: 'login' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const variantId = String(body?.variantId ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(variantId)) return NextResponse.json({ ok: false, error: 'Invalid plan.' }, { status: 400 });

  try {
    const rl: any = await checkRateLimit({ key: userId, route: 'stock-alert', windowInSeconds: 3600, maxRequests: 30 });
    if (rl && rl.allowed === false) return NextResponse.json({ ok: false, error: 'Too many requests. Try later.' }, { status: 429 });
  } catch {
    /* rate limiter down: allow */
  }

  const r = await addAlert(userId, variantId);
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
