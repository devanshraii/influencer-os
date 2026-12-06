import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { isRuleEnabled, recordRuleExecution, safeLogActivity } from '@/lib/automation';
import { validateExternalMediaUrl } from '@/lib/format';

// GET: Fetch public creator portal data for a specific campaign_creator record
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const recordId = searchParams.get('recordId');
    if (!recordId) return NextResponse.json({ error: 'Portal ID required' }, { status: 400 });

    let { data: record, error } = await supabase
      .from('campaign_creators')
      .select(`
        id, status, agreed_fee, deliverables, tracking_code, post_url,
        campaigns ( id, name, client_brand, platform, brief, start_date, end_date, user_id ),
        creators ( id, name, niche_category )
      `)
      .eq('id', recordId)
      .single();

    // Fallback if optional extended columns aren't migrated in Supabase yet
    if (error) {
      const fallback = await supabase
        .from('campaign_creators')
        .select(`
          id, status, agreed_fee,
          campaigns ( id, name, client_brand, platform, brief, start_date, end_date, user_id ),
          creators ( id, name, niche_category )
        `)
        .eq('id', recordId)
        .single();
      record = fallback.data as typeof record;
      error = fallback.error;
    }

    if (error || !record) {
      return NextResponse.json({ error: 'Creator portal link not found or expired' }, { status: 404 });
    }

    const subResult = await supabase
      .from('content_approvals')
      .select('id, deliverable_type, asset_url, caption, status, feedback, created_at')
      .eq('campaign_creator_id', recordId)
      .order('created_at', { ascending: false });

    let submissions = subResult.data as Record<string, unknown>[] | null;
    if (subResult.error) {
      const subFallback = await supabase
        .from('content_approvals')
        .select('id, deliverable_type, asset_url, caption, status, created_at')
        .eq('campaign_creator_id', recordId)
        .order('created_at', { ascending: false });
      submissions = subFallback.data as Record<string, unknown>[] | null;
    }

    return NextResponse.json({ record, submissions: submissions || [] }, { status: 200 });
  } catch (error) {
    console.error('GET Portal Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Creator submits an external draft link or live post URL through their portal (no file storage)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { recordId, deliverable_type, asset_url, caption, live_post_url } = body;

    if (!recordId) return NextResponse.json({ error: 'Portal ID required' }, { status: 400 });

    const { data: cc, error: ccErr } = await supabase
      .from('campaign_creators')
      .select('id, campaign_id, creator_id, creators(name), campaigns(user_id, name)')
      .eq('id', recordId)
      .single();

    if (ccErr || !cc) return NextResponse.json({ error: 'Invalid portal record' }, { status: 404 });

    const campRel = Array.isArray(cc.campaigns) ? cc.campaigns[0] : cc.campaigns;
    const creatorRel = Array.isArray(cc.creators) ? cc.creators[0] : cc.creators;
    const ownerId = campRel?.user_id;

    if (live_post_url) {
      const check = validateExternalMediaUrl(String(live_post_url));
      if (!check.valid) {
        return NextResponse.json({ error: check.error || 'Invalid external URL' }, { status: 400 });
      }

      const { error: updErr } = await supabase
        .from('campaign_creators')
        .update({ post_url: String(live_post_url).trim(), status: 'Posted' })
        .eq('id', recordId);

      if (updErr) {
        await supabase.from('campaign_creators').update({ status: 'Posted' }).eq('id', recordId);
      }

      await safeLogActivity({
        userId: ownerId,
        campaignId: cc.campaign_id,
        actionType: 'Creator Portal',
        details: `${creatorRel?.name || 'Creator'} submitted live post URL (${String(live_post_url).trim()}) via Creator Portal.`,
      });

      return NextResponse.json({ success: true, mode: 'live_url' }, { status: 200 });
    }

    if (!asset_url) return NextResponse.json({ error: 'External asset link is required' }, { status: 400 });

    const urlCheck = validateExternalMediaUrl(String(asset_url));
    if (!urlCheck.valid) {
      return NextResponse.json({ error: urlCheck.error || 'Invalid external link' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('content_approvals')
      .insert([
        {
          campaign_creator_id: recordId,
          deliverable_type: deliverable_type || 'Video Draft',
          asset_url: String(asset_url).trim(),
          caption: caption || '',
          status: 'Pending Review',
          user_id: ownerId,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    const autoMove = await isRuleEnabled(ownerId, 'auto_draft_on_submit');
    if (autoMove) {
      await supabase.from('campaign_creators').update({ status: 'Content Drafted' }).eq('id', recordId);
      await recordRuleExecution(ownerId, 'auto_draft_on_submit');
    }

    await safeLogActivity({
      userId: ownerId,
      campaignId: cc.campaign_id,
      actionType: 'Creator Portal',
      details: `${creatorRel?.name || 'Creator'} submitted a ${deliverable_type || 'Video Draft'} (${urlCheck.provider || 'External Link'}) via Creator Portal.`,
    });

    return NextResponse.json({ submission: data }, { status: 201 });
  } catch (error) {
    console.error('POST Portal Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
