'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  formatINR,
  formatCompactNumber,
  getCreatorTier,
  extractSocialHandles,
  buildWhatsAppUrl,
  buildMailtoUrl,
} from '@/lib/format';
import { Mail, MessageCircle, Trash2, Edit3, ArrowLeft, ExternalLink, FileSpreadsheet, Copy, Printer, X } from 'lucide-react';

type CreatorRecord = {
  id: string;
  name: string;
  phone_number?: string;
  email?: string;
  social_handles?: Record<string, string> | string | null;
  niche_category?: string;
  city?: string;
  language?: string;
  follower_count?: number;
  engagement_rate?: number;
  pricing?: number;
  manager_details?: string;
  notes?: string;
  gst_status?: boolean;
};

type CreatorCampaignHistory = {
  id: string;
  status: string;
  agreed_fee?: number;
  views?: number;
  post_url?: string;
  campaigns?: { id?: string; name?: string } | { id?: string; name?: string }[];
};

type CreatorPaymentHistory = {
  id: string;
  amount: number;
  status: string;
  due_date?: string;
  campaigns?: { name?: string } | { name?: string }[];
};

type CreatorFormState = {
  name?: string;
  phone_number?: string;
  email?: string;
  instagram?: string;
  youtube?: string;
  other_handle?: string;
  niche_category?: string;
  city?: string;
  language?: string;
  follower_count?: string | number;
  engagement_rate?: string | number;
  pricing?: string | number;
  manager_details?: string;
  notes?: string;
  gst_status?: boolean;
};

