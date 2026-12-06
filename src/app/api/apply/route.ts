import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';

// POST: Public creator inbound application -> creates creator in brand's CRM
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      user_id,
      name,
      email,
      phone_number,
      instagram,
      youtube,
      niche_category,
      city,
      language,
      follower_count,
      engagement_rate,
      pricing,
      portfolio_note,
    } = body;

    if (!user_id || !name || (!instagram && !youtube)) {
      return NextResponse.json(
        { error: 'Workspace ID, Name, and at least one social handle are required' },
        { status: 400 }
      );
    }

    const primary = String(instagram || youtube).trim();
    const followersNum = follower_count ? parseInt(String(follower_count), 10) : null;
    const erNum = engagement_rate ? parseFloat(String(engagement_rate)) : null;
    const pricingNum = pricing ? parseFloat(String(pricing)) : null;

    const payload = {
      user_id,
      name: String(name).trim(),
      email: email || null,
      phone_number: phone_number || null,
      social_handles: {
        primary,
        instagram: instagram || undefined,
        youtube: youtube || undefined,
      },
      niche_category: niche_category || 'Lifestyle',
      city: city || null,
      language: language || null,
      follower_count: Number.isFinite(followersNum) ? followersNum : null,
      engagement_rate: Number.isFinite(erNum) ? erNum : null,
      pricing: Number.isFinite(pricingNum) ? pricingNum : null,
      notes: `[Inbound Application] ${portfolio_note || 'Applied via public creator intake portal.'}`,
      gst_status: false,
    };

    const { data, error } = await supabase.from('creators').insert([payload]).select().single();
    if (error) throw error;

    return NextResponse.json({ creator: data }, { status: 201 });
  } catch (error) {
    console.error('POST Apply Error:', error);
    return NextResponse.json({ error: 'Unable to submit application right now.' }, { status: 500 });
  }
}
