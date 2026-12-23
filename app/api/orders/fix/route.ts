// app/api/orders/fix/route.ts
// Customer resubmits the details the admin asked them to fix.
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth';
import { submitFix } from '@/lib/fixInfo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const session = await getServerSession(authConfig);
  const userId = (session?.user as any)?.id;
  if (!userId) return NextResponse.json({ ok: false, error: 'Please log in again.' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const itemId = String(body?.itemId ?? '');
  const values = body?.values && typeof body.values === 'object' ? (body.values as Record<string, string>) : {};
  if (!itemId) return NextResponse.json({ ok: false, error: 'Missing order item.' }, { status: 400 });
  try {
    await submitFix({ itemId, userId: String(userId), values });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? 'Could not save.' }, { status: 400 });
  }
}