export default function CreatorDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const creatorId = params.id as string;

  const [creator, setCreator] = useState<CreatorRecord | null>(null);
  const [campaignHistory, setCampaignHistory] = useState<CreatorCampaignHistory[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<CreatorPaymentHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showMediaKit, setShowMediaKit] = useState(false);
  const [formData, setFormData] = useState<CreatorFormState>({});

  const fetchCreator = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const res = await fetch(`/api/creators?id=${creatorId}&userId=${userId}`);
      if (!res.ok) throw new Error('Failed to fetch creator');
      const data = await res.json();

      setCreator(data.creator);
      setCampaignHistory(data.campaigns || []);
      setPaymentHistory(data.payments || []);

      const handles = extractSocialHandles(data.creator.social_handles);
      setFormData({
        ...data.creator,
        instagram: handles.instagram || handles.primary,
        youtube: handles.youtube,
        other_handle: handles.other,
      });
    } catch {
      toast({ title: 'Creator not found', variant: 'error' });
      router.push('/dashboard/creators');
    } finally {
      setIsLoading(false);
    }
  }, [creatorId, router, toast]);

  useEffect(() => {
    if (!creatorId) return;
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId || !active) return;

        const res = await fetch(`/api/creators?id=${creatorId}&userId=${userId}`);
        if (!res.ok) throw new Error('Failed to fetch creator');
        const data = await res.json();
        if (!active) return;

        setCreator(data.creator);
        setCampaignHistory(data.campaigns || []);
        setPaymentHistory(data.payments || []);

        const handles = extractSocialHandles(data.creator.social_handles);
        setFormData({
          ...data.creator,
          instagram: handles.instagram || handles.primary,
          youtube: handles.youtube,
          other_handle: handles.other,
        });
      } catch {
        if (active) {
          toast({ title: 'Creator not found', variant: 'error' });
          router.push('/dashboard/creators');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [creatorId, router, toast]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const primary = formData.instagram || formData.youtube || formData.other_handle || '';
      const handlesPayload =
        primary || formData.instagram || formData.youtube || formData.other_handle
          ? {
              primary,
              instagram: formData.instagram || undefined,
              youtube: formData.youtube || undefined,
              other: formData.other_handle || undefined,
            }
          : null;

      const payload = {
        ...formData,
        user_id: userId,
        social_handles: handlesPayload,
      };

      const res = await fetch('/api/creators', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error('Failed to update');

      toast({ title: 'Creator profile updated', variant: 'success' });
      setIsEditing(false);
      fetchCreator();
    } catch {
      toast({ title: 'Error updating creator', variant: 'error' });
    } finally {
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

      const res = await fetch(`/api/creators?id=${creatorId}&userId=${userId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');

      toast({ title: 'Creator deleted from CRM', variant: 'success' });
      router.push('/dashboard/creators');
    } catch {
      toast({ title: 'Error deleting creator', variant: 'error' });
      setIsDeleting(false);
    }
  };

  if (isLoading) return <div className="p-8 text-zinc-500">Loading creator profile...</div>;
  if (!creator) return null;

  const handles = extractSocialHandles(creator.social_handles);
  const tier = getCreatorTier(creator.follower_count);
  const totalEarned = paymentHistory
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalCampaignViews = campaignHistory.reduce((sum, c) => sum + Number(c.views || 0), 0);
  const avgCostPerView =
    totalCampaignViews > 0 && totalEarned > 0 ? (totalEarned / totalCampaignViews).toFixed(2) : '0.00';

  const waLink = buildWhatsAppUrl(
    creator.phone_number,
    `Hi ${creator.name}, reaching out regarding an upcoming brand collaboration!`
  );
  const mailLink = buildMailtoUrl(
    creator.email,
    `Collaboration Opportunity`,
    `Hi ${creator.name},\n\nWe'd love to collaborate with you on an upcoming campaign.`
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <ConfirmDialog
        open={showDeleteConfirm}
        title={`Delete ${creator.name}?`}
        description="This permanently removes this creator from your CRM and any linked campaign pipelines."
        confirmLabel="Delete Creator"
        destructive
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 text-white text-xl font-black flex items-center justify-center shrink-0">
            {creator.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <button
              onClick={() => router.push('/dashboard/creators')}
              className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 flex items-center gap-1 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Talent Network
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-zinc-900">{creator.name}</h1>
              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${tier.color}`}>
                {tier.label}
              </span>
            </div>
            <p className="text-sm text-zinc-500">
              {creator.niche_category || 'General Creator'} • {creator.city || 'Location unspecified'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {waLink && (
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe57] text-white text-xs font-bold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
            </a>
          )}
          {mailLink && (
            <a
              href={mailLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-800 text-xs font-bold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" /> Email
            </a>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowMediaKit(true)}
            className="bg-white gap-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Media Kit
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-red-600 border-red-200 hover:bg-red-50 bg-white gap-1"
            onClick={() => setShowDeleteConfirm(true)}
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </Button>
          <Button size="sm" onClick={() => setIsEditing(!isEditing)} className="bg-zinc-900 text-white gap-1">
            <Edit3 className="w-3.5 h-3.5" /> {isEditing ? 'Cancel Edit' : 'Edit Profile'}
          </Button>
        </div>
      </div>

      {/* Creator Performance Scorecard Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="text-[10px] font-bold uppercase text-zinc-400">Campaigns</div>
          <div className="text-xl font-black text-zinc-900 mt-0.5">{campaignHistory.length}</div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="text-[10px] font-bold uppercase text-zinc-400">Cumulative Views</div>
          <div className="text-xl font-black text-blue-600 mt-0.5">{formatCompactNumber(totalCampaignViews)}</div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <div className="text-[10px] font-bold uppercase text-zinc-400">Lifetime Paid</div>
          <div className="text-xl font-black text-emerald-600 mt-0.5">{formatINR(totalEarned)}</div>
        </div>
        <div className="bg-zinc-950 text-white rounded-xl p-4">
          <div className="text-[10px] font-bold uppercase text-zinc-400">Effective CPV</div>
          <div className="text-xl font-black mt-0.5">₹{avgCostPerView}</div>
        </div>
      </div>

      {/* Media Kit Modal */}
      {showMediaKit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-zinc-950 text-white font-black text-lg flex items-center justify-center">
                  {creator.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-zinc-900">{creator.name} — Media Kit</h3>
                  <p className="text-xs text-zinc-500">
                    {creator.niche_category || 'Creator'} • {creator.city || 'India'} • {tier.label} Tier
                  </p>
                </div>
              </div>
              <button onClick={() => setShowMediaKit(false)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="text-[10px] font-bold uppercase text-zinc-400">Followers</div>
                <div className="text-base font-black text-zinc-900 mt-0.5">
                  {formatCompactNumber(creator.follower_count)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="text-[10px] font-bold uppercase text-zinc-400">Eng. Rate</div>
                <div className="text-base font-black text-emerald-600 mt-0.5">
                  {creator.engagement_rate ? `${creator.engagement_rate}%` : '-'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="text-[10px] font-bold uppercase text-zinc-400">Rate Card</div>
                <div className="text-base font-black text-zinc-900 mt-0.5">
                  {creator.pricing ? formatINR(creator.pricing) : 'TBD'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-xs space-y-1.5 text-zinc-700">
              <div><strong>Instagram:</strong> {handles.instagram || handles.primary || '-'}</div>
              {handles.youtube && <div><strong>YouTube:</strong> {handles.youtube}</div>}
              <div><strong>Languages:</strong> {creator.language || '-'}</div>
              <div><strong>Past Invode Reach:</strong> {formatCompactNumber(totalCampaignViews)} views across {campaignHistory.length} campaign(s)</div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const summary = `${creator.name} (${tier.label} • ${creator.niche_category || 'General'})\nHandle: ${handles.primary || '-'}\nFollowers: ${formatCompactNumber(creator.follower_count)} | ER: ${creator.engagement_rate || 0}%\nEst. Rate: ${formatINR(creator.pricing)}`;
                  navigator.clipboard.writeText(summary);
                  toast({ title: 'Media kit summary copied!', variant: 'success' });
                }}
                className="gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Card
              </Button>
              <Button size="sm" onClick={() => window.print()} className="bg-zinc-900 text-white gap-1.5">
                <Printer className="w-3.5 h-3.5" /> Print
              </Button>
            </div>
          </div>
        </div>
      )}

      {!isEditing ? (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xs p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Contact & Representation</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="text-zinc-500">Phone</div>
                <div className="font-semibold text-zinc-900">{creator.phone_number || '-'}</div>
                <div className="text-zinc-500">Email</div>
                <div className="font-semibold text-zinc-900 break-all">{creator.email || '-'}</div>
                <div className="text-zinc-500">Manager</div>
                <div className="font-semibold text-zinc-900">{creator.manager_details || '-'}</div>
                <div className="text-zinc-500">Language</div>
                <div className="font-semibold text-zinc-900">{creator.language || '-'}</div>
              </div>

              <div className="pt-3">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Internal Notes</h3>
                <div className="bg-zinc-50 p-3.5 rounded-xl text-sm text-zinc-700 min-h-[80px] border border-zinc-100">
                  {creator.notes || 'No internal notes saved.'}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Social Handles & Commercials</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="text-zinc-500">Instagram</div>
                <div className="font-semibold text-blue-600">{handles.instagram || handles.primary || '-'}</div>
                <div className="text-zinc-500">YouTube</div>
                <div className="font-semibold text-zinc-900">{handles.youtube || '-'}</div>
                <div className="text-zinc-500">Other Handle</div>
                <div className="font-semibold text-zinc-900">{handles.other || '-'}</div>
                <div className="text-zinc-500">Followers</div>
                <div className="font-bold text-zinc-900">{formatCompactNumber(creator.follower_count)}</div>
                <div className="text-zinc-500">Engagement Rate</div>
                <div className="font-bold text-zinc-900">
                  {creator.engagement_rate ? `${creator.engagement_rate}%` : '-'}
                </div>
                <div className="text-zinc-500">Standard Rate</div>
                <div className="font-bold text-zinc-900">{creator.pricing ? formatINR(creator.pricing) : '-'}</div>
                <div className="text-zinc-500">GST Status</div>
                <div className="font-semibold text-zinc-900">{creator.gst_status ? 'Registered' : 'Unregistered'}</div>
                <div className="text-zinc-500">Lifetime Paid</div>
                <div className="font-bold text-emerald-600">{formatINR(totalEarned)}</div>
              </div>
            </div>
          </div>

          {/* Campaign Participation & Payment History */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
              <h3 className="text-base font-bold text-zinc-900 mb-3">Campaign History ({campaignHistory.length})</h3>
              {campaignHistory.length === 0 ? (
                <p className="text-sm text-zinc-500 py-6 text-center">Not assigned to any campaigns yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {campaignHistory.map((item) => {
                    const camp = Array.isArray(item.campaigns) ? item.campaigns[0] : item.campaigns;
                    return (
                      <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/campaigns/${camp?.id || ''}`}
                            className="text-sm font-semibold text-zinc-900 hover:text-blue-600 truncate block"
                          >
                            {camp?.name || 'Campaign'}
                          </Link>
                          <div className="text-xs text-zinc-500">
                            {formatCompactNumber(item.views || 0)} views • {formatINR(item.agreed_fee || creator.pricing || 0)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.post_url && (
                            <a href={item.post_url} target="_blank" rel="noopener noreferrer" className="text-blue-600">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <Badge variant="secondary">{item.status}</Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
              <h3 className="text-base font-bold text-zinc-900 mb-3">Payout Ledger ({paymentHistory.length})</h3>
              {paymentHistory.length === 0 ? (
                <p className="text-sm text-zinc-500 py-6 text-center">No payouts logged for this creator yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {paymentHistory.map((pay) => {
                    const camp = Array.isArray(pay.campaigns) ? pay.campaigns[0] : pay.campaigns;
                    return (
                      <div key={pay.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-zinc-900">{formatINR(pay.amount)}</div>
                          <div className="text-xs text-zinc-500">
                            {camp?.name || 'Campaign'} • {pay.due_date ? new Date(pay.due_date).toLocaleDateString() : 'No due date'}
                          </div>
                        </div>
                        <Badge variant={pay.status === 'Paid' ? 'success' : 'warning'}>{pay.status}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleUpdate} className="bg-white rounded-2xl border border-zinc-200 shadow-xs p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input required value={formData.name || ''} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Instagram Handle</Label>
              <Input value={formData.instagram || ''} onChange={(e) => setFormData({ ...formData, instagram: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>YouTube Channel</Label>
              <Input value={formData.youtube || ''} onChange={(e) => setFormData({ ...formData, youtube: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Other Handle</Label>
              <Input value={formData.other_handle || ''} onChange={(e) => setFormData({ ...formData, other_handle: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input type="tel" value={formData.phone_number || ''} onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={formData.email || ''} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Niche</Label>
              <Input value={formData.niche_category || ''} onChange={(e) => setFormData({ ...formData, niche_category: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={formData.city || ''} onChange={(e) => setFormData({ ...formData, city: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Primary Language</Label>
              <Input value={formData.language || ''} onChange={(e) => setFormData({ ...formData, language: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Manager Details</Label>
              <Input value={formData.manager_details || ''} onChange={(e) => setFormData({ ...formData, manager_details: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Followers</Label>
              <Input type="number" value={formData.follower_count ?? ''} onChange={(e) => setFormData({ ...formData, follower_count: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Eng. Rate (%)</Label>
                <Input type="number" step="0.1" value={formData.engagement_rate ?? ''} onChange={(e) => setFormData({ ...formData, engagement_rate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Pricing (₹)</Label>
                <Input type="number" value={formData.pricing ?? ''} onChange={(e) => setFormData({ ...formData, pricing: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <textarea
              className="w-full border border-input rounded-lg p-3 text-sm outline-none resize-none h-24"
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="gst_status"
              className="rounded border-zinc-300 w-4 h-4"
              checked={Boolean(formData.gst_status)}
              onChange={(e) => setFormData({ ...formData, gst_status: e.target.checked })}
            />
            <Label htmlFor="gst_status" className="font-normal cursor-pointer">
              Creator is GST Registered
            </Label>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving} className="bg-zinc-900 text-white hover:bg-zinc-800">
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
