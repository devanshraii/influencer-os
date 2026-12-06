import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { safeLogActivity } from '@/lib/automation';

// POST: Create a Smart Contract / SOW
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { user_id, campaign_id, creator_id, title, fee, deliverables, usage_rights, exclusivity, payment_terms } = body;

    if (!user_id || !campaign_id || !creator_id || !title) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('creator_contracts')
      .insert([
        {
          user_id,
          campaign_id,
          creator_id,
          title,
          fee: Number(fee || 0),
          deliverables: deliverables || '1x Reel + 2x Stories',
          usage_rights: usage_rights || '90 days organic + paid amplification',
          exclusivity: exclusivity || 'None',
          payment_terms: payment_terms || 'Net 15 upon content go-live',
          status: 'Draft',
        },
      ])
      .select(`*, creators(name, email, phone_number), campaigns(name, client_brand)`)
      .single();

    if (error) {
      return NextResponse.json({ error: 'Run supabase/schema.sql in Supabase to enable contract persistence.' }, { status: 400 });
    }

    await safeLogActivity({
      userId: user_id,
      campaignId: campaign_id,
      actionType: 'Contract Created',
      details: `Generated SOW contract "${title}" (₹${Number(fee || 0).toLocaleString('en-IN')}).`,
    });

    return NextResponse.json({ contract: data }, { status: 201 });
  } catch (error) {
    console.error('POST Contract Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Update contract status (Sent / Signed) + sync pipeline card to Contract Signed
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, user_id, status } = body;

    if (!id || !user_id || !status) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const updates: Record<string, unknown> = { status };
    if (status === 'Signed') updates.signed_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('creator_contracts')
      .update(updates)
      .eq('id', id)
      .eq('user_id', user_id)
      .select(`*, creators(name), campaigns(name)`)
      .single();

    if (error) throw error;

    if (status === 'Signed' && data?.campaign_id && data?.creator_id) {
      await supabase
        .from('campaign_creators')
        .update({ status: 'Contract Signed', agreed_fee: data.fee || undefined })
        .eq('campaign_id', data.campaign_id)
        .eq('creator_id', data.creator_id);

      await safeLogActivity({
        userId: user_id,
        campaignId: data.campaign_id,
        actionType: 'Contract Signed',
        details: `Contract marked Signed for ${data.creators?.name || 'creator'}; pipeline synced to Contract Signed.`,
      });
    }

    return NextResponse.json({ contract: data }, { status: 200 });
  } catch (error) {
    console.error('PUT Contract Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');
    if (!id || !userId) return NextResponse.json({ error: 'Missing params' }, { status: 400 });

    const { error } = await supabase.from('creator_contracts').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('DELETE Contract Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
