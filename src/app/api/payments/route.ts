import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { safeLogActivity } from '@/lib/automation';

// GET: Fetch the financial ledger for this specific brand
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    let { data, error } = await supabase
      .from('payments')
      .select(`
        id, amount, status, due_date, paid_at, payment_method, transaction_ref, tds_rate, gst_applicable, notes, created_at,
        campaign_id, creator_id,
        campaigns ( id, name, client_brand ),
        creators ( id, name, email, phone_number, gst_status )
      `)
      .eq('user_id', userId)
      .order('due_date', { ascending: true });

    if (error) {
      const retry = await supabase
        .from('payments')
        .select(`
          id, amount, status, due_date, notes, created_at, campaign_id, creator_id,
          campaigns ( id, name, client_brand ),
          creators ( id, name, email, phone_number, gst_status )
        `)
        .eq('user_id', userId)
        .order('due_date', { ascending: true });
      data = retry.data as typeof data;
      error = retry.error;
    }

    if (error) throw error;
    return NextResponse.json({ payments: data || [] }, { status: 200 });
  } catch (error) {
    console.error('GET Payments Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Log a new pending payment
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { user_id, campaign_id, creator_id, amount, due_date, notes, tds_rate, gst_applicable, payment_method } = body;

    if (!user_id || !campaign_id || !creator_id || !amount) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const basePayload = {
      user_id,
      campaign_id,
      creator_id,
      amount: parseFloat(String(amount)),
      due_date: due_date || null,
      notes: notes || '',
      status: 'Pending',
    };

    const richPayload = {
      ...basePayload,
      tds_rate: tds_rate !== undefined ? Number(tds_rate) : 0,
      gst_applicable: Boolean(gst_applicable),
      payment_method: payment_method || null,
    };

    let { data, error } = await supabase.from('payments').insert([richPayload]).select().single();

    if (error) {
      const retry = await supabase.from('payments').insert([basePayload]).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;

    await safeLogActivity({
      userId: user_id,
      campaignId: campaign_id,
      actionType: 'Payment Logged',
      details: `Logged pending payout of ₹${Number(amount).toLocaleString('en-IN')}.`,
    });

    return NextResponse.json({ payment: data }, { status: 201 });
  } catch (error) {
    console.error('POST Payments Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Update payment (mark Paid, attach UTR/method, or edit terms)
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, status, user_id, amount, due_date, notes, payment_method, transaction_ref, tds_rate, gst_applicable } = body;

    if (!id || !user_id) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const baseUpdates: Record<string, unknown> = {};
    if (status !== undefined) baseUpdates.status = status;
    if (amount !== undefined) baseUpdates.amount = Number(amount);
    if (due_date !== undefined) baseUpdates.due_date = due_date || null;
    if (notes !== undefined) baseUpdates.notes = notes;

    const richUpdates: Record<string, unknown> = { ...baseUpdates };
    if (status === 'Paid') richUpdates.paid_at = new Date().toISOString();
    if (payment_method !== undefined) richUpdates.payment_method = payment_method || null;
    if (transaction_ref !== undefined) richUpdates.transaction_ref = transaction_ref || null;
    if (tds_rate !== undefined) richUpdates.tds_rate = Number(tds_rate) || 0;
    if (gst_applicable !== undefined) richUpdates.gst_applicable = Boolean(gst_applicable);

    let { data, error } = await supabase
      .from('payments')
      .update(richUpdates)
      .eq('id', id)
      .eq('user_id', user_id)
      .select()
      .single();

    if (error) {
      const retry = await supabase
        .from('payments')
        .update(baseUpdates)
        .eq('id', id)
        .eq('user_id', user_id)
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;

    if (status === 'Paid' && data?.campaign_id) {
      await safeLogActivity({
        userId: user_id,
        campaignId: data.campaign_id,
        actionType: 'Payment Settled',
        details: `Marked payout of ₹${Number(data.amount).toLocaleString('en-IN')} as Paid${transaction_ref ? ` (Ref: ${transaction_ref})` : ''}.`,
      });
    }

    return NextResponse.json({ payment: data }, { status: 200 });
  } catch (error) {
    console.error('PUT Payments Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!id || !userId) return NextResponse.json({ error: 'ID and User ID required' }, { status: 400 });

    const { error } = await supabase.from('payments').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('DELETE Payments Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
