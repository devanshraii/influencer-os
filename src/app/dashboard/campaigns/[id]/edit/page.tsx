'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export default function EditCampaignPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const campaignId = params.id as string;

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    client_brand: '',
    platform: '',
    budget: '',
    status: 'Active',
    start_date: '',
    end_date: '',
    goals: '',
    brief: '',
  });

  useEffect(() => {
    const fetchCampaign = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId) {
          router.push('/login');
          return;
        }

        const res = await fetch(`/api/campaigns?id=${campaignId}&userId=${userId}`);
        if (!res.ok) throw new Error('Failed to fetch campaign details');

        const data = await res.json();
        const c = data.campaign;
        setFormData({
          name: c.name || '',
          client_brand: c.client_brand || '',
          platform: c.platform || '',
          budget: c.budget ? String(c.budget) : '',
          status: c.status || 'Active',
          start_date: c.start_date || '',
          end_date: c.end_date || '',
          goals: c.goals || '',
          brief: c.brief || '',
        });
      } catch (err) {
        toast({
          title: 'Error loading campaign',
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchCampaign();
  }, [campaignId, router, toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      const res = await fetch('/api/campaigns', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: campaignId,
          ...formData,
        }),
      });

      if (!res.ok) throw new Error('Failed to update campaign');

      toast({ title: 'Campaign settings updated', variant: 'success' });
      router.push(`/dashboard/campaigns/${campaignId}`);
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      const res = await fetch(`/api/campaigns?id=${campaignId}&userId=${userId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete campaign');
      toast({ title: 'Campaign deleted', variant: 'success' });
      router.push('/dashboard/campaigns');
    } catch {
      toast({ title: 'Failed to delete campaign', variant: 'error' });
      setIsDeleting(false);
    }
  };

  if (isLoading) return <div className="p-8 text-zinc-500">Loading campaign settings...</div>;

  return (
    <div className="max-w-2xl mx-auto py-6 pb-12">
      <ConfirmDialog
        open={showDeleteConfirm}
        title={`Delete "${formData.name}"?`}
        description="This permanently removes the campaign and all pipeline placements, approvals, and logs."
        confirmLabel="Delete Campaign"
        destructive
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      <div className="mb-6 flex items-center justify-between">
        <div>
          <Button variant="ghost" onClick={() => router.back()} className="mb-2 -ml-3 text-zinc-500">
            ← Back to Workspace
          </Button>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Edit Campaign Settings</h1>
          <p className="text-sm text-zinc-500">Update budget, dates, objectives, and brief details.</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowDeleteConfirm(true)}
          className="text-red-600 border-red-200 hover:bg-red-50"
        >
          Delete Campaign
        </Button>
      </div>

      <div className="bg-white border border-zinc-200 rounded-2xl p-6 shadow-xs">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Campaign Title *</Label>
              <Input
                id="name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="brand_name">Brand Name (Prepared For)</Label>
              <Input
                id="brand_name"
                value={formData.client_brand}
                onChange={(e) => setFormData({ ...formData, client_brand: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="platform">Platform</Label>
              <Input
                id="platform"
                value={formData.platform}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget">Total Budget (₹)</Label>
              <Input
                id="budget"
                type="number"
                value={formData.budget}
                onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                className="w-full h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                <option value="Draft">Draft</option>
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goals">Campaign Goals / KPIs</Label>
            <Input
              id="goals"
              value={formData.goals}
              onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
              placeholder="Target views, conversions, or brand awareness goals"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="brief">Campaign Brief</Label>
            <textarea
              id="brief"
              className="w-full min-h-[140px] rounded-xl border border-input p-3 text-sm outline-none resize-y"
              value={formData.brief}
              onChange={(e) => setFormData({ ...formData, brief: e.target.value })}
            />
          </div>

          <div className="pt-4 border-t border-zinc-100 flex items-center justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving} className="bg-zinc-900 text-white hover:bg-zinc-800">
              {isSaving ? 'Saving Changes...' : 'Save Campaign Details'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
