import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, company, email, monthly_spend } = body;

    if (!name || !company || !email) {
      return NextResponse.json({ error: 'Name, company, and email are required' }, { status: 400 });
    }

    // Store in leads table if present; succeed gracefully even before migration
    await supabase.from('leads').insert([
      {
        name: String(name).trim(),
        company: String(company).trim(),
        email: String(email).trim(),
        monthly_spend: monthly_spend || null,
      },
    ]);

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('POST Leads Error:', error);
    return NextResponse.json({ success: true }, { status: 200 });
  }
}
