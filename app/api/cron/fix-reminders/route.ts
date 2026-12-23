// app/api/cron/fix-reminders/route.ts
// Hourly: one reminder email to customers who haven't fixed their order details after 24 h.
import { NextResponse } from 'next/server';
import { sendFixReminders } from '@/lib/fixInfo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET || '';
  if (cronSecret && (req.headers.get('authorization') || '') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const sent = await sendFixReminders().catch(() => 0);
  return NextResponse.json({ ok: true, sent });
}
