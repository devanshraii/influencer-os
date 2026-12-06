'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatINR, generateSmartCampaignBrief } from '@/lib/format';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Calendar,
  Users,
  Trash2,
  ArrowUpRight,
  Copy,
  Sparkles,
} from 'lucide-react';

type Campaign = {
  id: string;
  name: string;
  client_brand?: string;
  goals?: string;
  budget?: number;
  platform?: string;
  status: string;
  start_date?: string;
  end_date?: string;
  brief?: string;
  creator_count?: number;
  completed_count?: number;
  committed_spend?: number;
  paid_spend?: number;
  pending_spend?: number;
};

const STATUS_FILTERS = ['All', 'Active', 'Draft', 'Paused', 'Completed'] as const;

function CampaignsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(() => searchParams.get('new') === '1');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    client_brand: '',
    goals: '',
    budget: '',
    platform: 'Instagram',
    status: 'Active',
    start_date: '',
    end_date: '',
    brief: '',
  });

  const fetchCampaigns = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const res = await fetch(`/api/campaigns?userId=${userId}`);
      if (!res.ok) throw new Error('Failed to fetch campaigns');

      const data = await res.json();
      setCampaigns(data.campaigns || []);
    } catch (err) {
      toast({
        title: 'Unable to load campaigns',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId || !active) return;

        const res = await fetch(`/api/campaigns?userId=${userId}`);
        if (!res.ok) throw new Error('Failed to fetch campaigns');
        const data = await res.json();
        if (active) setCampaigns(data.campaigns || []);
      } catch (err) {
        if (active) {
          toast({
            title: 'Unable to load campaigns',
            description: err instanceof Error ? err.message : 'Please try again.',
            variant: 'error',
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          user_id: userId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create campaign');

      toast({
        title: 'Campaign created',
        description: `"${formData.name}" is ready for creator assignment.`,
        variant: 'success',
      });

      setFormData({
        name: '',
        client_brand: '',
        goals: '',
        budget: '',
        platform: 'Instagram',
        status: 'Active',
        start_date: '',
        end_date: '',
        brief: '',
      });
      setIsAdding(false);
      fetchCampaigns();
    } catch (err) {
      toast({
        title: 'Error creating campaign',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDuplicate = async (camp: Campaign, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${camp.name} (Copy)`,
          client_brand: camp.client_brand,
          goals: camp.goals,
          budget: camp.budget,
          platform: camp.platform,
          brief: camp.brief,
          status: 'Draft',
          user_id: userId,
        }),
      });
      if (!res.ok) throw new Error('Failed to duplicate campaign');
      toast({ title: 'Campaign duplicated as Draft', variant: 'success' });
      fetchCampaigns();
    } catch {
      toast({ title: 'Failed to duplicate campaign', variant: 'error' });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      const res = await fetch(`/api/campaigns?id=${deleteTarget.id}&userId=${userId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete campaign');
      toast({ title: 'Campaign deleted', variant: 'success' });
      setDeleteTarget(null);
      fetchCampaigns();
    } catch {
      toast({ title: 'Error deleting campaign', variant: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredCampaigns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return campaigns.filter((c) => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.client_brand || '').toLowerCase().includes(q) ||
        (c.platform || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [campaigns, searchTerm, statusFilter]);

  const getStatusVariant = (status: string) => {
    if (status === 'Completed') return 'info';
    if (status === 'Active') return 'success';
    if (status === 'Paused') return 'warning';
    return 'secondary';
  };

  return (
    <div className="space-y-6 pb-8">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This will permanently remove the campaign and all associated creator pipeline records, approvals, and logs."
        confirmLabel="Delete Campaign"
        destructive
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Campaigns</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Launch, monitor, and manage your influencer campaign pipelines.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid' ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-900'
              }`}
              title="Card Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'table' ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-900'
              }`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <Button
            onClick={() => setIsAdding(!isAdding)}
            className="bg-zinc-900 text-white hover:bg-zinc-800 gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {isAdding ? 'Close Form' : 'New Campaign'}
          </Button>
        </div>
      </div>

      {/* Create Campaign Drawer/Card */}
      {isAdding && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-zinc-900">Launch New Campaign</h2>
            <p className="text-xs text-zinc-500">Define budget, deliverables brief, and timeline.</p>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Campaign Name *</Label>
              <Input
                id="name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Diwali Mega Launch 2026"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="client_brand">Brand / Client</Label>
              <Input
                id="client_brand"
                value={formData.client_brand}
                onChange={(e) => setFormData({ ...formData, client_brand: e.target.value })}
                placeholder="e.g. Acme Skincare"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="platform">Primary Platform</Label>
              <Input
                id="platform"
                value={formData.platform}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                placeholder="e.g. Instagram Reels, YouTube"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="budget">Total Budget (₹)</Label>
                <Input
                  id="budget"
                  type="number"
                  min="0"
                  value={formData.budget}
                  onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                  placeholder="500000"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="status">Initial Status</Label>
                <select
                  id="status"
                  className="w-full h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                  <option value="Paused">Paused</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="start_date">Start Date</Label>
              <Input
                id="start_date"
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="end_date">End Date</Label>
              <Input
                id="end_date"
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="goals">Campaign Objective / KPIs</Label>
              <Input
                id="goals"
                value={formData.goals}
                onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
                placeholder="e.g. 500K Reels views, 3.5%+ engagement, 200 coupon redemptions"
              />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="brief">Creator Brief &amp; Talking Points</Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    const generated = generateSmartCampaignBrief({
                      name: formData.name || 'New Creator Campaign',
                      brand: formData.client_brand,
                      platform: formData.platform,
                      goals: formData.goals,
                    });
                    setFormData({ ...formData, brief: generated });
                    toast({ title: 'Smart campaign brief drafted!', variant: 'success' });
                  }}
                  className="gap-1 bg-zinc-50 text-xs"
                >
                  <Sparkles className="w-3 h-3 text-amber-500" /> Auto-Generate Brief
                </Button>
              </div>
              <textarea
                id="brief"
                className="w-full min-h-[120px] rounded-lg border border-input p-3 text-sm outline-none focus-visible:border-ring resize-y"
                value={formData.brief}
                onChange={(e) => setFormData({ ...formData, brief: e.target.value })}
                placeholder="Required deliverables, hashtags, brand guidelines, do's & don'ts..."
              />
            </div>
            <div className="sm:col-span-2 pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-zinc-900 text-white hover:bg-zinc-800">
                {isSubmitting ? 'Creating...' : 'Create Campaign'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search by campaign, brand, or platform..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 bg-white h-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {st}
              {st === 'All'
                ? ` (${campaigns.length})`
                : ` (${campaigns.filter((c) => c.status === st).length})`}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-white border border-zinc-200 rounded-2xl" />
          ))}
        </div>
      ) : filteredCampaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-sm font-medium text-zinc-600">
            {campaigns.length === 0 ? 'No campaigns created yet.' : 'No campaigns match your filters.'}
          </p>
          {campaigns.length === 0 && (
            <Button onClick={() => setIsAdding(true)} className="mt-4 bg-zinc-900 text-white">
              + Create Your First Campaign
            </Button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCampaigns.map((campaign) => {
            const creatorCount = campaign.creator_count || 0;
            const completedCount = campaign.completed_count || 0;
            const progress = creatorCount > 0 ? Math.round((completedCount / creatorCount) * 100) : 0;
            const budget = Number(campaign.budget || 0);
            const committed = Number(campaign.committed_spend || 0);
            const budgetPct = budget > 0 ? Math.min(100, Math.round((committed / budget) * 100)) : 0;

            return (
              <div
                key={campaign.id}
                onClick={() => router.push(`/dashboard/campaigns/${campaign.id}`)}
                className="group bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs hover:shadow-md hover:border-zinc-300 cursor-pointer transition-all flex flex-col"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 truncate">
                      {campaign.client_brand || 'Brand Workspace'}
                    </div>
                    <h3 className="text-lg font-bold text-zinc-900 truncate mt-0.5 group-hover:text-blue-600 transition-colors">
                      {campaign.name}
                    </h3>
                  </div>
                  <Badge variant={getStatusVariant(campaign.status)}>{campaign.status}</Badge>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                  <span className="bg-zinc-100 text-zinc-700 font-medium px-2 py-0.5 rounded-md">
                    {campaign.platform || 'Multi-platform'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {creatorCount} creators
                  </span>
                  {(campaign.start_date || campaign.end_date) && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {campaign.start_date ? new Date(campaign.start_date).toLocaleDateString() : 'TBD'}
                    </span>
                  )}
                </div>

                <div className="mt-5 space-y-2.5 flex-1">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-500 font-medium">Budget Committed</span>
                      <span className="font-bold text-zinc-900">
                        {formatINR(committed)} / {formatINR(budget)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${budgetPct}%` }}
                        className={`h-full rounded-full ${
                          committed > budget && budget > 0 ? 'bg-red-500' : 'bg-zinc-900'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-500 font-medium">Go-Live Progress</span>
                      <span className="font-bold text-zinc-900">{progress}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                      <div style={{ width: `${progress}%` }} className="h-full rounded-full bg-emerald-500" />
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-zinc-100 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => handleDuplicate(campaign, e)}
                      className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-md transition-colors"
                      title="Duplicate Campaign"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(campaign);
                      }}
                      className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                      title="Delete Campaign"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-xs font-semibold text-zinc-700 flex items-center gap-1 group-hover:text-zinc-950">
                    Open Workspace <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white shadow-xs overflow-hidden overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200">
            <thead className="bg-zinc-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Campaign</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Platform</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Creators</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Budget</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-zinc-100">
              {filteredCampaigns.map((campaign) => (
                <tr
                  key={campaign.id}
                  onClick={() => router.push(`/dashboard/campaigns/${campaign.id}`)}
                  className="hover:bg-zinc-50 cursor-pointer transition-colors"
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-bold text-zinc-900">{campaign.name}</div>
                    <div className="text-xs text-zinc-500">{campaign.client_brand || '-'}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-zinc-600">{campaign.platform || '-'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-zinc-900">
                    {campaign.completed_count || 0} / {campaign.creator_count || 0} live
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-zinc-900">
                    {campaign.budget ? formatINR(campaign.budget) : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Badge variant={getStatusVariant(campaign.status)}>{campaign.status}</Badge>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm space-x-1">
                    <button
                      onClick={(e) => handleDuplicate(campaign, e)}
                      className="p-1.5 text-zinc-400 hover:text-zinc-800 rounded"
                      title="Duplicate"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(campaign);
                      }}
                      className="p-1.5 text-zinc-400 hover:text-red-600 rounded"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function CampaignsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-zinc-500 text-sm">Loading campaigns...</div>}>
      <CampaignsContent />
    </Suspense>
  );
}
