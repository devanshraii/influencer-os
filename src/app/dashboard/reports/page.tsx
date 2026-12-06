'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { formatINR, formatCompactNumber, downloadCSV } from '@/lib/format';
import { Download, Trophy } from 'lucide-react';

type Campaign = { id: string; name: string; budget: number; status: string };
type Payment = { id: string; amount: number; status: string; campaign_id: string };
type ReportDeliverable = {
  id: string;
  status: string;
  agreed_fee?: number;
  views?: number;
  likes?: number;
  comments?: number;
  campaigns?: { name?: string };
  creators?: { name?: string; pricing?: number };
};

export default function ReportsPage() {
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [deliverables, setDeliverables] = useState<ReportDeliverable[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCampaignFilter, setSelectedCampaignFilter] = useState('All');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('All');

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId || !active) return;

        const res = await fetch(`/api/reports?userId=${userId}`);
        if (!res.ok) throw new Error('Failed to load analytics');
        const data = await res.json();
        if (!active) return;

        setCampaigns(data.campaigns || []);
        setPayments(data.payments || []);
        setDeliverables(data.deliverables || []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load reports');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const handleLocalChange = (id: string, field: string, value: string) => {
    const numValue = value === '' ? 0 : parseInt(value, 10) || 0;
    setDeliverables((prev) => prev.map((d) => (d.id === id ? { ...d, [field]: numValue } : d)));
  };

  const saveMetricToDatabase = async (id: string, field: string, value: string) => {
    const numValue = value === '' ? 0 : parseInt(value, 10) || 0;
    try {
      const res = await fetch('/api/campaign-creators', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, [field]: numValue }),
      });
      if (!res.ok) throw new Error('Failed to save');
      toast({ title: 'Metric saved', variant: 'success' });
    } catch {
      toast({ title: 'Could not save metric', variant: 'error' });
    }
  };

  if (isLoading) return <div className="p-8 text-zinc-500 font-medium">Compiling agency analytics...</div>;
  if (error) return <div className="p-8 text-red-600">Error: {error}</div>;

  const totalCampaigns = campaigns.length;
  const activeCampaigns = campaigns.filter((c) => c.status === 'Active').length;
  const totalBudget = campaigns.reduce((sum, c) => sum + (Number(c.budget) || 0), 0);
  const totalPaid = payments.filter((p) => p.status === 'Paid').reduce((sum, p) => sum + Number(p.amount), 0);
  const totalPending = payments.filter((p) => p.status === 'Pending').reduce((sum, p) => sum + Number(p.amount), 0);
  const totalAllocated = totalPaid + totalPending;
  const budgetRemaining = Math.max(0, totalBudget - totalAllocated);
  const utilizationPercentage = totalBudget > 0 ? Math.min(100, Math.round((totalAllocated / totalBudget) * 100)) : 0;

  const uniqueCampaigns = Array.from(new Set(deliverables.map((d) => d.campaigns?.name).filter(Boolean))) as string[];

  const filteredDeliverables = deliverables.filter((item) => {
    const matchesCampaign = selectedCampaignFilter === 'All' || item.campaigns?.name === selectedCampaignFilter;
    const isLive = item.status === 'Posted' || item.status === 'Completed';
    const matchesStatus =
      selectedStatusFilter === 'All' ||
      (selectedStatusFilter === 'Live' && isLive) ||
      (selectedStatusFilter === 'Projections' && !isLive);
    return matchesCampaign && matchesStatus;
  });

  const getCost = (d: ReportDeliverable) => Number(d.agreed_fee ?? d.creators?.pricing ?? 0);

  const totalPerformanceSpend = filteredDeliverables.reduce((sum, d) => sum + getCost(d), 0);
  const totalViews = filteredDeliverables.reduce((sum, d) => sum + (d.views || 0), 0);
  const totalEngagements = filteredDeliverables.reduce((sum, d) => sum + (d.likes || 0) + (d.comments || 0), 0);

  const avgCPM = totalViews > 0 ? ((totalPerformanceSpend / totalViews) * 1000).toFixed(2) : '0.00';
  const avgCPE = totalEngagements > 0 ? (totalPerformanceSpend / totalEngagements).toFixed(2) : '0.00';
  const avgER = totalViews > 0 ? ((totalEngagements / totalViews) * 100).toFixed(2) : '0.00';

  const topCreators = [...filteredDeliverables]
    .filter((d) => (d.views || 0) > 0)
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 5);

  const handleExportAnalytics = () => {
    const headers = ['Creator', 'Campaign', 'Status', 'Cost (INR)', 'Views', 'Likes', 'Comments', 'ER (%)', 'CPM (INR)'];
    const rows = filteredDeliverables.map((item) => {
      const cost = getCost(item);
      const views = item.views || 0;
      const eng = (item.likes || 0) + (item.comments || 0);
      const er = views > 0 ? ((eng / views) * 100).toFixed(2) : '0.00';
      const cpm = views > 0 ? ((cost / views) * 1000).toFixed(2) : '0.00';
      return [item.creators?.name || '', item.campaigns?.name || '', item.status, cost, views, item.likes || 0, item.comments || 0, er, cpm];
    });
    downloadCSV('invode_roi_analytics.csv', headers, rows);
    toast({ title: 'Exported ROI report CSV', variant: 'success' });
  };

  return (
    <div className="space-y-10 pb-12">
      {/* SECTION 1: FINANCIAL REPORTS */}
      <section className="space-y-6">
        <div className="border-b border-zinc-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Financial & ROI Analytics</h1>
            <p className="text-sm text-zinc-500 mt-0.5">
              Cash flow, campaign P&amp;L margins, and creator performance ROI.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleExportAnalytics} className="bg-white gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export ROI CSV
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
            <div className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Total Managed Budget</div>
            <div className="text-2xl font-black text-zinc-900 mt-1">{formatINR(totalBudget)}</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs border-l-4 border-l-emerald-500">
            <div className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Total Disbursed</div>
            <div className="text-2xl font-black text-emerald-600 mt-1">{formatINR(totalPaid)}</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs border-l-4 border-l-amber-500">
            <div className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Pending Liability</div>
            <div className="text-2xl font-black text-amber-600 mt-1">{formatINR(totalPending)}</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
            <div className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Active Campaigns</div>
            <div className="text-2xl font-black text-zinc-900 mt-1">
              {activeCampaigns} <span className="text-sm font-medium text-zinc-400">/ {totalCampaigns}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Budget Utilization + Bar Chart */}
          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-xs space-y-5">
            <div>
              <h3 className="text-base font-bold text-zinc-900">Overall Budget Utilization</h3>
              <p className="text-xs text-zinc-500">Disbursed vs. pending vs. unallocated capital.</p>
            </div>

            <div className="w-full h-7 bg-zinc-100 rounded-full overflow-hidden flex shadow-inner">
              <div
                style={{ width: `${totalBudget > 0 ? (totalPaid / totalBudget) * 100 : 0}%` }}
                className="bg-emerald-500 h-full flex items-center justify-center text-[11px] text-white font-bold transition-all duration-500"
              >
                {totalPaid > 0 && `${Math.round((totalPaid / totalBudget) * 100)}%`}
              </div>
              <div
                style={{ width: `${totalBudget > 0 ? (totalPending / totalBudget) * 100 : 0}%` }}
                className="bg-amber-400 h-full flex items-center justify-center text-[11px] text-white font-bold transition-all duration-500"
              >
                {totalPending > 0 && `${Math.round((totalPending / totalBudget) * 100)}%`}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between text-xs font-medium text-zinc-600 gap-2">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full" /> Disbursed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-amber-400 rounded-full" /> Pending
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-zinc-200 rounded-full" /> Remaining ({formatINR(budgetRemaining)})
                </span>
              </div>
              <Badge variant="secondary">{utilizationPercentage}% Utilized</Badge>
            </div>

            {/* Campaign Spend Visual Bars */}
            {campaigns.length > 0 && (
              <div className="pt-4 border-t border-zinc-100 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Spend vs. Budget by Campaign
                </div>
                {campaigns.slice(0, 5).map((camp) => {
                  const campSpend = payments
                    .filter((p) => p.campaign_id === camp.id)
                    .reduce((s, p) => s + Number(p.amount), 0);
                  const b = Number(camp.budget || 0);
                  const pct = b > 0 ? Math.min(100, Math.round((campSpend / b) * 100)) : 0;
                  return (
                    <div key={camp.id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-zinc-800 truncate max-w-[60%]">{camp.name}</span>
                        <span className="text-zinc-500">
                          {formatINR(campSpend)} / {formatINR(b)}
                        </span>
                      </div>
                      <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full ${campSpend > b && b > 0 ? 'bg-red-500' : 'bg-zinc-900'}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Campaign P&L Table */}
          <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-xs overflow-hidden flex flex-col">
            <h3 className="text-base font-bold text-zinc-900 mb-4">Campaign Level P&amp;L</h3>
            <div className="overflow-x-auto overflow-y-auto max-h-[300px]">
              <table className="min-w-full divide-y divide-zinc-200">
                <thead className="bg-white sticky top-0">
                  <tr>
                    <th className="px-4 py-2 text-left text-[11px] font-bold text-zinc-400 uppercase">Campaign</th>
                    <th className="px-4 py-2 text-right text-[11px] font-bold text-zinc-400 uppercase">Budget</th>
                    <th className="px-4 py-2 text-right text-[11px] font-bold text-zinc-400 uppercase">Spend</th>
                    <th className="px-4 py-2 text-right text-[11px] font-bold text-zinc-400 uppercase">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-sm text-zinc-500">
                        No campaigns available.
                      </td>
                    </tr>
                  ) : (
                    campaigns.map((campaign) => {
                      const campaignSpend = payments
                        .filter((p) => p.campaign_id === campaign.id)
                        .reduce((sum, p) => sum + Number(p.amount), 0);
                      const margin = (campaign.budget || 0) - campaignSpend;
                      const isOverBudget = margin < 0;

                      return (
                        <tr key={campaign.id} className="hover:bg-zinc-50">
                          <td className="px-4 py-3 whitespace-nowrap font-bold text-zinc-900 text-sm">{campaign.name}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-zinc-600">
                            {formatINR(campaign.budget)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-zinc-600">
                            {formatINR(campaignSpend)}
                          </td>
                          <td
                            className={`px-4 py-3 whitespace-nowrap text-right text-sm font-bold ${
                              isOverBudget ? 'text-red-600' : 'text-emerald-600'
                            }`}
                          >
                            {isOverBudget ? '-' : '+'}
                            {formatINR(Math.abs(margin))}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: PERFORMANCE ANALYTICS */}
      <section className="space-y-6 pt-8 border-t border-zinc-200">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 tracking-tight">Campaign Performance &amp; ROI</h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            Calculated using Agreed Fee (falling back to CRM rate) across filtered placements.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
            <div className="text-[11px] font-bold text-zinc-500 uppercase">Total Views</div>
            <div className="text-2xl font-black text-blue-600 mt-1">{formatCompactNumber(totalViews)}</div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
            <div className="text-[11px] font-bold text-zinc-500 uppercase">Engagements</div>
            <div className="text-2xl font-black text-amber-500 mt-1">{formatCompactNumber(totalEngagements)}</div>
          </div>
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-5 shadow-sm">
            <div className="text-[11px] font-bold text-zinc-400 uppercase">Avg. ER</div>
            <div className="text-2xl font-black mt-1">{avgER}%</div>
          </div>
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-5 shadow-sm">
            <div className="text-[11px] font-bold text-zinc-400 uppercase">Avg. CPM</div>
            <div className="text-2xl font-black mt-1">₹{avgCPM}</div>
          </div>
          <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-5 shadow-sm">
            <div className="text-[11px] font-bold text-zinc-400 uppercase">Avg. CPE</div>
            <div className="text-2xl font-black mt-1">₹{avgCPE}</div>
          </div>
        </div>

        {topCreators.length > 0 && (
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-amber-500" /> Top Performing Creators (by Reach)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {topCreators.map((tc, idx) => (
                <div key={tc.id} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <div className="text-[10px] font-bold text-zinc-400">#{idx + 1}</div>
                  <div className="text-sm font-bold text-zinc-900 truncate">{tc.creators?.name}</div>
                  <div className="text-xs text-zinc-500 truncate">{tc.campaigns?.name}</div>
                  <div className="text-xs font-bold text-blue-600 mt-1.5">{formatCompactNumber(tc.views)} views</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs overflow-hidden flex flex-col">
          <div className="p-4 border-b border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Deliverable Metric Tracker</h3>
              <p className="text-xs text-zinc-500">Edit views, likes, or comments inline; saves automatically on blur.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                className="text-xs font-medium bg-white border border-zinc-300 text-zinc-700 rounded-lg px-3 py-1.5"
                value={selectedCampaignFilter}
                onChange={(e) => setSelectedCampaignFilter(e.target.value)}
              >
                <option value="All">All Campaigns</option>
                {uniqueCampaigns.map((camp) => (
                  <option key={camp} value={camp}>
                    {camp}
                  </option>
                ))}
              </select>

              <select
                className="text-xs font-medium bg-white border border-zinc-300 text-zinc-700 rounded-lg px-3 py-1.5"
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Live">Live (Posted / Completed)</option>
                <option value="Projections">Pipeline Projections</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[550px] overflow-y-auto">
            <table className="min-w-full divide-y divide-zinc-200">
              <thead className="bg-white sticky top-0 z-10 shadow-xs">
                <tr>
                  <th className="px-6 py-3.5 text-left text-[11px] font-bold text-zinc-400 uppercase">Creator &amp; Campaign</th>
                  <th className="px-6 py-3 text-left text-[11px] font-bold text-zinc-400 uppercase">Cost</th>
                  <th className="px-6 py-3 text-left text-[11px] font-bold text-blue-500 uppercase">Views</th>
                  <th className="px-6 py-3 text-left text-[11px] font-bold text-amber-500 uppercase">Likes</th>
                  <th className="px-6 py-3 text-left text-[11px] font-bold text-emerald-500 uppercase">Comments</th>
                  <th className="px-6 py-3 text-right text-[11px] font-bold text-zinc-400 uppercase">ER</th>
                  <th className="px-6 py-3 text-right text-[11px] font-bold text-zinc-400 uppercase">CPM</th>
                  <th className="px-6 py-3 text-right text-[11px] font-bold text-zinc-400 uppercase">Efficiency</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-zinc-100">
                {filteredDeliverables.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-zinc-500">
                      No deliverables match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredDeliverables.map((item) => {
                    const cost = getCost(item);
                    const views = item.views || 0;
                    const engagements = (item.likes || 0) + (item.comments || 0);
                    const itemCpm = views > 0 ? (cost / views) * 1000 : 0;
                    const itemER = views > 0 ? (engagements / views) * 100 : 0;
                    const isLive = item.status === 'Posted' || item.status === 'Completed';
                    const efficiency =
                      views === 0
                        ? { label: 'Pending Data', variant: 'secondary' as const }
                        : itemER >= 4 && itemCpm > 0 && itemCpm <= 250
                        ? { label: 'Scale Partner', variant: 'success' as const }
                        : views >= 100000
                        ? { label: 'High Reach', variant: 'info' as const }
                        : itemCpm > 500
                        ? { label: 'High CPM', variant: 'danger' as const }
                        : { label: 'On Track', variant: 'secondary' as const };

                    return (
                      <tr key={item.id} className="hover:bg-zinc-50">
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <div className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                            {item.creators?.name || 'Unknown'}
                            {!isLive && <Badge variant="secondary" className="text-[10px]">Pipeline</Badge>}
                          </div>
                          <div className="text-xs text-zinc-500 truncate max-w-[200px]">
                            {item.campaigns?.name || 'Campaign'}
                          </div>
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-sm font-bold text-zinc-700">
                          {formatINR(cost)}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <input
                            type="number"
                            value={item.views || ''}
                            placeholder="0"
                            onChange={(e) => handleLocalChange(item.id, 'views', e.target.value)}
                            onBlur={(e) => saveMetricToDatabase(item.id, 'views', e.target.value)}
                            className="w-24 bg-zinc-100 border border-transparent focus:bg-white focus:border-blue-400 rounded-lg px-2.5 py-1.5 outline-none text-sm font-bold text-zinc-900"
                          />
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <input
                            type="number"
                            value={item.likes || ''}
                            placeholder="0"
                            onChange={(e) => handleLocalChange(item.id, 'likes', e.target.value)}
                            onBlur={(e) => saveMetricToDatabase(item.id, 'likes', e.target.value)}
                            className="w-24 bg-zinc-100 border border-transparent focus:bg-white focus:border-amber-400 rounded-lg px-2.5 py-1.5 outline-none text-sm font-bold text-zinc-900"
                          />
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <input
                            type="number"
                            value={item.comments || ''}
                            placeholder="0"
                            onChange={(e) => handleLocalChange(item.id, 'comments', e.target.value)}
                            onBlur={(e) => saveMetricToDatabase(item.id, 'comments', e.target.value)}
                            className="w-24 bg-zinc-100 border border-transparent focus:bg-white focus:border-emerald-400 rounded-lg px-2.5 py-1.5 outline-none text-sm font-bold text-zinc-900"
                          />
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-right">
                          <Badge variant={itemER > 3 ? 'success' : 'secondary'}>{itemER.toFixed(2)}%</Badge>
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-right">
                          <Badge variant={itemCpm > 500 && views > 100 ? 'danger' : 'secondary'}>
                            ₹{itemCpm.toFixed(2)}
                          </Badge>
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-right">
                          <Badge variant={efficiency.variant}>{efficiency.label}</Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
