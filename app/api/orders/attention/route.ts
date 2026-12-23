// app/api/orders/attention/route.ts
// How many of the customer's orders need them to fix their details (red dot on Orders).
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authConfig } from '@/lib/auth';
import { getServiceSupabaseClient } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getServerSession(authConfig);
  const userId = (session?.user as any)?.id;
  if (!userId) return NextResponse.json({ count: 0 });
  try {
    const supabase = getServiceSupabaseClient();
    const { data: orders } = await supabase
      .from('orders')
      .select('id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    const ids = ((orders ?? []) as any[]).map((o) => o.id);
    if (!ids.length) return NextResponse.json({ count: 0 });
    const { data, error } = await supabase
      .from('order_items')
      .select('id')
      .in('order_id', ids)
      .or('fix_request.not.is.null');
    if (error) return NextResponse.json({ count: 0 });
    return NextResponse.json({ count: ((data ?? []) as any[]).length });
  } catch {
    return NextResponse.json({ count: 0 });
  }
}
