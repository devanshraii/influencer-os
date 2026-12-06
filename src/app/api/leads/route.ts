import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { isAdminEmail } from '@/lib/admin';

async function verifyAdminRequest(request: Request) {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user || !isAdminEmail(user.email)) {
    return null;
  }
  return user;
}

// GET: Admin-only fetch of all landing page leads
export async function GET(request: Request) {
  try {
    const adminUser = await verifyAdminRequest(request);
    if (!adminUser) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('GET Leads Error:', error);
      return NextResponse.json({ leads: [], error: error.message }, { status: 200 });
    }

    return NextResponse.json({ leads: data || [] }, { status: 200 });
  } catch (error) {
    console.error('GET Leads Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Public lead capture from the landing page form
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, company, email, monthly_spend } = body;

    if (!name || !company || !email) {
      return NextResponse.json({ error: 'Name, company, and email are required' }, { status: 400 });
    }

    const { error } = await supabase.from('leads').insert([
      {
        name: String(name).trim(),
        company: String(company).trim(),
        email: String(email).trim(),
        monthly_spend: monthly_spend || null,
      },
    ]);

    if (error) {
      console.error('Supabase leads insert error:', error);
    }

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('POST Leads Error:', error);
    return NextResponse.json({ success: true }, { status: 200 });
  }
}

// DELETE: Admin-only lead deletion
export async function DELETE(request: Request) {
  try {
    const adminUser = await verifyAdminRequest(request);
    if (!adminUser) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Lead ID required' }, { status: 400 });

    const { error } = await supabase.from('leads').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('DELETE Leads Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
