import { supabase } from '@/library/supabase';

export type AutomationRuleDef = {
  rule_key: string;
  name: string;
  description: string;
  trigger_event: string;
  action_type: string;
  is_enabled: boolean;
};

export const DEFAULT_AUTOMATION_RULES: AutomationRuleDef[] = [
  {
    rule_key: 'auto_draft_on_submit',
    name: 'Auto-Move Card on Content Submission',
    description: 'Automatically moves the creator card to "Content Drafted" whenever a deliverable is submitted via the portal or workspace.',
    trigger_event: 'content.submitted',
    action_type: 'pipeline.move("Content Drafted")',
    is_enabled: true,
  },
  {
    rule_key: 'auto_approve_pipeline',
    name: 'Sync Pipeline on Content Approval',
    description: 'Automatically advances the creator pipeline card to "Content Approved" when a brand approves their asset.',
    trigger_event: 'content.approved',
    action_type: 'pipeline.move("Content Approved")',
    is_enabled: true,
  },
  {
    rule_key: 'auto_payout_on_post',
    name: 'Auto-Generate Payout on Go-Live',
    description: 'Automatically creates a Net-15 Pending payment in the Financial Ledger using Agreed Fee (or Creator Pricing) when moved to "Posted".',
    trigger_event: 'pipeline.posted',
    action_type: 'payment.create_pending(net=15)',
    is_enabled: true,
  },
  {
    rule_key: 'auto_log_activity',
    name: 'Comprehensive Audit Trail Logging',
    description: 'Automatically records pipeline movements, content approvals, contract updates, and payouts to Campaign Activity Logs.',
    trigger_event: 'workspace.event',
    action_type: 'activity.log()',
    is_enabled: true,
  },
];

export type OutreachTemplateDef = {
  id?: string;
  name: string;
  channel: 'WhatsApp' | 'Email';
  stage: string;
  subject: string;
  body: string;
};

export const DEFAULT_OUTREACH_TEMPLATES: OutreachTemplateDef[] = [
  {
    name: 'Initial Campaign Pitch',
    channel: 'WhatsApp',
    stage: 'Shortlisted',
    subject: 'Collaboration Opportunity with {{brand_name}}',
    body: `Hi {{creator_name}}! 👋 We're running the *{{campaign_name}}* campaign for *{{brand_name}}* and love your content in {{niche}}.\n\nWe'd love to partner with you (est. budget {{fee}}). Let us know if you're open to seeing the brief!`,
  },
  {
    name: 'Contract & Brief Handoff',
    channel: 'Email',
    stage: 'Negotiating',
    subject: '{{brand_name}} × {{creator_name}} — Campaign Brief & Deliverables',
    body: `Hi {{creator_name}},\n\nExcited to collaborate with you on {{campaign_name}} for {{brand_name}}!\n\nAgreed Fee: {{fee}}\nDeliverables: {{deliverables}}\nCreator Submission Portal: {{portal_url}}\n\nPlease review and upload your draft directly to your portal link when ready.\n\nBest,\n{{brand_name}} Partnerships Team`,
  },
  {
    name: 'Product Seeding Dispatch',
    channel: 'WhatsApp',
    stage: 'Contract Signed',
    subject: 'Product Dispatch Confirmation',
    body: `Hey {{creator_name}}, your contract for *{{campaign_name}}* is locked in! 📦 Please share your preferred shipping address & size so we can dispatch your product kit today.`,
  },
  {
    name: 'Draft Follow-up Nudge',
    channel: 'WhatsApp',
    stage: 'Product Sent',
    subject: 'Checking in on {{campaign_name}} draft',
    body: `Hi {{creator_name}}! Hope the product arrived safely. Just checking in on the draft for *{{campaign_name}}* — whenever it's ready, you can drop your Drive link & caption directly here: {{portal_url}}`,
  },
  {
    name: 'Approved — Go-Live Checklist',
    channel: 'WhatsApp',
    stage: 'Content Approved',
    subject: 'Content Approved for {{campaign_name}}!',
    body: `Awesome work {{creator_name}}! 🚀 Your draft for *{{campaign_name}}* is *Approved*. Please go live as scheduled and share the live post URL so we can trigger your payout!`,
  },
  {
    name: 'Payment Disbursed Notice',
    channel: 'Email',
    stage: 'Completed',
    subject: 'Payment Disbursed — {{campaign_name}}',
    body: `Hi {{creator_name}},\n\nYour payout of {{fee}} for {{campaign_name}} has been marked as Paid.\n\nThank you for an amazing collaboration! We look forward to working with you on future {{brand_name}} campaigns.\n\nBest regards,\n{{brand_name}} Team`,
  },
];

export async function isRuleEnabled(userId: string | null | undefined, ruleKey: string): Promise<boolean> {
  if (!userId) return true;
  try {
    const { data, error } = await supabase
      .from('automation_rules')
      .select('is_enabled')
      .eq('user_id', userId)
      .eq('rule_key', ruleKey)
      .maybeSingle();

    if (error) {
      // If table hasn't been created yet, default to enabled
      return true;
    }
    if (!data) return true;
    return Boolean(data.is_enabled);
  } catch {
    return true;
  }
}

export async function recordRuleExecution(userId: string | null | undefined, ruleKey: string) {
  if (!userId) return;
  try {
    const { data } = await supabase
      .from('automation_rules')
      .select('id, execution_count')
      .eq('user_id', userId)
      .eq('rule_key', ruleKey)
      .maybeSingle();

    if (data) {
      await supabase
        .from('automation_rules')
        .update({
          execution_count: (data.execution_count || 0) + 1,
          last_executed_at: new Date().toISOString(),
        })
        .eq('id', data.id);
    }
  } catch {
    // Non-blocking telemetry
  }
}

export async function safeLogActivity(params: {
  userId?: string | null;
  campaignId?: string | null;
  actionType: string;
  details: string;
}) {
  if (!params.userId || !params.campaignId) return;
  try {
    await supabase.from('activity_logs').insert([
      {
        user_id: params.userId,
        campaign_id: params.campaignId,
        action_type: params.actionType,
        details: params.details,
      },
    ]);
  } catch {
    // Non-blocking
  }
}
