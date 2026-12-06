import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';

function sanitizeCreatorPayload(raw: Record<string, unknown>, userId?: string) {
  const toInt = (v: unknown) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = parseInt(String(v), 10);
    return Number.isFinite(n) ? n : null;
  };
  const toFloat = (v: unknown) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
  };

  const payload: Record<string, unknown> = {
    name: String(raw.name || '').trim(),
    phone_number: raw.phone_number || null,
    email: raw.email || null,
    social_handles: raw.social_handles || null,
    niche_category: raw.niche_category || null,
    city: raw.city || null,
    language: raw.language || null,
    follower_count: toInt(raw.follower_count),
    engagement_rate: toFloat(raw.engagement_rate),
    pricing: toFloat(raw.pricing),
    manager_details: raw.manager_details || null,
    notes: raw.notes || null,
    gst_status: Boolean(raw.gst_status),
  };

  if (userId) payload.user_id = userId;
  return payload;
}

// GET: Fetch all creators OR single creator with campaign/payment history
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const id = searchParams.get('id');

    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (id) {
      const { data: creator, error } = await supabase
        .from('creators')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .single();

      if (error) throw error;

      // Also fetch creator's campaign participations & payments for rich profile view
      const [{ data: campaigns }, { data: payments }] = await Promise.all([
        supabase
          .from('campaign_creators')
          .select('id, status, agreed_fee, views, likes, comments, post_url, campaigns(id, name, client_brand, status)')
          .eq('creator_id', id),
        supabase
          .from('payments')
          .select('id, amount, status, due_date, notes, campaigns(name)')
          .eq('creator_id', id)
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
      ]);

      return NextResponse.json(
        {
          creator,
          campaigns: campaigns || [],
          payments: payments || [],
        },
        { status: 200 }
      );
    }

    const { data: creators, error } = await supabase
      .from('creators')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ creators: creators || [] }, { status: 200 });
  } catch (error) {
    console.error('GET Creators Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Create single creator OR bulk import creators array
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Bulk CSV import support
    if (Array.isArray(body.creators) && body.user_id) {
      const rows = body.creators
        .filter((c: Record<string, unknown>) => c.name && String(c.name).trim())
        .map((c: Record<string, unknown>) => sanitizeCreatorPayload(c, body.user_id));

      if (rows.length === 0) {
        return NextResponse.json({ error: 'No valid creators in import payload' }, { status: 400 });
      }

      const { data, error } = await supabase.from('creators').insert(rows).select();
      if (error) throw error;
      return NextResponse.json({ creators: data, importedCount: data?.length || 0 }, { status: 201 });
    }

    if (!body.name || !body.user_id) {
      return NextResponse.json({ error: 'Name and User ID required' }, { status: 400 });
    }

    const payload = sanitizeCreatorPayload(body, body.user_id);
    const { data, error } = await supabase.from('creators').insert([payload]).select().single();
    if (error) throw error;
    return NextResponse.json({ creator: data }, { status: 201 });
  } catch (error) {
    console.error('POST Creator Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Update creator
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, user_id } = body;

    if (!id || !user_id) return NextResponse.json({ error: 'ID and User ID required' }, { status: 400 });

    const updateData = sanitizeCreatorPayload(body);
    const { data, error } = await supabase
      .from('creators')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', user_id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ creator: data }, { status: 200 });
  } catch (error) {
    console.error('PUT Creator Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE: Remove creator
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!id || !userId) return NextResponse.json({ error: 'ID and User ID required' }, { status: 400 });

    const { error } = await supabase.from('creators').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('DELETE Creator Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
