import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { isRuleEnabled, recordRuleExecution, safeLogActivity } from '@/lib/automation';

// GET: Fetch all creators linked to a specific campaign
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const campaignId = searchParams.get('campaignId');

  if (!campaignId) {
    return NextResponse.json({ error: 'Campaign ID is required' }, { status: 400 });
  }

  try {
    // Try rich select first; fallback to core columns if newer columns aren't migrated yet
    let { data, error } = await supabase
      .from('campaign_creators')
      .select(`
        id,
        campaign_id,
        creator_id,
        status,
        agreed_fee,
        deliverables,
        tracking_code,
        post_url,
        notes,
        views,
        likes,
        comments,
        creators (
          id,
          name,
          email,
          phone_number,
          social_handles,
          niche_category,
          follower_count,
          engagement_rate,
          pricing
        )
      `)
      .eq('campaign_id', campaignId);

    if (error) {
      const fallback = await supabase
        .from('campaign_creators')
        .select(`
          id,
          campaign_id,
          creator_id,
          status,
          agreed_fee,
          views,
          likes,
          comments,
          creators (
            id,
            name,
            email,
            phone_number,
            social_handles,
            niche_category,
            follower_count,
            engagement_rate,
            pricing
          )
        `)
        .eq('campaign_id', campaignId);
      data = fallback.data as typeof data;
      error = fallback.error;
    }

    if (error) throw error;
    return NextResponse.json({ records: data || [] }, { status: 200 });
  } catch (error) {
    console.error('Error fetching pipeline:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Add a creator to a campaign
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { campaign_id, creator_id, agreed_fee, deliverables, status } = body;

    if (!campaign_id || !creator_id) {
      return NextResponse.json({ error: 'Campaign ID and Creator ID are required' }, { status: 400 });
    }

    const insertPayload: Record<string, unknown> = {
      campaign_id,
      creator_id,
      status: status || 'Shortlisted',
    };
    if (agreed_fee !== undefined && agreed_fee !== '' && agreed_fee !== null) {
      insertPayload.agreed_fee = Number(agreed_fee);
    }
    if (deliverables) {
      insertPayload.deliverables = deliverables;
    }

    let { data, error } = await supabase
      .from('campaign_creators')
      .insert([insertPayload])
      .select(`
        *,
        creators (
          id,
          name,
          follower_count,
          niche_category,
          pricing,
          phone_number,
          email
        )
      `)
      .single();

    if (error && deliverables && error.message?.toLowerCase().includes('deliverables')) {
      delete insertPayload.deliverables;
      const retry = await supabase
        .from('campaign_creators')
        .insert([insertPayload])
        .select(`*, creators(id, name, follower_count, niche_category, pricing, phone_number, email)`)
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'Creator is already in this campaign' }, { status: 409 });
      }
      throw error;
    }

    return NextResponse.json({ record: data }, { status: 201 });
  } catch (error) {
    console.error('Error linking creator:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Update pipeline status, agreed_fee, deliverables, tracking_code, post_url, or metrics
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, status, agreed_fee, deliverables, tracking_code, post_url, notes, views, likes, comments, user_id } = body;

    if (!id) return NextResponse.json({ error: 'Record ID required' }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (status !== undefined) updates.status = status;
    if (agreed_fee !== undefined) updates.agreed_fee = agreed_fee === '' || agreed_fee === null ? null : Number(agreed_fee);
    if (deliverables !== undefined) updates.deliverables = deliverables;
    if (tracking_code !== undefined) updates.tracking_code = tracking_code;
    if (post_url !== undefined) updates.post_url = post_url;
    if (notes !== undefined) updates.notes = notes;
    if (views !== undefined) updates.views = Number(views) || 0;
    if (likes !== undefined) updates.likes = Number(likes) || 0;
    if (comments !== undefined) updates.comments = Number(comments) || 0;

    let { data, error } = await supabase
      .from('campaign_creators')
      .update(updates)
      .eq('id', id)
      .select(`*, creators(id, name, pricing), campaigns(id, name, user_id)`)
      .single();

    if (error && (deliverables !== undefined || tracking_code !== undefined || post_url !== undefined || notes !== undefined)) {
      const safeUpdates: Record<string, unknown> = {};
      if (status !== undefined) safeUpdates.status = status;
      if (agreed_fee !== undefined) safeUpdates.agreed_fee = updates.agreed_fee;
      if (views !== undefined) safeUpdates.views = updates.views;
      if (likes !== undefined) safeUpdates.likes = updates.likes;
      if (comments !== undefined) safeUpdates.comments = updates.comments;

      const retry = await supabase
        .from('campaign_creators')
        .update(safeUpdates)
        .eq('id', id)
        .select(`*, creators(id, name, pricing), campaigns(id, name, user_id)`)
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;

    // --- AUTOMATION TRIGGER: Auto-Generate Pending Payout when moved to Posted/Completed ---
    let automationTriggered: string | null = null;
    if ((status === 'Posted' || status === 'Completed') && data) {
      const ownerId = user_id || data.campaigns?.user_id;
      const campaignId = data.campaign_id;
      const creatorId = data.creator_id;
      const feeAmount = Number(data.agreed_fee ?? data.creators?.pricing ?? 0);

      if (ownerId && campaignId && creatorId && feeAmount > 0) {
        const enabled = await isRuleEnabled(ownerId, 'auto_payout_on_post');
        if (enabled) {
          const { data: existingPay } = await supabase
            .from('payments')
            .select('id')
            .eq('user_id', ownerId)
            .eq('campaign_id', campaignId)
            .eq('creator_id', creatorId)
            .limit(1);

          if (!existingPay || existingPay.length === 0) {
            const dueDate = new Date();
            dueDate.setDate(dueDate.getDate() + 15);
            const dueIso = dueDate.toISOString().slice(0, 10);

            const { error: payErr } = await supabase.from('payments').insert([
              {
                user_id: ownerId,
                campaign_id: campaignId,
                creator_id: creatorId,
                amount: feeAmount,
                due_date: dueIso,
                notes: `Auto-generated Net-15 payout on ${status} (${data.campaigns?.name || 'Campaign'})`,
                status: 'Pending',
              },
            ]);

            if (!payErr) {
              automationTriggered = `Auto-created Pending payout of ₹${feeAmount.toLocaleString('en-IN')} for ${data.creators?.name || 'creator'}`;
              await recordRuleExecution(ownerId, 'auto_payout_on_post');
              await safeLogActivity({
                userId: ownerId,
                campaignId,
                actionType: 'Automation',
                details: automationTriggered,
              });
            }
          }
        }
      }
    }

    return NextResponse.json({ record: data, automationTriggered }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'Record ID required' }, { status: 400 });

    const { error } = await supabase.from('campaign_creators').delete().eq('id', id);
    if (error) throw error;
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
