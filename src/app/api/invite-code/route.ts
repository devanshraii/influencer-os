import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { isAdminEmail } from '@/lib/admin';

const DEFAULT_INVITE_CODE = process.env.NEXT_PUBLIC_INVITE_CODE || 'INVODE-VIP-2026';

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

async function getStoredInviteCode(): Promise<string> {
  try {
    const { data, error } = await supabase
      .from('workspace_settings')
      .select('value')
      .eq('key', 'invite_code')
      .maybeSingle();

    if (!error && data?.value) {
      return data.value;
    }
  } catch {
    // Fallback to default if workspace_settings table is not created yet
  }
  return DEFAULT_INVITE_CODE;
}

// GET: Admin-only fetch of the current active invite code
export async function GET(request: Request) {
  const adminUser = await verifyAdminRequest(request);
  if (!adminUser) {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const inviteCode = await getStoredInviteCode();
  return NextResponse.json({ inviteCode }, { status: 200 });
}

// PUT: Admin-only update of the active invite code
export async function PUT(request: Request) {
  try {
    const adminUser = await verifyAdminRequest(request);
    if (!adminUser) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const newCode = String(body.inviteCode || '').trim();
    if (newCode.length < 4) {
      return NextResponse.json(
        { error: 'Invite code must be at least 4 characters long' },
        { status: 400 }
      );
    }

    const { error } = await supabase.from('workspace_settings').upsert(
      {
        key: 'invite_code',
        value: newCode,
        updated_by: adminUser.email || 'admin',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );

    if (error) {
      console.error('Update invite code error:', error);
      return NextResponse.json(
        {
          error:
            'Could not save invite code. Make sure the workspace_settings table exists in Supabase.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ inviteCode: newCode }, { status: 200 });
  } catch (error) {
    console.error('PUT Invite Code Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Public verification during sign-up (does not reveal the code)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const submitted = String(body.code || '').trim();
    if (!submitted) {
      return NextResponse.json({ valid: false }, { status: 200 });
    }

    const activeCode = await getStoredInviteCode();
    return NextResponse.json({ valid: submitted === activeCode }, { status: 200 });
  } catch {
    return NextResponse.json({ valid: false }, { status: 200 });
  }
}
