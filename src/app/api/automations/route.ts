import { NextResponse } from 'next/server';
import { supabase } from '@/library/supabase';
import { DEFAULT_AUTOMATION_RULES, DEFAULT_OUTREACH_TEMPLATES } from '@/lib/automation';

// GET: Fetch automation rules + outreach templates + outreach logs + contracts
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Rules
    const { data: rulesData, error: rulesErr } = await supabase
      .from('automation_rules')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    let rules = rulesData || [];
    let schemaReady = !rulesErr;

    // Seed defaults if table exists and user has no rules yet
    if (!rulesErr && rules.length === 0) {
      const seedRows = DEFAULT_AUTOMATION_RULES.map((r) => ({ ...r, user_id: userId }));
      const { data: seeded } = await supabase.from('automation_rules').insert(seedRows).select();
      rules = seeded || seedRows;
    } else if (rulesErr) {
      rules = DEFAULT_AUTOMATION_RULES.map((r, i) => ({
        ...r,
        id: `default-${i}`,
        execution_count: 0,
        last_executed_at: null,
      }));
    }

    // Templates
    const { data: tplData, error: tplErr } = await supabase
      .from('outreach_templates')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    let templates = tplData || [];
    if (!tplErr && templates.length === 0) {
      const seedTpls = DEFAULT_OUTREACH_TEMPLATES.map((t) => ({ ...t, user_id: userId }));
      const { data: seededTpls } = await supabase.from('outreach_templates').insert(seedTpls).select();
      templates = seededTpls || seedTpls;
    } else if (tplErr) {
      schemaReady = false;
      templates = DEFAULT_OUTREACH_TEMPLATES.map((t, i) => ({ ...t, id: `default-tpl-${i}` }));
    }

    // Outreach logs & contracts (graceful if tables not yet created)
    const [{ data: outreachLogs }, { data: contracts }] = await Promise.all([
      supabase
        .from('outreach_logs')
        .select('*, creators(name), campaigns(name)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('creator_contracts')
        .select('*, creators(name, email, phone_number), campaigns(name, client_brand)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
    ]);

    return NextResponse.json(
      {
        schemaReady,
        rules,
        templates,
        outreachLogs: outreachLogs || [],
        contracts: contracts || [],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET Automations Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PUT: Toggle an automation rule on/off
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { user_id, rule_key, is_enabled } = body;

    if (!user_id || !rule_key) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const def = DEFAULT_AUTOMATION_RULES.find((r) => r.rule_key === rule_key);
    const { data, error } = await supabase
      .from('automation_rules')
      .upsert(
        {
          user_id,
          rule_key,
          name: def?.name || rule_key,
          description: def?.description || '',
          trigger_event: def?.trigger_event || 'custom',
          action_type: def?.action_type || 'custom',
          is_enabled: Boolean(is_enabled),
        },
        { onConflict: 'user_id,rule_key' }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: 'Run supabase/schema.sql in Supabase SQL Editor to persist automation rules.', schemaMissing: true },
        { status: 400 }
      );
    }

    return NextResponse.json({ rule: data }, { status: 200 });
  } catch (error) {
    console.error('PUT Automations Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
