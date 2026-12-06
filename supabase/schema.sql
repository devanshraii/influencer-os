-- ============================================================================
-- Invode Influencer Marketing OS — Complete Idempotent Supabase Schema
-- Run this in your Supabase SQL Editor to ensure all core & advanced tables
-- and columns exist. Safe to run multiple times.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Campaigns
CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  client_brand TEXT,
  goals TEXT,
  budget NUMERIC DEFAULT 0,
  platform TEXT,
  status TEXT DEFAULT 'Active',
  start_date DATE,
  end_date DATE,
  brief TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS goals TEXT;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS brief TEXT;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS end_date DATE;

-- 2. Creators (Talent Network CRM)
CREATE TABLE IF NOT EXISTS public.creators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  phone_number TEXT,
  email TEXT,
  social_handles JSONB,
  niche_category TEXT,
  city TEXT,
  language TEXT,
  follower_count BIGINT,
  engagement_rate NUMERIC,
  pricing NUMERIC,
  manager_details TEXT,
  notes TEXT,
  gst_status BOOLEAN DEFAULT FALSE,
  tags TEXT[] DEFAULT '{}',
  tier TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.creators ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
ALTER TABLE public.creators ADD COLUMN IF NOT EXISTS tier TEXT;

-- 3. Campaign Creators (Pipeline & Performance)
CREATE TABLE IF NOT EXISTS public.campaign_creators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.creators(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'Shortlisted',
  agreed_fee NUMERIC,
  deliverables TEXT,
  tracking_code TEXT,
  post_url TEXT,
  notes TEXT,
  views BIGINT DEFAULT 0,
  likes BIGINT DEFAULT 0,
  comments BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, creator_id)
);

ALTER TABLE public.campaign_creators ADD COLUMN IF NOT EXISTS agreed_fee NUMERIC;
ALTER TABLE public.campaign_creators ADD COLUMN IF NOT EXISTS deliverables TEXT;
ALTER TABLE public.campaign_creators ADD COLUMN IF NOT EXISTS tracking_code TEXT;
ALTER TABLE public.campaign_creators ADD COLUMN IF NOT EXISTS post_url TEXT;
ALTER TABLE public.campaign_creators ADD COLUMN IF NOT EXISTS notes TEXT;

-- 4. Content Approvals
CREATE TABLE IF NOT EXISTS public.content_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  campaign_creator_id UUID NOT NULL REFERENCES public.campaign_creators(id) ON DELETE CASCADE,
  deliverable_type TEXT DEFAULT 'Video Draft',
  asset_url TEXT NOT NULL,
  caption TEXT,
  feedback TEXT,
  status TEXT DEFAULT 'Pending Review',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.content_approvals ADD COLUMN IF NOT EXISTS feedback TEXT;

-- 5. Payments & Financial Ledger
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.creators(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  status TEXT DEFAULT 'Pending',
  due_date DATE,
  paid_at TIMESTAMPTZ,
  payment_method TEXT,
  transaction_ref TEXT,
  tds_rate NUMERIC DEFAULT 0,
  gst_applicable BOOLEAN DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS transaction_ref TEXT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS tds_rate NUMERIC DEFAULT 0;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS gst_applicable BOOLEAN DEFAULT FALSE;

-- 6. Activity & Audit Logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Automation Rules
CREATE TABLE IF NOT EXISTS public.automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  rule_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  trigger_event TEXT NOT NULL,
  action_type TEXT NOT NULL,
  is_enabled BOOLEAN DEFAULT TRUE,
  execution_count INTEGER DEFAULT 0,
  last_executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, rule_key)
);

-- 8. Outreach Templates & Logs
CREATE TABLE IF NOT EXISTS public.outreach_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  channel TEXT DEFAULT 'WhatsApp',
  stage TEXT DEFAULT 'Shortlisted',
  subject TEXT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.outreach_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  creator_id UUID REFERENCES public.creators(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  channel TEXT NOT NULL,
  template_name TEXT,
  message_preview TEXT,
  status TEXT DEFAULT 'Sent',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Smart Creator Contracts / SOWs
CREATE TABLE IF NOT EXISTS public.creator_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES public.creators(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  fee NUMERIC DEFAULT 0,
  deliverables TEXT,
  usage_rights TEXT DEFAULT '90 days organic + paid amplification',
  exclusivity TEXT DEFAULT 'None',
  payment_terms TEXT DEFAULT 'Net 15 upon content go-live',
  status TEXT DEFAULT 'Draft',
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Landing Page Leads
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  company TEXT NOT NULL,
  email TEXT NOT NULL,
  monthly_spend TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Workspace Settings (Dynamic Admin Invite Code)
CREATE TABLE IF NOT EXISTS public.workspace_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
