import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { isRuleEnabled, recordRuleExecution, safeLogActivity } from '@/lib/automation';
import { validateExternalMediaUrl } from '@/lib/format';

// GET: Fetch the content approval queue for this brand
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    let { data, error } = await supabase
      .from('content_approvals')
      .select(`
        id,
        campaign_creator_id,
        deliverable_type,
        asset_url,
        caption,
        feedback,
        status,
        created_at,
        campaign_creators (
          id,
          campaign_id,
          status,
          creators ( id, name, phone_number, email ),
          campaigns ( id, name, client_brand )
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error && error.message?.toLowerCase().includes('feedback')) {
      const retry = await supabase
        .from('content_approvals')
        .select(`
          id,
          campaign_creator_id,
          deliverable_type,
          asset_url,
          caption,
          status,
          created_at,
          campaign_creators (
            id,
            campaign_id,
            status,
            creators ( id, name, phone_number, email ),
            campaigns ( id, name, client_brand )
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      data = retry.data as typeof data;
      error = retry.error;
    }

    if (error) throw error;
    return NextResponse.json({ approvals: data || [] }, { status: 200 });
  } catch (error) {
    console.error('GET Approvals Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Submit a new deliverable + auto-move pipeline card to Content Drafted
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { campaign_creator_id, deliverable_type, drive_link, caption, user_id } = body;

    if (!campaign_creator_id || !drive_link || !user_id) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const check = validateExternalMediaUrl(String(drive_link));
    if (!check.valid) {
      return NextResponse.json({ error: check.error || 'Only external cloud/media links are allowed' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('content_approvals')
      .insert([
        {
          campaign_creator_id,
          deliverable_type: deliverable_type || 'Video Draft',
          asset_url: drive_link,
          caption: caption || '',
          status: 'Pending Review',
          user_id,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    // Automation: Move pipeline card to Content Drafted
    const enabled = await isRuleEnabled(user_id, 'auto_draft_on_submit');
    if (enabled) {
      await supabase
        .from('campaign_creators')
        .update({ status: 'Content Drafted' })
        .eq('id', campaign_creator_id);
      await recordRuleExecution(user_id, 'auto_draft_on_submit');
    }

    return NextResponse.json({ record: data }, { status: 201 });
  } catch (error) {
    console.error('POST Approvals Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Update approval status & feedback + sync pipeline stage when approved
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, status, feedback, user_id } = body;

    if (!id || !status || !user_id) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const updates: Record<string, unknown> = { status };
    if (feedback !== undefined) updates.feedback = feedback;

    let { data, error } = await supabase
      .from('content_approvals')
      .update(updates)
      .eq('id', id)
      .eq('user_id', user_id)
      .select(`*, campaign_creators(id, campaign_id, creators(name))`)
      .single();

    if (error && feedback !== undefined && error.message?.toLowerCase().includes('feedback')) {
      const retry = await supabase
        .from('content_approvals')
        .update({ status })
        .eq('id', id)
        .eq('user_id', user_id)
        .select(`*, campaign_creators(id, campaign_id, creators(name))`)
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;

    let automationTriggered: string | null = null;
    if (status === 'Approved' && data?.campaign_creator_id) {
      const enabled = await isRuleEnabled(user_id, 'auto_approve_pipeline');
      if (enabled) {
        await supabase
          .from('campaign_creators')
          .update({ status: 'Content Approved' })
          .eq('id', data.campaign_creator_id);

        await recordRuleExecution(user_id, 'auto_approve_pipeline');
        const ccRel = Array.isArray(data.campaign_creators) ? data.campaign_creators[0] : data.campaign_creators;
        const creatorRel = Array.isArray(ccRel?.creators) ? ccRel.creators[0] : ccRel?.creators;
        automationTriggered = `Pipeline card moved to Content Approved for ${creatorRel?.name || 'creator'}`;
        await safeLogActivity({
          userId: user_id,
          campaignId: ccRel?.campaign_id,
          actionType: 'Automation',
          details: automationTriggered,
        });
      }
    }

    return NextResponse.json({ record: data, automationTriggered }, { status: 200 });
  } catch (error) {
    console.error('PUT Approvals Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!id || !userId) return NextResponse.json({ error: 'Missing required params' }, { status: 400 });

    const { error } = await supabase.from('content_approvals').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('DELETE Approvals Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
