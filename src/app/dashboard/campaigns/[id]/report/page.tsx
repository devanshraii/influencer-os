'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { InvodeLogo } from '@/components/ui/invode-logo';
import { formatINR, formatCompactNumber } from '@/lib/format';
import { ArrowLeft, Printer, ExternalLink, EyeOff, Eye } from 'lucide-react';

type ReportRecord = {
  id: string;
  status: string;
  agreed_fee?: number;
  post_url?: string;
  tracking_code?: string;
  views?: number;
  likes?: number;
  comments?: number;
  creators?: { name?: string; niche_category?: string; follower_count?: number; pricing?: number };
};

type ReportCampaign = {
  id: string;
  name: string;
  client_brand?: string;
  platform?: string;
  budget?: number;
  status: string;
  start_date?: string;
  end_date?: string;
};

export default function CampaignClientReportPage() {
  const params = useParams();
  const router = useRouter();
  const campaignId = params.id as string;

  const [campaign, setCampaign] = useState<ReportCampaign | null>(null);
  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [hideFinancials, setHideFinancials] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId || !active) return;

        const [campRes, pipeRes] = await Promise.all([
          fetch(`/api/campaigns?id=${campaignId}&userId=${userId}`),
          fetch(`/api/campaign-creators?campaignId=${campaignId}&userId=${userId}`),
        ]);

        if (!active) return;
        if (campRes.ok) setCampaign((await campRes.json()).campaign);
        if (pipeRes.ok) setRecords((await pipeRes.json()).records || []);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [campaignId]);

  if (isLoading) return <div className="p-8 text-zinc-500 text-sm">Preparing client campaign report...</div>;
  if (!campaign) return <div className="p-8 text-red-600 text-sm">Campaign not found.</div>;

  const totalViews = records.reduce((s, r) => s + Number(r.views || 0), 0);
  const totalEngagements = records.reduce((s, r) => s + Number(r.likes || 0) + Number(r.comments || 0), 0);
  const avgER = totalViews > 0 ? ((totalEngagements / totalViews) * 100).toFixed(2) : '0.00';
  const totalSpend = records.reduce((s, r) => s + Number(r.agreed_fee ?? r.creators?.pricing ?? 0), 0);
  const avgCPM = totalViews > 0 ? ((totalSpend / totalViews) * 1000).toFixed(2) : '0.00';
  const liveCount = records.filter((r) => r.status === 'Posted' || r.status === 'Completed').length;

  return (
    <div className="min-h-screen bg-zinc-100 py-8 px-4 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" onClick={() => router.back()} className="gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Pipeline
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHideFinancials((h) => !h)}
            className="bg-white gap-1.5"
          >
            {hideFinancials ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {hideFinancials ? 'Show Costs & CPM' : 'Hide Costs (Client Safe)'}
          </Button>
          <Button onClick={() => window.print()} size="sm" className="bg-zinc-900 text-white gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Print / Save PDF
          </Button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto bg-white border border-zinc-200 rounded-2xl print:rounded-none print:border-none shadow-xl print:shadow-none p-8 sm:p-12 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-zinc-400">
              {campaign.client_brand || 'Brand Campaign'} • Executive Performance Report
            </div>
            <h1 className="text-3xl font-black text-zinc-900 tracking-tight mt-1">{campaign.name}</h1>
            <p className="text-xs text-zinc-500 mt-1">
              Platform: {campaign.platform || 'Multi-platform'} • Status: {campaign.status}
            </p>
          </div>
          <div className="text-right">
            <InvodeLogo theme="light" size="sm" subtitle="Creator OS" />
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
            <div className="text-[11px] font-bold uppercase text-zinc-500">Creators Live</div>
            <div className="text-2xl font-black text-zinc-900 mt-1">
              {liveCount} / {records.length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
            <div className="text-[11px] font-bold uppercase text-zinc-500">Total Views</div>
            <div className="text-2xl font-black text-blue-600 mt-1">{formatCompactNumber(totalViews)}</div>
          </div>
          <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
            <div className="text-[11px] font-bold uppercase text-zinc-500">Avg. Eng. Rate</div>
            <div className="text-2xl font-black text-emerald-600 mt-1">{avgER}%</div>
          </div>
          {!hideFinancials ? (
            <div className="p-4 rounded-xl bg-zinc-950 text-white">
              <div className="text-[11px] font-bold uppercase text-zinc-400">Campaign CPM</div>
              <div className="text-2xl font-black mt-1">₹{avgCPM}</div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
              <div className="text-[11px] font-bold uppercase text-zinc-500">Total Engagements</div>
              <div className="text-2xl font-black text-amber-600 mt-1">{formatCompactNumber(totalEngagements)}</div>
            </div>
          )}
        </div>

        {/* Creator Deliverables Breakdown */}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500 mb-3">
            Creator Roster &amp; Deliverable Results
          </h2>
          <div className="border border-zinc-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs font-bold text-zinc-500 uppercase">
                <tr>
                  <th className="py-3 px-4">Creator</th>
                  <th className="py-3 px-4">Stage</th>
                  {!hideFinancials && <th className="py-3 px-4 text-right">Fee</th>}
                  <th className="py-3 px-4 text-right">Views</th>
                  <th className="py-3 px-4 text-right">Engagements</th>
                  <th className="py-3 px-4 text-right">Live Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {records.map((r) => {
                  const eng = Number(r.likes || 0) + Number(r.comments || 0);
                  const fee = Number(r.agreed_fee ?? r.creators?.pricing ?? 0);
                  return (
                    <tr key={r.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-zinc-900">{r.creators?.name || 'Creator'}</div>
                        <div className="text-xs text-zinc-500">{r.creators?.niche_category || 'General'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={r.status === 'Posted' || r.status === 'Completed' ? 'success' : 'secondary'}>
                          {r.status}
                        </Badge>
                      </td>
                      {!hideFinancials && (
                        <td className="py-3 px-4 text-right font-semibold text-zinc-900">{formatINR(fee)}</td>
                      )}
                      <td className="py-3 px-4 text-right font-semibold text-zinc-900">
                        {formatCompactNumber(r.views || 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-zinc-700">
                        {formatCompactNumber(eng)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {r.post_url ? (
                          <a
                            href={r.post_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                          >
                            View Post <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-zinc-400">Pending</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
