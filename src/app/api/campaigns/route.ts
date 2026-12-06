import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';

// GET: Fetch campaigns (single by ID with pipeline summary, or all for the user)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const id = searchParams.get('id');

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized: User ID required' }, { status: 401 });
    }

    if (id) {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .single();

      if (error) throw error;
      return NextResponse.json({ campaign: data }, { status: 200 });
    }

    const { data: campaigns, error } = await supabase
      .from('campaigns')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Also fetch lightweight pipeline & payment summaries per campaign for richer cards/tables
    const campaignIds = (campaigns || []).map((c) => c.id);
    const creatorCounts: Record<string, { total: number; completed: number; committed: number }> = {};
    const spendByCampaign: Record<string, { paid: number; pending: number }> = {};

    if (campaignIds.length > 0) {
      const [{ data: ccRows }, { data: payRows }] = await Promise.all([
        supabase
          .from('campaign_creators')
          .select('campaign_id, status, agreed_fee, creators(pricing)')
          .in('campaign_id', campaignIds),
        supabase
          .from('payments')
          .select('campaign_id, amount, status')
          .eq('user_id', userId)
          .in('campaign_id', campaignIds),
      ]);

      for (const row of ccRows || []) {
        const cid = row.campaign_id;
        if (!creatorCounts[cid]) creatorCounts[cid] = { total: 0, completed: 0, committed: 0 };
        creatorCounts[cid].total += 1;
        if (row.status === 'Posted' || row.status === 'Completed') {
          creatorCounts[cid].completed += 1;
        }
        const creatorRel = Array.isArray(row.creators) ? row.creators[0] : row.creators;
        const fee = Number(row.agreed_fee ?? creatorRel?.pricing ?? 0);
        creatorCounts[cid].committed += fee;
      }

      for (const p of payRows || []) {
        const cid = p.campaign_id;
        if (!spendByCampaign[cid]) spendByCampaign[cid] = { paid: 0, pending: 0 };
        if (p.status === 'Paid') spendByCampaign[cid].paid += Number(p.amount || 0);
        else spendByCampaign[cid].pending += Number(p.amount || 0);
      }
    }

    const enriched = (campaigns || []).map((c) => ({
      ...c,
      creator_count: creatorCounts[c.id]?.total || 0,
      completed_count: creatorCounts[c.id]?.completed || 0,
      committed_spend: creatorCounts[c.id]?.committed || 0,
      paid_spend: spendByCampaign[c.id]?.paid || 0,
      pending_spend: spendByCampaign[c.id]?.pending || 0,
    }));

    return NextResponse.json({ campaigns: enriched }, { status: 200 });
  } catch (error) {
    console.error('GET Campaigns Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Create a new campaign
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, user_id, client_brand, goals, budget, platform, start_date, end_date, brief, status } = body;

    if (!name || !user_id) {
      return NextResponse.json({ error: 'Campaign name and User ID are required' }, { status: 400 });
    }

    const basePayload: Record<string, unknown> = {
      name: String(name).trim(),
      client_brand: client_brand || null,
      budget: budget !== undefined && budget !== '' ? parseFloat(String(budget)) : null,
      platform: platform || null,
      start_date: start_date || null,
      end_date: end_date || null,
      brief: brief || null,
      status: status || 'Active',
      user_id,
    };

    const fullPayload = goals ? { ...basePayload, goals } : basePayload;

    let { data, error } = await supabase.from('campaigns').insert([fullPayload]).select().single();

    // Graceful fallback if 'goals' column hasn't been added to user's DB yet
    if (error && goals && error.message?.toLowerCase().includes('goals')) {
      const retry = await supabase.from('campaigns').insert([basePayload]).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    return NextResponse.json({ campaign: data }, { status: 201 });
  } catch (error) {
    console.error('POST Campaign Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Update campaign fields
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, name, client_brand, budget, status, brief, platform, start_date, end_date, goals } = body;

    if (!id) {
      return NextResponse.json({ error: 'Campaign ID is required' }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (client_brand !== undefined) updates.client_brand = client_brand || null;
    if (budget !== undefined) updates.budget = budget === '' || budget === null ? null : Number(budget);
    if (status !== undefined) updates.status = status;
    if (brief !== undefined) updates.brief = brief;
    if (platform !== undefined) updates.platform = platform || null;
    if (start_date !== undefined) updates.start_date = start_date || null;
    if (end_date !== undefined) updates.end_date = end_date || null;
    if (goals !== undefined) updates.goals = goals || null;

    let { data, error } = await supabase.from('campaigns').update(updates).eq('id', id).select().single();

    if (error && goals !== undefined && error.message?.toLowerCase().includes('goals')) {
      const fallbackUpdates = { ...updates };
      delete fallbackUpdates.goals;
      const retry = await supabase.from('campaigns').update(fallbackUpdates).eq('id', id).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    return NextResponse.json({ message: 'Campaign updated successfully', campaign: data }, { status: 200 });
  } catch (error) {
    console.error('Update Campaign Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE: Remove campaign
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!id || !userId) return NextResponse.json({ error: 'ID and User ID required' }, { status: 400 });

    const { error } = await supabase.from('campaigns').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting campaign:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
