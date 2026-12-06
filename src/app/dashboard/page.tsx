'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { formatCompactNumber, formatINR, PIPELINE_STAGES } from '@/lib/format';
import {
  Target,
  Users,
  CheckSquare,
  CreditCard,
  Zap,
  Eye,
  ArrowUpRight,
  Clock,
  AlertCircle,
  Plus,
  TrendingUp,
  Link2,
  Radar,
} from 'lucide-react';

type OverviewData = {
  campaigns: Array<{
    id: string;
    name: string;
    client_brand?: string;
    budget?: number;
    status: string;
    platform?: string;
  }>;
  payments: Array<{
    id: string;
    amount: number;
    status: string;
    due_date?: string;
    campaign_id: string;
  }>;
  creators: Array<{ id: string; name: string }>;
  approvals: Array<{ id: string; status: string; deliverable_type: string; created_at: string }>;
  deliverables: Array<{
    id: string;
    campaign_id?: string;
    status: string;
    views?: number;
    likes?: number;
    comments?: number;
    agreed_fee?: number;
    campaigns?: { id?: string; name?: string };
    creators?: { id?: string; name?: string; pricing?: number };
  }>;
  activityLogs: Array<{
    id: string;
    campaign_id: string;
    action_type: string;
    details: string;
    created_at: string;
  }>;
};

