'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { supabase } from '@/library/supabase';
import { buildWhatsAppUrl, buildMailtoUrl, getEmbedPreviewUrl, validateExternalMediaUrl } from '@/lib/format';
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  MessageCircle,
  Mail,
  Eye,
  Trash2,
  Search,
  X,
  Plus,
} from 'lucide-react';

type ApprovalItem = {
  id: string;
  deliverable_type: string;
  asset_url: string;
  caption?: string;
  feedback?: string;
  status: string;
  created_at?: string;
  campaign_creators?: {
    id: string;
    creators?: { id?: string; name?: string; phone_number?: string; email?: string };
    campaigns?: { id?: string; name?: string; client_brand?: string };
  };
};

type PlacementOption = {
  id: string;
  status: string;
  creators?: { name?: string };
  campaigns?: { name?: string };
};

export default function ApprovalsPage() {
  const { toast } = useToast();
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [placements, setPlacements] = useState<PlacementOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [campaignFilter, setCampaignFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [previewItem, setPreviewItem] = useState<ApprovalItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApprovalItem | null>(null);

  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitForm, setSubmitForm] = useState({
    campaign_creator_id: '',
    deliverable_type: 'Instagram Reel',
    drive_link: '',
    caption: '',
  });

  const fetchApprovals = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const res = await fetch(`/api/approvals?userId=${userId}`);
      if (!res.ok) throw new Error('Failed to fetch approvals queue');

      const data = await res.json();
      const rows: ApprovalItem[] = data.approvals || [];
      setApprovals(rows);
      const fbMap: Record<string, string> = {};
      rows.forEach((r) => {
        if (r.feedback) fbMap[r.id] = r.feedback;
      });
      setFeedbackDrafts(fbMap);
    } catch (err) {
      toast({
        title: 'Error loading approvals',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId || !active) return;

        const [res, repRes] = await Promise.all([
          fetch(`/api/approvals?userId=${userId}`),
          fetch(`/api/reports?userId=${userId}`),
        ]);
        if (!res.ok) throw new Error('Failed to fetch approvals queue');

        const data = await res.json();
        if (!active) return;
        const rows: ApprovalItem[] = data.approvals || [];
        setApprovals(rows);
        const fbMap: Record<string, string> = {};
        rows.forEach((r) => {
          if (r.feedback) fbMap[r.id] = r.feedback;
        });
        setFeedbackDrafts(fbMap);
        if (repRes.ok) {
          setPlacements((await repRes.json()).deliverables || []);
        }
      } catch (err) {
        if (active) {
          toast({
            title: 'Error loading approvals',
            description: err instanceof Error ? err.message : undefined,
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

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    const feedback = feedbackDrafts[id] || '';
    setApprovals((prev) => prev.map((app) => (app.id === id ? { ...app, status: newStatus, feedback } : app)));

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/approvals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status: newStatus,
          feedback,
          user_id: userId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update');

      toast({
        title: `Marked as ${newStatus}`,
        description: data.automationTriggered || undefined,
        variant: newStatus === 'Approved' ? 'success' : 'info',
      });
    } catch {
      toast({ title: 'Update failed', variant: 'error' });
      fetchApprovals();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch(`/api/approvals?id=${deleteTarget.id}&userId=${userId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      toast({ title: 'Approval entry removed', variant: 'info' });
      setDeleteTarget(null);
      fetchApprovals();
    } catch {
      toast({ title: 'Failed to delete entry', variant: 'error' });
    }
  };

  const openWhatsApp = (item: ApprovalItem, status: 'Approved' | 'Changes Requested') => {
    const creator = item.campaign_creators?.creators;
    const campaign = item.campaign_creators?.campaigns;
    const phone = creator?.phone_number;
    if (!phone) {
      toast({ title: 'No phone number saved for this creator', variant: 'error' });
      return;
    }

    const creatorName = creator?.name || 'there';
    const campaignName = campaign?.name || 'our campaign';
    const notes = feedbackDrafts[item.id] ? `\n\nNotes: ${feedbackDrafts[item.id]}` : '';

    const message =
      status === 'Approved'
        ? `Hi ${creatorName}, great news! Your ${item.deliverable_type} for ${campaignName} has been approved. 🚀 You're good to go live!`
        : `Hi ${creatorName}, we reviewed your ${item.deliverable_type} for ${campaignName} and have a few quick tweak requests.${notes}`;

    const waUrl = buildWhatsAppUrl(phone, message);
    if (waUrl) window.open(waUrl, '_blank');
  };

  const openEmail = (item: ApprovalItem, status: 'Approved' | 'Changes Requested') => {
    const creator = item.campaign_creators?.creators;
    const campaign = item.campaign_creators?.campaigns;
    if (!creator?.email) {
      toast({ title: 'No email saved for this creator', variant: 'error' });
      return;
    }
    const notes = feedbackDrafts[item.id] ? `\n\nFeedback:\n${feedbackDrafts[item.id]}` : '';
    const subject = `${campaign?.name || 'Campaign'} — ${item.deliverable_type} (${status})`;
    const body =
      status === 'Approved'
        ? `Hi ${creator.name || 'Creator'},\n\nYour ${item.deliverable_type} for ${campaign?.name || 'the campaign'} has been approved! Please go live per schedule.`
        : `Hi ${creator.name || 'Creator'},\n\nWe reviewed your ${item.deliverable_type} for ${campaign?.name || 'the campaign'} and would like a few revisions.${notes}`;
    const url = buildMailtoUrl(creator.email, subject, body);
    if (url) window.location.href = url;
  };

  const uniqueCampaigns = useMemo(
    () =>
      Array.from(
        new Set(approvals.map((a) => a.campaign_creators?.campaigns?.name).filter(Boolean))
      ) as string[],
    [approvals]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return approvals.filter((item) => {
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
      const campName = item.campaign_creators?.campaigns?.name || '';
      const creName = item.campaign_creators?.creators?.name || '';
      const matchesCamp = campaignFilter === 'All' || campName === campaignFilter;
      const matchesSearch =
        !q ||
        creName.toLowerCase().includes(q) ||
        campName.toLowerCase().includes(q) ||
        (item.caption || '').toLowerCase().includes(q);
      return matchesStatus && matchesCamp && matchesSearch;
    });
  }, [approvals, statusFilter, campaignFilter, searchTerm]);

  const handleStandaloneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitForm.campaign_creator_id) {
      toast({ title: 'Select a creator placement first', variant: 'error' });
      return;
    }
    const check = validateExternalMediaUrl(submitForm.drive_link);
    if (!check.valid) {
      toast({ title: 'Invalid external link', description: check.error, variant: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...submitForm, user_id: userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');

      toast({ title: 'External link added to queue', variant: 'success' });
      setIsSubmitOpen(false);
      setSubmitForm({ campaign_creator_id: '', deliverable_type: 'Instagram Reel', drive_link: '', caption: '' });
      fetchApprovals();
    } catch (err) {
      toast({
        title: 'Failed to submit link',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <div className="p-8 text-zinc-500">Loading approval queue...</div>;

  const previewInfo = previewItem ? getEmbedPreviewUrl(previewItem.asset_url) : null;

  return (
    <div className="space-y-6 pb-12">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete deliverable submission?"
        description="This removes this review card from the approval queue."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Header */}
      <div className="border-b border-zinc-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Content Approvals</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Preview creator assets, log feedback, and auto-advance approved cards in the pipeline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="warning">
            {approvals.filter((a) => a.status === 'Pending Review').length} Pending
          </Badge>
          <Badge variant="danger">
            {approvals.filter((a) => a.status === 'Changes Requested').length} Revisions
          </Badge>
          <Badge variant="success">
            {approvals.filter((a) => a.status === 'Approved').length} Approved
          </Badge>
          <Button size="sm" onClick={() => setIsSubmitOpen(true)} className="bg-zinc-900 text-white gap-1 ml-1">
            <Plus className="w-3.5 h-3.5" /> Log Draft Link
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Pending Review', 'Changes Requested', 'Approved'].map((st) => (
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
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search creator or caption..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-9 w-56 bg-white text-xs"
            />
          </div>
          <select
            className="h-9 border border-input rounded-lg px-3 text-xs font-medium bg-white"
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
          >
            <option value="All">All Campaigns</option>
            {uniqueCampaigns.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filtered.length === 0 ? (
          <div className="col-span-full text-center py-14 bg-white border border-dashed border-zinc-300 rounded-2xl text-zinc-500 text-sm">
            No content items match your current filter.
          </div>
        ) : (
          filtered.map((item) => {
            const creator = item.campaign_creators?.creators;
            const campaign = item.campaign_creators?.campaigns;
            const statusVariant =
              item.status === 'Approved'
                ? 'success'
                : item.status === 'Changes Requested'
                ? 'danger'
                : 'warning';

            return (
              <div
                key={item.id}
                className="border border-zinc-200 rounded-2xl p-5 bg-white shadow-xs flex flex-col gap-4"
              >
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <h3 className="font-bold text-base text-zinc-900">{creator?.name || 'Unknown Creator'}</h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {campaign?.name || 'Campaign'} • {item.deliverable_type}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusVariant}>{item.status}</Badge>
                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="text-zinc-400 hover:text-red-600 p-1 rounded"
                      title="Delete submission"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="bg-zinc-50 rounded-xl p-3 flex items-center justify-between border border-zinc-200">
                  <span className="text-xs font-semibold text-zinc-700 truncate max-w-[55%]">
                    {item.asset_url || 'No asset URL'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.asset_url && (
                      <>
                        <Button size="xs" variant="outline" onClick={() => setPreviewItem(item)} className="bg-white gap-1">
                          <Eye className="w-3 h-3" /> Preview
                        </Button>
                        <a
                          href={item.asset_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                <div className="bg-zinc-50/70 p-3.5 rounded-xl border border-zinc-100 text-xs text-zinc-700">
                  <strong className="text-zinc-900 block mb-1 uppercase tracking-wider text-[10px]">Caption</strong>
                  {item.caption || 'No caption provided.'}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Brand Feedback / Revision Notes
                  </label>
                  <Input
                    value={feedbackDrafts[item.id] ?? ''}
                    onChange={(e) => setFeedbackDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="e.g. Make brand logo clearer in first 3 seconds..."
                    className="h-8 text-xs"
                  />
                </div>

                <div className="mt-auto pt-3 border-t border-zinc-100 grid grid-cols-2 gap-2.5">
                  <div className="space-y-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-red-600 hover:bg-red-50 border-red-200 text-xs gap-1"
                      onClick={() => handleUpdateStatus(item.id, 'Changes Requested')}
                    >
                      <XCircle className="w-3.5 h-3.5" /> Request Changes
                    </Button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => openWhatsApp(item, 'Changes Requested')}
                        className="bg-[#25D366] text-white rounded-lg h-7 text-[11px] font-semibold hover:bg-[#1ebe57] flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" /> WA
                      </button>
                      <button
                        onClick={() => openEmail(item, 'Changes Requested')}
                        className="bg-zinc-100 text-zinc-700 rounded-lg h-7 text-[11px] font-semibold hover:bg-zinc-200 flex items-center justify-center gap-1"
                      >
                        <Mail className="w-3 h-3" /> Email
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Button
                      size="sm"
                      className="w-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs gap-1"
                      onClick={() => handleUpdateStatus(item.id, 'Approved')}
                      disabled={item.status === 'Approved'}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.status === 'Approved' ? 'Approved' : 'Approve & Sync'}
                    </Button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => openWhatsApp(item, 'Approved')}
                        className="bg-[#25D366] text-white rounded-lg h-7 text-[11px] font-semibold hover:bg-[#1ebe57] flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" /> WA
                      </button>
                      <button
                        onClick={() => openEmail(item, 'Approved')}
                        className="bg-zinc-100 text-zinc-700 rounded-lg h-7 text-[11px] font-semibold hover:bg-zinc-200 flex items-center justify-center gap-1"
                      >
                        <Mail className="w-3 h-3" /> Email
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* STANDALONE SUBMIT EXTERNAL LINK MODAL */}
      {isSubmitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-lg font-bold text-zinc-900">Log External Draft Link</h3>
                <p className="text-xs text-zinc-500">Google Drive, YouTube, Frame.io, or Dropbox links only.</p>
              </div>
              <button onClick={() => setIsSubmitOpen(false)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleStandaloneSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Creator &amp; Campaign *</Label>
                <SearchableSelect
                  required
                  value={submitForm.campaign_creator_id}
                  onChange={(val) => setSubmitForm({ ...submitForm, campaign_creator_id: val })}
                  placeholder="Search creator or campaign..."
                  searchPlaceholder="Type creator or campaign..."
                  options={placements.map((p) => ({
                    value: p.id,
                    label: p.creators?.name || 'Creator',
                    subtitle: p.campaigns?.name || 'Campaign',
                    badge: p.status,
                  }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Deliverable Type</Label>
                <select
                  className="w-full h-9 border border-input rounded-lg px-3 text-sm bg-white"
                  value={submitForm.deliverable_type}
                  onChange={(e) => setSubmitForm({ ...submitForm, deliverable_type: e.target.value })}
                >
                  <option>Instagram Reel</option>
                  <option>Video Draft</option>
                  <option>YouTube Integration</option>
                  <option>Static Post</option>
                  <option>Story Storyboard</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>External Cloud / Media Link *</Label>
                <Input
                  required
                  type="url"
                  placeholder="https://drive.google.com/..."
                  value={submitForm.drive_link}
                  onChange={(e) => setSubmitForm({ ...submitForm, drive_link: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Caption / Notes</Label>
                <textarea
                  className="w-full border border-input rounded-xl p-2.5 text-sm h-20 resize-none outline-none"
                  placeholder="Optional caption draft..."
                  value={submitForm.caption}
                  onChange={(e) => setSubmitForm({ ...submitForm, caption: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsSubmitOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-zinc-900 text-white">
                  {isSubmitting ? 'Saving...' : 'Add to Queue'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSET PREVIEW MODAL */}
      {previewItem && previewInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  {previewItem.campaign_creators?.creators?.name} — {previewItem.deliverable_type}
                </h3>
                <p className="text-xs text-zinc-500">{previewItem.campaign_creators?.campaigns?.name}</p>
              </div>
              <button onClick={() => setPreviewItem(null)} className="p-1 text-zinc-400 hover:text-zinc-800 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-zinc-950 flex-1 flex items-center justify-center min-h-[380px]">
              {previewInfo.type === 'iframe' ? (
                <iframe src={previewInfo.embedUrl} className="w-full h-[420px] rounded-lg bg-white" allowFullScreen />
              ) : previewInfo.type === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewInfo.embedUrl} alt="Deliverable preview" className="max-h-[420px] rounded-lg object-contain" />
              ) : previewInfo.type === 'video' ? (
                <video src={previewInfo.embedUrl} controls className="max-h-[420px] rounded-lg" />
              ) : (
                <div className="text-center text-zinc-300 space-y-3 p-6">
                  <p className="text-sm">Direct embed is not available for this domain.</p>
                  <a
                    href={previewItem.asset_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-zinc-900 text-xs font-bold"
                  >
                    Open Asset in New Tab <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
