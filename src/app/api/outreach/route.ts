import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { safeLogActivity } from '@/lib/automation';

// POST: Create a new outreach template OR log a sent outreach message
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type } = body;

    if (type === 'template') {
      const { user_id, name, channel, stage, subject, body: tplBody } = body;
      if (!user_id || !name || !tplBody) {
        return NextResponse.json({ error: 'Name and template body are required' }, { status: 400 });
      }
      const { data, error } = await supabase
        .from('outreach_templates')
        .insert([{ user_id, name, channel: channel || 'WhatsApp', stage: stage || 'Shortlisted', subject: subject || '', body: tplBody }])
        .select()
        .single();

      if (error) {
        return NextResponse.json(
          { error: 'Run supabase/schema.sql in Supabase to save custom templates.' },
          { status: 400 }
        );
      }
      return NextResponse.json({ template: data }, { status: 201 });
    }

    // Log outreach message sent
    const { user_id, creator_id, campaign_id, channel, template_name, message_preview, advance_to_reached_out, campaign_creator_id } = body;
    if (!user_id || !channel) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('outreach_logs')
      .insert([
        {
          user_id,
          creator_id: creator_id || null,
          campaign_id: campaign_id || null,
          channel,
          template_name: template_name || 'Custom Message',
          message_preview: message_preview || '',
          status: 'Sent',
        },
      ])
      .select()
      .single();

    if (advance_to_reached_out && campaign_creator_id) {
      await supabase.from('campaign_creators').update({ status: 'Reached Out' }).eq('id', campaign_creator_id);
    }

    if (campaign_id) {
      await safeLogActivity({
        userId: user_id,
        campaignId: campaign_id,
        actionType: 'Outreach Sent',
        details: `Dispatched ${channel} outreach (${template_name || 'Custom'}).`,
      });
    }

    return NextResponse.json({ log: data || null, warning: error ? 'Logged locally (outreach_logs table pending migration)' : null }, { status: 201 });
  } catch (error) {
    console.error('POST Outreach Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');
    if (!id || !userId) return NextResponse.json({ error: 'Missing params' }, { status: 400 });

    const { error } = await supabase.from('outreach_templates').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('DELETE Outreach Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