export default function DashboardOverviewPage() {
  const { toast } = useToast();
  const [data, setData] = useState<OverviewData | null>(null);
  const [userId, setUserId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadOverview = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const uid = session?.user?.id;
        if (!uid) return;
        setUserId(uid);

        const res = await fetch(`/api/reports?userId=${uid}`);
        if (!res.ok) throw new Error('Failed to load workspace overview');
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      } finally {
        setIsLoading(false);
      }
    };
    loadOverview();
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-zinc-200 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white border border-zinc-200 rounded-2xl" />
          ))}
        </div>
        <div className="h-72 bg-white border border-zinc-200 rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl border border-red-200 bg-red-50 text-red-700 text-sm">
        {error}
      </div>
    );
  }

  const campaigns = data?.campaigns || [];
  const payments = data?.payments || [];
  const creators = data?.creators || [];
  const approvals = data?.approvals || [];
  const deliverables = data?.deliverables || [];
  const activityLogs = data?.activityLogs || [];

  const activeCampaigns = campaigns.filter((c) => c.status === 'Active');
  const pendingApprovals = approvals.filter((a) => a.status === 'Pending Review');
  const pendingPayments = payments.filter((p) => p.status === 'Pending');
  const overduePayments = pendingPayments.filter(
    (p) => p.due_date && new Date(p.due_date) < new Date()
  );

  const totalOutstanding = pendingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalBudget = campaigns.reduce((sum, c) => sum + Number(c.budget || 0), 0);
  const totalViews = deliverables.reduce((sum, d) => sum + Number(d.views || 0), 0);
  const totalEngagements = deliverables.reduce(
    (sum, d) => sum + Number(d.likes || 0) + Number(d.comments || 0),
    0
  );
  const avgER = totalViews > 0 ? ((totalEngagements / totalViews) * 100).toFixed(2) : '0.00';

  const stageCounts = PIPELINE_STAGES.map((stage) => ({
    stage,
    count: deliverables.filter((d) => d.status === stage).length,
  }));
  const maxStageCount = Math.max(1, ...stageCounts.map((s) => s.count));

  return (
    <div className="space-y-8 pb-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="success">Automation Engine Active</Badge>
            <span className="text-xs text-zinc-400 font-medium">Invode Command Center</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-zinc-900">Workspace Overview</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Real-time health of your campaigns, creator pipeline, approvals, and payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/dashboard/automations">
            <Button variant="outline" className="gap-2 bg-white">
              <Zap className="w-4 h-4 text-amber-500" />
              Automations
            </Button>
          </Link>
          <Link href="/dashboard/creators?new=1">
            <Button variant="outline" className="gap-2 bg-white">
              <Plus className="w-4 h-4" />
              Add Creator
            </Button>
          </Link>
          <Link href="/dashboard/campaigns?new=1">
            <Button className="bg-zinc-900 text-white hover:bg-zinc-800 gap-2">
              <Plus className="w-4 h-4" />
              New Campaign
            </Button>
          </Link>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          href="/dashboard/campaigns"
          className="group bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Active Campaigns</span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-zinc-900">{activeCampaigns.length}</span>
            <span className="text-xs font-medium text-zinc-400">/ {campaigns.length} total</span>
          </div>
          <div className="mt-2 text-xs text-zinc-500 flex items-center justify-between">
            <span>Managed budget: {formatINR(totalBudget)}</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </Link>

        <Link
          href="/dashboard/creators"
          className="group bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Talent Network</span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-zinc-900">{creators.length}</span>
            <span className="text-xs font-medium text-zinc-400">creators in CRM</span>
          </div>
          <div className="mt-2 text-xs text-zinc-500 flex items-center justify-between">
            <span>{deliverables.length} active pipeline placements</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </Link>

        <Link
          href="/dashboard/approvals"
          className="group bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Pending Approvals</span>
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CheckSquare className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-zinc-900">{pendingApprovals.length}</span>
            <span className="text-xs font-medium text-zinc-400">awaiting review</span>
          </div>
          <div className="mt-2 text-xs text-zinc-500 flex items-center justify-between">
            <span>{approvals.filter((a) => a.status === 'Approved').length} approved assets</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </Link>

        <Link
          href="/dashboard/reports"
          className="group bg-zinc-950 text-white p-5 rounded-2xl border border-zinc-800 shadow-sm hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Campaign Reach</span>
            <span className="w-9 h-9 rounded-xl bg-zinc-800 text-zinc-200 flex items-center justify-center">
              <Eye className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black">{formatCompactNumber(totalViews)}</span>
            <span className="text-xs font-medium text-zinc-400">views</span>
          </div>
          <div className="mt-2 text-xs text-zinc-400 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Avg ER: {avgER}%
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </Link>
      </div>

      {/* Funnel + Urgent Action Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* 9-Stage Pipeline Funnel */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-bold text-zinc-900">9-Stage Creator Pipeline Funnel</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Distribution of all creator placements across active workflow stages.
              </p>
            </div>
            <Link href="/dashboard/campaigns" className="text-xs font-semibold text-zinc-700 hover:text-zinc-900">
              Open Campaigns →
            </Link>
          </div>

          {deliverables.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-zinc-200 rounded-xl bg-zinc-50/50">
              <p className="text-sm text-zinc-500">No creators assigned to campaigns yet.</p>
              <Link href="/dashboard/campaigns">
                <Button variant="outline" size="sm" className="mt-3">
                  Assign Creators to a Campaign
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {stageCounts.map(({ stage, count }) => {
                const pct = Math.round((count / maxStageCount) * 100);
                const isDone = stage === 'Posted' || stage === 'Completed';
                return (
                  <div key={stage} className="flex items-center gap-3">
                    <div className="w-32 text-xs font-semibold text-zinc-600 truncate">{stage}</div>
                    <div className="flex-1 h-6 bg-zinc-100 rounded-lg overflow-hidden relative">
                      <div
                        style={{ width: `${count > 0 ? Math.max(8, pct) : 0}%` }}
                        className={`h-full rounded-lg transition-all duration-500 ${
                          isDone ? 'bg-emerald-500' : 'bg-zinc-900'
                        }`}
                      />
                    </div>
                    <div className="w-8 text-right text-xs font-bold text-zinc-900">{count}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Required / Finance Alert Panel */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs flex flex-col">
          <h2 className="text-base font-bold text-zinc-900 mb-1">Action Center</h2>
          <p className="text-xs text-zinc-500 mb-5">Items needing your team&apos;s attention.</p>

          <div className="space-y-3 flex-1">
            <Link
              href="/dashboard/approvals"
              className="flex items-center justify-between p-3.5 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Content Reviews</div>
                  <div className="text-xs text-zinc-500">{pendingApprovals.length} pending deliverables</div>
                </div>
              </div>
              <Badge variant={pendingApprovals.length > 0 ? 'warning' : 'secondary'}>
                {pendingApprovals.length}
              </Badge>
            </Link>

            <Link
              href="/dashboard/payments"
              className="flex items-center justify-between p-3.5 rounded-xl border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Outstanding Payouts</div>
                  <div className="text-xs text-zinc-500">{formatINR(totalOutstanding)} pending</div>
                </div>
              </div>
              <Badge variant={overduePayments.length > 0 ? 'danger' : 'secondary'}>
                {pendingPayments.length}
              </Badge>
            </Link>

            {overduePayments.length > 0 && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">{overduePayments.length} overdue payout(s)</span> past due date.
                  Review in Payments Ledger.
                </div>
              </div>
            )}

            <Link
              href="/dashboard/automations"
              className="flex items-center justify-between p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/70 hover:bg-zinc-100 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Automation & Outreach</div>
                  <div className="text-xs text-zinc-500">Templates, triggers & contracts</div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-zinc-400" />
            </Link>

            {userId && (
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/apply/${userId}`;
                  navigator.clipboard.writeText(url);
                  toast({
                    title: 'Creator Intake Link Copied',
                    description: 'Creators can apply directly into your Talent Network CRM.',
                    variant: 'success',
                  });
                }}
                className="w-full flex items-center justify-between p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 transition-all text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-emerald-950">Creator Application Link</div>
                    <div className="text-xs text-emerald-700">Copy public intake form for your bio</div>
                  </div>
                </div>
                <Badge variant="success">Copy</Badge>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottleneck & Follow-Up Radar */}
      {deliverables.length > 0 && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Radar className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-bold text-zinc-900">Bottleneck &amp; Follow-Up Radar</h2>
            </div>
            <span className="text-xs text-zinc-500">
              Creators waiting in Reached Out, Negotiating, or Product Sent stages
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                stage: 'Reached Out',
                label: 'Awaiting Reply',
                hint: 'Send a quick WhatsApp follow-up',
                color: 'border-l-blue-500',
              },
              {
                stage: 'Negotiating',
                label: 'Fee / SOW Pending',
                hint: 'Lock agreed fee or issue SOW contract',
                color: 'border-l-amber-500',
              },
              {
                stage: 'Product Sent',
                label: 'Draft Due Soon',
                hint: 'Share Creator Portal link for draft upload',
                color: 'border-l-violet-500',
              },
            ].map((bucket) => {
              const items = deliverables.filter((d) => d.status === bucket.stage);
              return (
                <div
                  key={bucket.stage}
                  className={`p-4 rounded-xl bg-zinc-50 border border-zinc-200 border-l-4 ${bucket.color} flex flex-col justify-between gap-2`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                        {bucket.label}
                      </span>
                      <Badge variant="secondary">{items.length}</Badge>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1">{bucket.hint}</p>
                  </div>
                  {items.length > 0 ? (
                    <div className="pt-2 border-t border-zinc-200/70 space-y-1">
                      {items.slice(0, 3).map((it) => (
                        <Link
                          key={it.id}
                          href={`/dashboard/campaigns/${it.campaigns?.id || it.campaign_id || ''}`}
                          className="text-xs font-semibold text-zinc-800 hover:text-blue-600 flex items-center justify-between truncate"
                        >
                          <span className="truncate">{it.creators?.name || 'Creator'}</span>
                          <span className="text-[10px] text-zinc-400 shrink-0 ml-2">
                            {it.campaigns?.name || ''}
                          </span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-zinc-400 pt-1">All clear</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Grid: Recent Campaigns & Activity Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-zinc-900">Recent Campaigns</h2>
            <Link href="/dashboard/campaigns" className="text-xs font-semibold text-zinc-600 hover:text-zinc-900">
              View All →
            </Link>
          </div>
          {campaigns.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500">No campaigns created yet.</div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {campaigns.slice(0, 5).map((camp) => (
                <Link
                  key={camp.id}
                  href={`/dashboard/campaigns/${camp.id}`}
                  className="py-3 flex items-center justify-between hover:bg-zinc-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-900 truncate">{camp.name}</div>
                    <div className="text-xs text-zinc-500 truncate">
                      {camp.client_brand || 'Brand Workspace'} • {camp.platform || 'Multi-platform'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold text-zinc-700">{formatINR(camp.budget)}</span>
                    <Badge
                      variant={
                        camp.status === 'Active'
                          ? 'success'
                          : camp.status === 'Completed'
                          ? 'info'
                          : 'secondary'
                      }
                    >
                      {camp.status}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-zinc-400" />
              Recent Automation & Audit Activity
            </h2>
          </div>
          {activityLogs.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              No activity logs yet. Move a creator card or log a payout to see live tracking.
            </div>
          ) : (
            <div className="space-y-4">
              {activityLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="flex items-start gap-3 text-sm">
                  <span className="w-2 h-2 rounded-full bg-zinc-900 mt-2 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-zinc-900 font-medium leading-snug">{log.details}</div>
                    <div className="text-xs text-zinc-400 mt-0.5 flex items-center gap-2">
                      <span className="bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded font-medium">
                        {log.action_type}
                      </span>
                      <span>{new Date(log.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
