import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized: User ID required' }, { status: 401 });
    }

    const [
      { data: campaigns, error: campErr },
      { data: payments, error: payErr },
      { data: creators },
      { data: approvals },
      { data: activityLogs },
    ] = await Promise.all([
      supabase
        .from('campaigns')
        .select('id, name, client_brand, budget, status, platform, start_date, end_date, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase
        .from('payments')
        .select('id, amount, status, due_date, campaign_id, creator_id')
        .eq('user_id', userId),
      supabase
        .from('creators')
        .select('id, name, niche_category, follower_count, pricing')
        .eq('user_id', userId),
      supabase
        .from('content_approvals')
        .select('id, status, deliverable_type, created_at')
        .eq('user_id', userId),
      supabase
        .from('activity_logs')
        .select('id, campaign_id, action_type, details, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(12),
    ]);

    if (campErr || payErr) throw new Error('Failed to fetch report data');

    const campaignIds = (campaigns || []).map((c) => c.id);
    let deliverables: unknown[] = [];

    if (campaignIds.length > 0) {
      const { data: ccData } = await supabase
        .from('campaign_creators')
        .select(`
          id, status, agreed_fee, views, likes, comments, campaign_id, creator_id,
          campaigns ( id, name, budget, status ),
          creators ( id, name, pricing, niche_category, follower_count )
        `)
        .in('campaign_id', campaignIds);

      deliverables = ccData || [];
    }

    return NextResponse.json(
      {
        campaigns: campaigns || [],
        payments: payments || [],
        creators: creators || [],
        approvals: approvals || [],
        deliverables,
        activityLogs: activityLogs || [],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Reports Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
