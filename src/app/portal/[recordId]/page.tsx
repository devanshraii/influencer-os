'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { InvodeLogo } from '@/components/ui/invode-logo';
import { formatINR, validateExternalMediaUrl } from '@/lib/format';
import { CheckCircle2, FileText, Link2, ExternalLink, ShieldCheck } from 'lucide-react';

type PortalCampaign = { name?: string; client_brand?: string; platform?: string; brief?: string };
type PortalCreator = { name?: string };
type PortalRecord = {
  id: string;
  status: string;
  agreed_fee?: number;
  deliverables?: string;
  tracking_code?: string;
  post_url?: string;
  campaigns?: PortalCampaign | PortalCampaign[];
  creators?: PortalCreator | PortalCreator[];
};
type PortalSubmission = {
  id: string;
  deliverable_type: string;
  asset_url: string;
  feedback?: string;
  status: string;
};

export default function CreatorPortalPage() {
  const params = useParams();
  const { toast } = useToast();
  const recordId = params.recordId as string;

  const [record, setRecord] = useState<PortalRecord | null>(null);
  const [submissions, setSubmissions] = useState<PortalSubmission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    deliverable_type: 'Video Draft',
    asset_url: '',
    caption: '',
  });
  const [liveUrl, setLiveUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadPortal = useCallback(async () => {
    try {
      const res = await fetch(`/api/portal?recordId=${recordId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Portal unavailable');
      setRecord(data.record);
      setSubmissions(data.submissions || []);
      setLiveUrl(data.record?.post_url || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portal');
    } finally {
      setIsLoading(false);
    }
  }, [recordId]);

  useEffect(() => {
    if (!recordId) return;
    let active = true;
    const init = async () => {
      try {
        const res = await fetch(`/api/portal?recordId=${recordId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Portal unavailable');
        if (!active) return;
        setRecord(data.record);
        setSubmissions(data.submissions || []);
        setLiveUrl(data.record?.post_url || '');
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load portal');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [recordId]);

  const urlValidation = form.asset_url.trim() ? validateExternalMediaUrl(form.asset_url) : null;

  const handleDraftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateExternalMediaUrl(form.asset_url);
    if (!check.valid) {
      toast({ title: 'Invalid external link', description: check.error, variant: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordId, ...form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');
      toast({
        title: 'External draft link submitted!',
        description: 'The brand team will review and approve shortly.',
        variant: 'success',
      });
      setForm({ deliverable_type: 'Video Draft', asset_url: '', caption: '' });
      loadPortal();
    } catch (err) {
      toast({
        title: 'Failed to submit draft',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLiveUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateExternalMediaUrl(liveUrl);
    if (!check.valid) {
      toast({ title: 'Invalid live post URL', description: check.error, variant: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordId, live_post_url: liveUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit live URL');
      toast({ title: 'Live post URL recorded!', variant: 'success' });
      loadPortal();
    } catch (err) {
      toast({
        title: 'Could not save live URL',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center text-sm text-zinc-500">
        Loading your Creator Collaboration Portal...
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-8 max-w-md text-center shadow-sm">
          <h1 className="text-xl font-bold text-zinc-900 mb-2">Portal Link Unavailable</h1>
          <p className="text-sm text-zinc-500">{error || 'Please request a fresh link from your brand contact.'}</p>
        </div>
      </div>
    );
  }

  const campaign = Array.isArray(record.campaigns) ? record.campaigns[0] : record.campaigns;
  const creator = Array.isArray(record.creators) ? record.creators[0] : record.creators;

  return (
    <div className="min-h-screen bg-zinc-50 py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-zinc-950 text-white rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <InvodeLogo theme="dark" size="sm" subtitle="Creator Portal" />
            <Badge variant="info">Stage: {record.status}</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{campaign?.name}</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Welcome, <strong className="text-white">{creator?.name}</strong> • Prepared by{' '}
            {campaign?.client_brand || 'Brand Team'}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-6 pt-5 border-t border-zinc-800 text-xs">
            <div>
              <div className="text-zinc-500">Platform</div>
              <div className="font-semibold text-white mt-0.5">{campaign?.platform || 'Multi-platform'}</div>
            </div>
            <div>
              <div className="text-zinc-500">Agreed Fee</div>
              <div className="font-semibold text-white mt-0.5">
                {record.agreed_fee ? formatINR(record.agreed_fee) : 'Per Agreement'}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Promo / UTM Code</div>
              <div className="font-semibold text-amber-300 mt-0.5">{record.tracking_code || 'N/A'}</div>
            </div>
          </div>
        </div>

        {/* Campaign Brief */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
          <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2 mb-3">
            <FileText className="w-4 h-4 text-zinc-500" />
            Campaign Brief &amp; Talking Points
          </h2>
          {record.deliverables && (
            <div className="mb-4 p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-700">
              <strong>Your Deliverables:</strong> {record.deliverables}
            </div>
          )}
          <div className="text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">
            {campaign?.brief || 'No brief notes added yet. Reach out to your brand contact if you need guidelines.'}
          </div>
        </div>

        {/* Submit Draft External Link Form (No File Storage) */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-zinc-500" />
              Submit External Draft Link
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              <ShieldCheck className="w-3 h-3" /> Link-only (no file uploads)
            </span>
          </div>
          <p className="text-xs text-zinc-500 mb-4">
            Paste a shareable link from <strong>Google Drive</strong>, <strong>YouTube (Unlisted)</strong>,{' '}
            <strong>Frame.io</strong>, <strong>Dropbox</strong>, <strong>Loom</strong>, or <strong>OneDrive</strong>.
          </p>

          <form onSubmit={handleDraftSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Deliverable Type</Label>
                <select
                  className="w-full h-9 border border-input rounded-lg px-3 text-sm bg-white"
                  value={form.deliverable_type}
                  onChange={(e) => setForm({ ...form, deliverable_type: e.target.value })}
                >
                  <option>Video Draft</option>
                  <option>Instagram Reel</option>
                  <option>YouTube Integration</option>
                  <option>Static Post</option>
                  <option>Story Storyboard</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Google Drive / YouTube / Cloud URL *</Label>
                <Input
                  required
                  type="url"
                  placeholder="https://drive.google.com/file/d/... or https://youtu.be/..."
                  value={form.asset_url}
                  onChange={(e) => setForm({ ...form, asset_url: e.target.value })}
                />
                {urlValidation && (
                  <p className={`text-[11px] font-medium ${urlValidation.valid ? 'text-emerald-600' : 'text-red-600'}`}>
                    {urlValidation.valid
                      ? `✓ Valid ${urlValidation.provider} link ready`
                      : urlValidation.error}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Proposed Caption &amp; Notes</Label>
              <textarea
                className="w-full border border-input rounded-xl p-3 text-sm h-24 resize-none outline-none"
                placeholder="Write your planned post caption or notes for the brand..."
                value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })}
              />
            </div>
            <Button type="submit" disabled={isSubmitting} className="bg-zinc-900 text-white hover:bg-zinc-800">
              {isSubmitting ? 'Submitting...' : 'Submit Link for Review'}
            </Button>
          </form>
        </div>

        {/* Live Post Submission */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
          <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Submit Live Post URL (After Approval)
          </h2>
          <p className="text-xs text-zinc-500 mb-4">
            Once your post goes live, paste the public Instagram / YouTube link below to notify the brand.
          </p>
          <form onSubmit={handleLiveUrlSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <Input
              type="url"
              required
              placeholder="https://www.instagram.com/reel/... or https://youtube.com/..."
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" disabled={isSubmitting} variant="outline">
              Save Live Link
            </Button>
          </form>
        </div>

        {/* Submission History */}
        {submissions.length > 0 && (
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs">
            <h3 className="text-base font-bold text-zinc-900 mb-3">Submission History</h3>
            <div className="divide-y divide-zinc-100">
              {submissions.map((sub) => (
                <div key={sub.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900">{sub.deliverable_type}</span>
                      <a
                        href={sub.asset_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
                      >
                        Open Link <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    {sub.feedback && (
                      <div className="text-xs text-red-600 mt-1 bg-red-50 px-2.5 py-1 rounded">
                        Brand Feedback: {sub.feedback}
                      </div>
                    )}
                  </div>
                  <Badge
                    variant={
                      sub.status === 'Approved'
                        ? 'success'
                        : sub.status === 'Changes Requested'
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {sub.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
