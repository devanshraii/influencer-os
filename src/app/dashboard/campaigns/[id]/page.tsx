'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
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
  PIPELINE_STAGES,
  formatINR,
  formatCompactNumber,
  downloadCSV,
  buildWhatsAppUrl,
  buildMailtoUrl,
  interpolateTemplate,
  validateExternalMediaUrl,
  generateSmartCampaignBrief,
  scoreCreatorMatch,
} from '@/lib/format';
import { DEFAULT_OUTREACH_TEMPLATES } from '@/lib/automation';
import {
  ArrowLeft,
  FileText,
  History,
  Settings,
  Plus,
  Trash2,
  Download,
  LayoutGrid,
  Columns3,
  List,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Copy,
  Send,
  SlidersHorizontal,
  X,
  TrendingUp,
  Presentation,
  MessageCircle,
  Mail,
  Sparkles,
} from 'lucide-react';

type PipelineRecord = {
  id: string;
  campaign_id: string;
  creator_id: string;
  status: string;
  agreed_fee?: number | null;
  deliverables?: string | null;
  tracking_code?: string | null;
  post_url?: string | null;
  notes?: string | null;
  views?: number;
  likes?: number;
  comments?: number;
  creators?: {
    id: string;
    name: string;
    email?: string;
    phone_number?: string;
    niche_category?: string;
    follower_count?: number;
    engagement_rate?: number;
    pricing?: number;
  };
};

type CampaignDetail = {
  id: string;
  name: string;
  client_brand?: string;
  platform?: string;
  budget?: number;
  status: string;
  brief?: string;
};

type AvailableCreator = {
  id: string;
  name: string;
  niche_category?: string;
  city?: string;
  pricing?: number;
  follower_count?: number;
  engagement_rate?: number;
};

type ActivityLogItem = {
  id: string;
  action_type: string;
  details: string;
  created_at: string;
};

export default function CampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const campaignId = params.id as string;

  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [pipeline, setPipeline] = useState<PipelineRecord[]>([]);
  const [availableCreators, setAvailableCreators] = useState<AvailableCreator[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 'full' = All 9 stages grid (no horizontal clipping), 'kanban' = horizontal board, 'table' = bulk table
  const [viewMode, setViewMode] = useState<'kanban' | 'full' | 'table'>('kanban');
  const [stageSearch, setStageSearch] = useState('');
  const [focusedStage, setFocusedStage] = useState<string>('All');
  const stageRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Bulk Table Selection
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [bulkMoveStage, setBulkMoveStage] = useState<string>('Reached Out');

  // Drag & Drop
  const [draggedRecordId, setDraggedRecordId] = useState<string | null>(null);

  // Modals & Drawers
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [creatorSearchTerm, setCreatorSearchTerm] = useState('');
  const [creatorNicheFilter, setCreatorNicheFilter] = useState('');
  const [isActivitySidebarOpen, setIsActivitySidebarOpen] = useState(false);
  const [selectedCreatorIds, setSelectedCreatorIds] = useState<string[]>([]);
  const [isAddingCreators, setIsAddingCreators] = useState(false);

  // Brief Modal
  const [isBriefModalOpen, setIsBriefModalOpen] = useState(false);
  const [isEditingBrief, setIsEditingBrief] = useState(false);
  const [briefText, setBriefText] = useState('');
  const [isSavingBrief, setIsSavingBrief] = useState(false);

  // Submit Content Modal
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [activeRecordId, setActiveRecordId] = useState('');
  const [contentForm, setContentForm] = useState({
    drive_link: '',
    caption: '',
    deliverable_type: 'Video Draft',
  });
  const [isSubmittingContent, setIsSubmittingContent] = useState(false);

  // ROI Simulator & Bulk Outreach Modals
  const [isRoiModalOpen, setIsRoiModalOpen] = useState(false);
  const [isBulkOutreachOpen, setIsBulkOutreachOpen] = useState(false);
  const [outreachStage, setOutreachStage] = useState<string>('Shortlisted');
  const [outreachTplIdx, setOutreachTplIdx] = useState<number>(0);

  // Creator Placement Inspector Drawer
  const [inspectRecord, setInspectRecord] = useState<PipelineRecord | null>(null);
  const [inspectForm, setInspectForm] = useState({
    agreed_fee: '',
    deliverables: '',
    tracking_code: '',
    post_url: '',
    notes: '',
    views: '',
    likes: '',
    comments: '',
  });
  const [isSavingInspect, setIsSavingInspect] = useState(false);

  // Confirm Dialogs
  const [removeTarget, setRemoveTarget] = useState<PipelineRecord | null>(null);
  const [confirmDeleteCampaign, setConfirmDeleteCampaign] = useState(false);

  const fetchCampaignDetails = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const res = await fetch(`/api/campaigns?id=${campaignId}&userId=${userId}`);
      if (!res.ok) throw new Error('Failed to fetch campaign details');
      const data = await res.json();
      setCampaign(data.campaign);
      setBriefText(data.campaign?.brief || '');
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPipeline = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const res = await fetch(`/api/campaign-creators?campaignId=${campaignId}&userId=${userId}`);
      if (!res.ok) throw new Error('Failed to fetch pipeline');
      const data = await res.json();
      setPipeline(data.records || []);
    } catch (err) {
      toast({
        title: 'Failed to load pipeline',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchActivityLogs = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const res = await fetch(`/api/activity?campaignId=${campaignId}&userId=${userId}`);
      if (res.ok) setActivityLogs((await res.json()).logs || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!campaignId) return;
    let active = true;
    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId || !active) return;

      try {
        const [campRes, pipeRes, creRes, logRes] = await Promise.all([
          fetch(`/api/campaigns?id=${campaignId}&userId=${userId}`),
          fetch(`/api/campaign-creators?campaignId=${campaignId}&userId=${userId}`),
          fetch(`/api/creators?userId=${userId}`),
          fetch(`/api/activity?campaignId=${campaignId}&userId=${userId}`),
        ]);
        if (!active) return;
        if (campRes.ok) {
          const campJson = await campRes.json();
          setCampaign(campJson.campaign);
          setBriefText(campJson.campaign?.brief || '');
        }
        if (pipeRes.ok) setPipeline((await pipeRes.json()).records || []);
        if (creRes.ok) setAvailableCreators((await creRes.json()).creators || []);
        if (logRes.ok) setActivityLogs((await logRes.json()).logs || []);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [campaignId]);

  const logActivity = async (action_type: string, details: string) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      await fetch('/api/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaign_id: campaignId, user_id: userId, action_type, details }),
      });
      fetchActivityLogs();
    } catch (err) {
      console.error('Failed to log activity', err);
    }
  };

  const handleAddCreator = async () => {
    if (selectedCreatorIds.length === 0) return;
    setIsAddingCreators(true);

    try {
      await Promise.all(
        selectedCreatorIds.map(async (creatorId) => {
          const creatorObj = availableCreators.find((c) => c.id === creatorId);
          const res = await fetch('/api/campaign-creators', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              campaign_id: campaignId,
              creator_id: creatorId,
              agreed_fee: creatorObj?.pricing || null,
            }),
          });
          if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.error || 'Failed to add creator');
          }
          await logActivity('Creator Added', `Added ${creatorObj?.name || 'a creator'} to the Shortlist.`);
        })
      );

      toast({
        title: `Added ${selectedCreatorIds.length} creator(s) to Shortlist`,
        variant: 'success',
      });
      setIsAddModalOpen(false);
      setSelectedCreatorIds([]);
      setCreatorSearchTerm('');
      setCreatorNicheFilter('');
      fetchPipeline();
    } catch (err) {
      toast({
        title: 'Could not add creator(s)',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsAddingCreators(false);
    }
  };

  const handleRemoveCreator = async () => {
    if (!removeTarget) return;
    const creatorName = removeTarget.creators?.name || 'Creator';
    const recordId = removeTarget.id;

    setPipeline((prev) => prev.filter((p) => p.id !== recordId));
    setRemoveTarget(null);

    try {
      const res = await fetch(`/api/campaign-creators?id=${recordId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to remove creator');

      await logActivity('Creator Removed', `Removed ${creatorName} from the campaign.`);
      toast({ title: `Removed ${creatorName}`, variant: 'info' });
    } catch {
      toast({ title: 'Failed to remove creator', variant: 'error' });
      fetchPipeline();
    }
  };

  const handleStatusChange = async (recordId: string, newStatus: string) => {
    const creatorRecord = pipeline.find((p) => p.id === recordId);
    const creatorName = creatorRecord?.creators?.name || 'Creator';

    setPipeline((prev) => prev.map((p) => (p.id === recordId ? { ...p, status: newStatus } : p)));

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/campaign-creators', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: recordId, status: newStatus, user_id: userId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to move stage');

      await logActivity('Pipeline Movement', `Moved ${creatorName} to ${newStatus}.`);

      if (data.automationTriggered) {
        toast({
          title: 'Automation Triggered',
          description: data.automationTriggered,
          variant: 'success',
        });
      }
    } catch {
      toast({ title: 'Failed to update stage', variant: 'error' });
      fetchPipeline();
    }
  };

  const handleBulkMove = async () => {
    if (selectedRecordIds.length === 0) return;
    await Promise.all(selectedRecordIds.map((id) => handleStatusChange(id, bulkMoveStage)));
    toast({
      title: `Moved ${selectedRecordIds.length} creator(s) to ${bulkMoveStage}`,
      variant: 'success',
    });
    setSelectedRecordIds([]);
  };

  const handleStepStage = (record: PipelineRecord, dir: -1 | 1) => {
    const idx = PIPELINE_STAGES.indexOf(record.status as (typeof PIPELINE_STAGES)[number]);
    if (idx === -1) return;
    const nextIdx = idx + dir;
    if (nextIdx >= 0 && nextIdx < PIPELINE_STAGES.length) {
      handleStatusChange(record.id, PIPELINE_STAGES[nextIdx]);
    }
  };

  const openInspector = (record: PipelineRecord) => {
    setInspectRecord(record);
    setInspectForm({
      agreed_fee: String(record.agreed_fee ?? record.creators?.pricing ?? ''),
      deliverables: record.deliverables || '',
      tracking_code: record.tracking_code || '',
      post_url: record.post_url || '',
      notes: record.notes || '',
      views: String(record.views ?? ''),
      likes: String(record.likes ?? ''),
      comments: String(record.comments ?? ''),
    });
  };

  const handleSaveInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectRecord) return;
    setIsSavingInspect(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/campaign-creators', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: inspectRecord.id,
          user_id: userId,
          agreed_fee: inspectForm.agreed_fee === '' ? null : Number(inspectForm.agreed_fee),
          deliverables: inspectForm.deliverables,
          tracking_code: inspectForm.tracking_code,
          post_url: inspectForm.post_url,
          notes: inspectForm.notes,
          views: Number(inspectForm.views || 0),
          likes: Number(inspectForm.likes || 0),
          comments: Number(inspectForm.comments || 0),
        }),
      });
      if (!res.ok) throw new Error('Failed to save changes');
      toast({ title: 'Creator placement updated', variant: 'success' });
      setInspectRecord(null);
      fetchPipeline();
    } catch {
      toast({ title: 'Could not update placement', variant: 'error' });
    } finally {
      setIsSavingInspect(false);
    }
  };

  const copyPortalLink = (recordId: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/portal/${recordId}`;
    navigator.clipboard.writeText(url);
    toast({
      title: 'Creator Portal Link Copied',
      description: 'Share this URL with the creator to view the brief and submit Google Drive / YouTube links.',
      variant: 'success',
    });
  };

  const handleContentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateExternalMediaUrl(contentForm.drive_link);
    if (!check.valid) {
      toast({ title: 'Invalid external link', description: check.error, variant: 'error' });
      return;
    }

    setIsSubmittingContent(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaign_creator_id: activeRecordId,
          drive_link: contentForm.drive_link,
          caption: contentForm.caption,
          deliverable_type: contentForm.deliverable_type,
          user_id: userId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit content');

      const creatorName = pipeline.find((p) => p.id === activeRecordId)?.creators?.name || 'Creator';
      await logActivity('Content Submitted', `Submitted a ${contentForm.deliverable_type} for ${creatorName}.`);

      toast({
        title: 'Submitted to Approval Queue',
        description: 'Pipeline card automatically synced to Content Drafted.',
        variant: 'success',
      });
      setIsSubmitModalOpen(false);
      setContentForm({ drive_link: '', caption: '', deliverable_type: 'Video Draft' });
      fetchPipeline();
    } catch (err) {
      toast({
        title: 'Submission failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsSubmittingContent(false);
    }
  };

  const handleDeleteCampaign = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch(`/api/campaigns?id=${campaignId}&userId=${userId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');

      toast({ title: 'Campaign deleted', variant: 'success' });
      router.push('/dashboard/campaigns');
    } catch {
      toast({ title: 'Error deleting campaign', variant: 'error' });
    }
  };

  const handleCampaignStatusChange = async (newStatus: string) => {
    setCampaign((prev) => (prev ? { ...prev, status: newStatus } : prev));
    try {
      const res = await fetch('/api/campaigns', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: campaignId, status: newStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      await logActivity('Campaign Update', `Changed campaign status to ${newStatus}.`);
      toast({ title: `Campaign marked ${newStatus}`, variant: 'success' });
    } catch {
      toast({ title: 'Failed to update campaign status', variant: 'error' });
      fetchCampaignDetails();
    }
  };

  const handleSaveBrief = async () => {
    setIsSavingBrief(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: campaignId, brief: briefText }),
      });
      if (!res.ok) throw new Error('Failed to update brief');

      setCampaign((prev) => (prev ? { ...prev, brief: briefText } : prev));
      setIsEditingBrief(false);
      await logActivity('Brief Updated', 'Updated the campaign brief and deliverables.');
      toast({ title: 'Campaign brief saved', variant: 'success' });
    } catch {
      toast({ title: 'Failed to save brief', variant: 'error' });
    } finally {
      setIsSavingBrief(false);
    }
  };

  const handleExportRoster = () => {
    const headers = ['Creator', 'Niche', 'Stage', 'Agreed Fee (INR)', 'Tracking Code', 'Post URL', 'Views', 'Likes', 'Comments'];
    const rows = pipeline.map((p) => [
      p.creators?.name || '',
      p.creators?.niche_category || '',
      p.status,
      p.agreed_fee ?? p.creators?.pricing ?? 0,
      p.tracking_code || '',
      p.post_url || '',
      p.views || 0,
      p.likes || 0,
      p.comments || 0,
    ]);
    downloadCSV(`${(campaign?.name || 'campaign').replace(/\s+/g, '_')}_roster.csv`, headers, rows);
    toast({ title: 'Exported campaign roster CSV', variant: 'success' });
  };

  const handleStageJump = (stage: string) => {
    setFocusedStage((prev) => (prev === stage ? 'All' : stage));
    if (viewMode === 'kanban' && stageRefs.current[stage]) {
      stageRefs.current[stage]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, recordId: string) => {
    setDraggedRecordId(recordId);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragEnd = () => setDraggedRecordId(null);
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };
  const handleDrop = (e: React.DragEvent, newStatus: string) => {
    e.preventDefault();
    if (draggedRecordId) {
      handleStatusChange(draggedRecordId, newStatus);
      setDraggedRecordId(null);
    }
  };

  const uniqueAvailableNiches = useMemo(
    () =>
      Array.from(
        new Set(availableCreators.map((c) => c.niche_category).filter(Boolean))
      ).sort() as string[],
    [availableCreators]
  );

  const filteredAvailableCreators = availableCreators.filter((c) => {
    const isAlreadyInPipeline = pipeline.some((p) => p.creators?.id === c.id);
    if (isAlreadyInPipeline) return false;
    if (creatorNicheFilter && c.niche_category !== creatorNicheFilter) return false;
    const q = creatorSearchTerm.toLowerCase();
    return (
      !q ||
      c.name?.toLowerCase().includes(q) ||
      c.niche_category?.toLowerCase().includes(q) ||
      c.city?.toLowerCase().includes(q)
    );
  });

  const filteredPipeline = pipeline.filter((p) => {
    if (!stageSearch.trim()) return true;
    const q = stageSearch.toLowerCase();
    return (
      (p.creators?.name || '').toLowerCase().includes(q) ||
      (p.creators?.niche_category || '').toLowerCase().includes(q) ||
      (p.tracking_code || '').toLowerCase().includes(q)
    );
  });

  const visibleStages =
    focusedStage === 'All' ? PIPELINE_STAGES : PIPELINE_STAGES.filter((s) => s === focusedStage);

  if (isLoading) return <div className="p-8 text-zinc-500 font-medium">Loading workspace...</div>;
  if (!campaign) return <div className="p-8 text-red-500 font-medium">Campaign not found.</div>;

  const totalCommitted = pipeline.reduce(
    (sum, p) => sum + Number(p.agreed_fee ?? p.creators?.pricing ?? 0),
    0
  );
  const totalBudget = Number(campaign.budget || 0);
  const liveCount = pipeline.filter((p) => p.status === 'Posted' || p.status === 'Completed').length;
  const totalViews = pipeline.reduce((sum, p) => sum + Number(p.views || 0), 0);

  // ROI Forecaster numbers
  const totalFollowers = pipeline.reduce((sum, p) => sum + Number(p.creators?.follower_count || 0), 0);
  const projectedViews = Math.round(totalFollowers * 0.22);
  const avgCreatorER =
    pipeline.length > 0
      ? pipeline.reduce((s, p) => s + Number(p.creators?.engagement_rate || 3.5), 0) / pipeline.length
      : 3.5;
  const projectedEngagements = Math.round(projectedViews * (avgCreatorER / 100));
  const projectedCPM = projectedViews > 0 ? ((totalCommitted / projectedViews) * 1000).toFixed(2) : '0.00';

  const outreachTargets = pipeline.filter((p) => p.status === outreachStage);
  const activeTemplate = DEFAULT_OUTREACH_TEMPLATES[outreachTplIdx] || DEFAULT_OUTREACH_TEMPLATES[0];

  const renderCreatorCard = (record: PipelineRecord, stage: string, stageIdx: number) => {
    const fee = record.agreed_fee ?? record.creators?.pricing ?? 0;
    const isCompletionStage = stage === 'Completed' || stage === 'Posted';
    const isActionStage = stage === 'Content Drafted' || stage === 'Product Sent';

    return (
      <div
        key={record.id}
        draggable={viewMode === 'kanban'}
        onDragStart={(e) => handleDragStart(e, record.id)}
        onDragEnd={handleDragEnd}
        className={`bg-white p-3.5 rounded-xl border border-zinc-200 shadow-xs hover:shadow-md transition-all relative group border-l-4 ${
          viewMode === 'kanban' ? 'cursor-grab active:cursor-grabbing' : ''
        } ${
          isCompletionStage
            ? 'border-l-emerald-500'
            : isActionStage
            ? 'border-l-amber-400'
            : 'border-l-zinc-900'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            onClick={() => openInspector(record)}
            className="font-bold text-sm text-zinc-900 hover:text-blue-600 text-left truncate transition-colors"
          >
            {record.creators?.name || 'Unknown Creator'}
          </button>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => copyPortalLink(record.id)}
              className="text-zinc-400 hover:text-zinc-700 p-1 rounded hover:bg-zinc-100"
              title="Copy Creator Portal Link"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => openInspector(record)}
              className="text-zinc-400 hover:text-zinc-700 p-1 rounded hover:bg-zinc-100"
              title="Edit Fee, Tracking & Metrics"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setRemoveTarget(record)}
              className="text-zinc-400 hover:text-red-600 p-1 rounded hover:bg-red-50"
              title="Remove from Campaign"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-500 mt-1.5">
          <span className="truncate">{record.creators?.niche_category || 'General'}</span>
          <span className="font-bold text-zinc-800">{formatINR(fee)}</span>
        </div>

        {(record.tracking_code || (record.views || 0) > 0 || record.post_url || record.deliverables) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {record.tracking_code && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                Code: {record.tracking_code}
              </Badge>
            )}
            {(record.views || 0) > 0 && (
              <Badge variant="info" className="text-[10px] px-1.5 py-0">
                {formatCompactNumber(record.views)} views
              </Badge>
            )}
            {record.post_url && (
              <a
                href={record.post_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center gap-0.5"
              >
                Live Post <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        )}

        <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <button
              disabled={stageIdx === 0}
              onClick={() => handleStepStage(record, -1)}
              className="p-1 rounded border border-zinc-200 text-zinc-500 hover:text-zinc-900 disabled:opacity-30"
              title="Move to previous stage"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <select
              className="text-[11px] font-medium bg-zinc-50 border border-zinc-200 rounded px-1.5 py-1 text-zinc-700 outline-none max-w-[115px]"
              value={record.status}
              onChange={(e) => handleStatusChange(record.id, e.target.value)}
            >
              {PIPELINE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              disabled={stageIdx === PIPELINE_STAGES.length - 1}
              onClick={() => handleStepStage(record, 1)}
              className="p-1 rounded border border-zinc-200 text-zinc-500 hover:text-zinc-900 disabled:opacity-30"
              title="Advance to next stage"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(stage === 'Product Sent' || stage === 'Content Drafted' || stage === 'Contract Signed') && (
            <Button
              size="xs"
              onClick={() => {
                setActiveRecordId(record.id);
                setIsSubmitModalOpen(true);
              }}
              className="bg-zinc-900 text-white hover:bg-zinc-800 text-[10px]"
            >
              Submit Draft
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-5rem)] pb-10 relative">
      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`Remove ${removeTarget?.creators?.name}?`}
        description="This removes the creator from this campaign pipeline. Their CRM profile remains intact."
        confirmLabel="Remove Creator"
        destructive
        onConfirm={handleRemoveCreator}
        onCancel={() => setRemoveTarget(null)}
      />

      <ConfirmDialog
        open={confirmDeleteCampaign}
        title={`Delete "${campaign.name}"?`}
        description="This permanently deletes the campaign and all pipeline data, approvals, and activity logs."
        confirmLabel="Delete Campaign"
        destructive
        onConfirm={handleDeleteCampaign}
        onCancel={() => setConfirmDeleteCampaign(false)}
      />

      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-200 pb-4 shrink-0">
        <div>
          <button
            onClick={() => router.push('/dashboard/campaigns')}
            className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 flex items-center gap-1 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Campaigns
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 tracking-tight">{campaign.name}</h1>
            <select
              className="text-xs font-bold rounded-full border border-zinc-200 bg-white px-3 py-1 outline-none cursor-pointer"
              value={campaign.status}
              onChange={(e) => handleCampaignStatusChange(e.target.value)}
            >
              <option value="Draft">Draft</option>
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-zinc-500">
            <span className="font-semibold text-zinc-700">{campaign.client_brand || 'Brand Campaign'}</span>
            <span>•</span>
            <span>{campaign.platform || 'Multi-platform'}</span>
            <span>•</span>
            <span>Budget: {formatINR(totalBudget)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setIsRoiModalOpen(true)} className="bg-white gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" /> ROI Predictor
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsBulkOutreachOpen(true)} className="bg-white gap-1.5">
            <Send className="w-3.5 h-3.5 text-emerald-600" /> Stage Outreach
          </Button>
          <Link href={`/dashboard/campaigns/${campaignId}/report`}>
            <Button variant="outline" size="sm" className="bg-white gap-1.5">
              <Presentation className="w-3.5 h-3.5" /> Client Report
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => setIsBriefModalOpen(true)} className="bg-white gap-1.5">
            <FileText className="w-3.5 h-3.5" /> Brief
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsActivitySidebarOpen(true)} className="bg-white gap-1.5">
            <History className="w-3.5 h-3.5" /> Logs ({activityLogs.length})
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportRoster} className="bg-white gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/dashboard/campaigns/${campaignId}/edit`)}
            className="bg-white gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" /> Settings
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmDeleteCampaign(true)}
            className="bg-white text-red-600 border-red-200 hover:bg-red-50"
            title="Delete Campaign"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
          <Button onClick={() => setIsAddModalOpen(true)} size="sm" className="bg-zinc-900 text-white hover:bg-zinc-800 gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Creators
          </Button>
        </div>
      </div>

      {/* KPI STRIP & VIEW SWITCHER */}
      <div className="mt-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 shrink-0">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
          <div className="bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Creators</div>
            <div className="text-lg font-black text-zinc-900">{pipeline.length}</div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Committed Spend</div>
            <div className={`text-lg font-black ${totalCommitted > totalBudget && totalBudget > 0 ? 'text-red-600' : 'text-zinc-900'}`}>
              {formatINR(totalCommitted)}
            </div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Live / Done</div>
            <div className="text-lg font-black text-emerald-600">
              {liveCount} <span className="text-xs font-medium text-zinc-400">/ {pipeline.length}</span>
            </div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Total Reach</div>
            <div className="text-lg font-black text-blue-600">{formatCompactNumber(totalViews)}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Filter creators..."
            value={stageSearch}
            onChange={(e) => setStageSearch(e.target.value)}
            className="w-44 h-9 bg-white text-xs"
          />
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-0.5 text-xs font-semibold">
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 ${
                viewMode === 'kanban' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
              }`}
              title="Horizontal Kanban Board"
            >
              <Columns3 className="w-3.5 h-3.5" /> Board
            </button>
            <button
              onClick={() => setViewMode('full')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 ${
                viewMode === 'full' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
              }`}
              title="All Stages Full Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Full View
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 ${
                viewMode === 'table' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
              }`}
              title="Bulk Table View"
            >
              <List className="w-3.5 h-3.5" /> Table
            </button>
          </div>
        </div>
      </div>

      {/* STAGE QUICK-JUMP / FOCUS PILLS */}
      {viewMode !== 'table' && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            onClick={() => setFocusedStage('All')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
              focusedStage === 'All'
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            All Stages ({pipeline.length})
          </button>
          {PIPELINE_STAGES.map((stage) => {
            const count = filteredPipeline.filter((p) => p.status === stage).length;
            const active = focusedStage === stage;
            return (
              <button
                key={stage}
                onClick={() => handleStageJump(stage)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-zinc-900 text-white'
                    : count > 0
                    ? 'bg-white border border-zinc-300 text-zinc-800 hover:bg-zinc-100'
                    : 'bg-white/70 border border-zinc-200 text-zinc-400 hover:text-zinc-700'
                }`}
              >
                {stage} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* VIEW 1: HORIZONTAL KANBAN BOARD (NO CLIPPING ON COMPLETED COLUMN) */}
      {viewMode === 'kanban' && (
        <div className="mt-4 flex-1 w-full overflow-x-auto pb-4">
          <div className="inline-flex gap-4 min-w-full pr-10 items-stretch">
            {visibleStages.map((stage) => {
              const stageIdx = PIPELINE_STAGES.indexOf(stage);
              const stageRecords = filteredPipeline.filter((p) => p.status === stage);

              return (
                <div
                  key={stage}
                  ref={(el) => {
                    stageRefs.current[stage] = el;
                  }}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, stage)}
                  className={`${
                    focusedStage !== 'All' ? 'w-full max-w-xl' : 'w-[300px] shrink-0'
                  } flex flex-col rounded-2xl border transition-all min-h-[420px] ${
                    draggedRecordId ? 'border-dashed border-zinc-400 bg-zinc-100/80' : 'border-zinc-200 bg-zinc-100/70'
                  }`}
                >
                  <div className="px-3.5 py-3 border-b border-zinc-200/80 flex items-center justify-between bg-white rounded-t-2xl shrink-0">
                    <h3 className="font-bold text-zinc-900 text-xs uppercase tracking-wider">{stage}</h3>
                    <span className="bg-zinc-900 text-white text-[11px] font-bold px-2 py-0.5 rounded-full">
                      {stageRecords.length}
                    </span>
                  </div>

                  <div className="flex-1 p-2.5 space-y-2.5">
                    {stageRecords.map((record) => renderCreatorCard(record, stage, stageIdx))}
                    {stageRecords.length === 0 && (
                      <div className="h-24 border-2 border-dashed border-zinc-200 rounded-xl flex items-center justify-center text-xs text-zinc-400 font-medium bg-white/50">
                        Drop creator here
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="w-4 shrink-0" aria-hidden="true" />
          </div>
        </div>
      )}

      {/* VIEW 2: FULL VIEW GRID (ALL 9 STAGES VISIBLE WITHOUT HORIZONTAL SCROLL) */}
      {viewMode === 'full' && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleStages.map((stage) => {
            const stageIdx = PIPELINE_STAGES.indexOf(stage);
            const stageRecords = filteredPipeline.filter((p) => p.status === stage);

            return (
              <div
                key={stage}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, stage)}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-zinc-100/60 min-h-[220px]"
              >
                <div className="px-4 py-3 border-b border-zinc-200/80 flex items-center justify-between bg-white rounded-t-2xl">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-zinc-400">0{stageIdx + 1}</span>
                    <h3 className="font-bold text-zinc-900 text-xs uppercase tracking-wider">{stage}</h3>
                  </div>
                  <span className="bg-zinc-900 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                    {stageRecords.length}
                  </span>
                </div>
                <div className="p-3 space-y-2.5 flex-1">
                  {stageRecords.map((record) => renderCreatorCard(record, stage, stageIdx))}
                  {stageRecords.length === 0 && (
                    <div className="h-24 border-2 border-dashed border-zinc-200 rounded-xl flex items-center justify-center text-xs text-zinc-400 bg-white/40">
                      No creators in {stage}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: BULK TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="mt-4 space-y-3">
          {selectedRecordIds.length > 0 && (
            <div className="bg-zinc-900 text-white px-4 py-2.5 rounded-xl flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold">{selectedRecordIds.length} creator(s) selected</span>
              <div className="flex items-center gap-2">
                <select
                  className="h-8 rounded-lg bg-zinc-800 border border-zinc-700 text-xs px-2.5 text-white"
                  value={bulkMoveStage}
                  onChange={(e) => setBulkMoveStage(e.target.value)}
                >
                  {PIPELINE_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <Button size="xs" onClick={handleBulkMove} className="bg-white text-zinc-900 hover:bg-zinc-200">
                  Move Selected
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => setSelectedRecordIds([])}
                  className="text-zinc-300 hover:text-white"
                >
                  Clear
                </Button>
              </div>
            </div>
          )}

          <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200">
              <thead className="bg-zinc-50">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={
                        filteredPipeline.length > 0 && selectedRecordIds.length === filteredPipeline.length
                      }
                      onChange={(e) =>
                        setSelectedRecordIds(e.target.checked ? filteredPipeline.map((p) => p.id) : [])
                      }
                      className="rounded border-zinc-300"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Creator</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Stage</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-zinc-500 uppercase">Agreed Fee</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Code</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-zinc-500 uppercase">Views</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-zinc-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredPipeline.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-zinc-500">
                      No creators in pipeline.
                    </td>
                  </tr>
                ) : (
                  filteredPipeline.map((rec) => {
                    const checked = selectedRecordIds.includes(rec.id);
                    return (
                      <tr key={rec.id} className="hover:bg-zinc-50">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedRecordIds((prev) =>
                                prev.includes(rec.id) ? prev.filter((id) => id !== rec.id) : [...prev, rec.id]
                              )
                            }
                            className="rounded border-zinc-300"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-sm font-bold text-zinc-900">{rec.creators?.name}</div>
                          <div className="text-xs text-zinc-500">{rec.creators?.niche_category || 'General'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            className="text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg px-2 py-1"
                            value={rec.status}
                            onChange={(e) => handleStatusChange(rec.id, e.target.value)}
                          >
                            {PIPELINE_STAGES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-zinc-900">
                          {formatINR(rec.agreed_fee ?? rec.creators?.pricing ?? 0)}
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-600">{rec.tracking_code || '-'}</td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-blue-600">
                          {formatCompactNumber(rec.views)}
                        </td>
                        <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                          <Button size="xs" variant="outline" onClick={() => copyPortalLink(rec.id)}>
                            Portal Link
                          </Button>
                          <Button size="xs" variant="outline" onClick={() => openInspector(rec)}>
                            Edit
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            className="text-red-600 border-red-200"
                            onClick={() => setRemoveTarget(rec)}
                          >
                            Remove
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ROI & REACH PREDICTOR MODAL */}
      {isRoiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-zinc-900">Campaign ROI &amp; Reach Predictor</h3>
                <p className="text-xs text-zinc-500">Live projection based on your {pipeline.length} assigned creator(s).</p>
              </div>
              <button onClick={() => setIsRoiModalOpen(false)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="text-[11px] font-bold uppercase text-zinc-400">Combined Audience</div>
                <div className="text-2xl font-black text-zinc-900 mt-1">{formatCompactNumber(totalFollowers)}</div>
              </div>
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                <div className="text-[11px] font-bold uppercase text-blue-600">Projected Organic Views</div>
                <div className="text-2xl font-black text-blue-700 mt-1">{formatCompactNumber(projectedViews)}</div>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold uppercase text-emerald-600">Projected Engagements</div>
                <div className="text-2xl font-black text-emerald-700 mt-1">{formatCompactNumber(projectedEngagements)}</div>
              </div>
              <div className="p-4 rounded-xl bg-zinc-950 text-white">
                <div className="text-[11px] font-bold uppercase text-zinc-400">Projected CPM</div>
                <div className="text-2xl font-black mt-1">₹{projectedCPM}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 flex justify-between">
              <span>Budget Allocation:</span>
              <span className="font-bold text-zinc-900">
                {formatINR(totalCommitted)} committed of {formatINR(totalBudget)}
              </span>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setIsRoiModalOpen(false)} className="bg-zinc-900 text-white">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* BULK STAGE OUTREACH QUEUE MODAL */}
      {isBulkOutreachOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-lg font-bold text-zinc-900">Stage Outreach Queue</h3>
                <p className="text-xs text-zinc-500">Send personalized pitches or nudges to every creator in a stage.</p>
              </div>
              <button onClick={() => setIsBulkOutreachOpen(false)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
              <div className="space-y-1">
                <Label>Pipeline Stage</Label>
                <select
                  className="w-full h-9 border border-input rounded-lg px-3 text-sm bg-white"
                  value={outreachStage}
                  onChange={(e) => setOutreachStage(e.target.value)}
                >
                  {PIPELINE_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s} ({pipeline.filter((p) => p.status === s).length})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Outreach Template</Label>
                <select
                  className="w-full h-9 border border-input rounded-lg px-3 text-sm bg-white"
                  value={outreachTplIdx}
                  onChange={(e) => setOutreachTplIdx(Number(e.target.value))}
                >
                  {DEFAULT_OUTREACH_TEMPLATES.map((t, i) => (
                    <option key={t.name} value={i}>
                      {t.name} ({t.channel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto border border-zinc-200 rounded-xl divide-y divide-zinc-100">
              {outreachTargets.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-500">
                  No creators currently in <strong>{outreachStage}</strong>.
                </div>
              ) : (
                outreachTargets.map((rec) => {
                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                  const msg = interpolateTemplate(activeTemplate.body, {
                    creator_name: rec.creators?.name || 'Creator',
                    campaign_name: campaign.name,
                    brand_name: campaign.client_brand || 'Our Brand',
                    niche: rec.creators?.niche_category || 'content',
                    fee: formatINR(rec.agreed_fee ?? rec.creators?.pricing ?? 0),
                    deliverables: rec.deliverables || 'Campaign Deliverables',
                    portal_url: `${origin}/portal/${rec.id}`,
                  });
                  const wa = buildWhatsAppUrl(rec.creators?.phone_number, msg);
                  const mail = buildMailtoUrl(
                    rec.creators?.email,
                    interpolateTemplate(activeTemplate.subject, {
                      creator_name: rec.creators?.name || 'Creator',
                      campaign_name: campaign.name,
                      brand_name: campaign.client_brand || 'Our Brand',
                    }),
                    msg
                  );

                  return (
                    <div key={rec.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-zinc-900">{rec.creators?.name}</div>
                        <div className="text-xs text-zinc-500 truncate">{msg}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (rec.status === 'Shortlisted') handleStatusChange(rec.id, 'Reached Out');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#25D366] text-white text-xs font-bold hover:bg-[#1ebe57]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                        )}
                        {mail && (
                          <a
                            href={mail}
                            onClick={() => {
                              if (rec.status === 'Shortlisted') handleStatusChange(rec.id, 'Reached Out');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-800 text-xs font-bold hover:bg-zinc-100"
                          >
                            <Mail className="w-3.5 h-3.5" /> Email
                          </a>
                        )}
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard.writeText(msg);
                            toast({ title: `Copied message for ${rec.creators?.name}`, variant: 'success' });
                          }}
                        >
                          Copy
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* PLACEMENT INSPECTOR DRAWER */}
      {inspectRecord && (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            <div className="p-5 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900">{inspectRecord.creators?.name}</h3>
                <p className="text-xs text-zinc-500">Placement Details, Tracking &amp; Performance</p>
              </div>
              <button onClick={() => setInspectRecord(null)} className="p-1.5 rounded hover:bg-zinc-200 text-zinc-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveInspect} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-zinc-700">Creator Portal Link</div>
                  <div className="text-[11px] text-zinc-500">Link-only Google Drive / YouTube submission portal</div>
                </div>
                <Button type="button" size="xs" variant="outline" onClick={() => copyPortalLink(inspectRecord.id)}>
                  <Copy className="w-3 h-3 mr-1" /> Copy Link
                </Button>
              </div>

              {inspectRecord.creators?.phone_number && (
                <a
                  href={
                    buildWhatsAppUrl(
                      inspectRecord.creators.phone_number,
                      `Hi ${inspectRecord.creators.name}, here is your creator portal for ${campaign.name}: ${
                        typeof window !== 'undefined' ? window.location.origin : ''
                      }/portal/${inspectRecord.id}`
                    ) || '#'
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#25D366] hover:bg-[#1ebe57] text-white text-xs font-bold transition-colors"
                >
                  <Send className="w-3.5 h-3.5" /> Send Portal Link via WhatsApp
                </a>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Agreed Fee (₹)</Label>
                  <Input
                    type="number"
                    value={inspectForm.agreed_fee}
                    onChange={(e) => setInspectForm({ ...inspectForm, agreed_fee: e.target.value })}
                    placeholder="25000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Promo / UTM Code</Label>
                  <Input
                    value={inspectForm.tracking_code}
                    onChange={(e) => setInspectForm({ ...inspectForm, tracking_code: e.target.value })}
                    placeholder="e.g. RAHUL15"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Agreed Deliverables</Label>
                <Input
                  value={inspectForm.deliverables}
                  onChange={(e) => setInspectForm({ ...inspectForm, deliverables: e.target.value })}
                  placeholder="e.g. 1x Instagram Reel + 2x Story Frames"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Live Post URL</Label>
                <Input
                  type="url"
                  value={inspectForm.post_url}
                  onChange={(e) => setInspectForm({ ...inspectForm, post_url: e.target.value })}
                  placeholder="https://instagram.com/reel/..."
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5">
                  <Label>Views</Label>
                  <Input
                    type="number"
                    value={inspectForm.views}
                    onChange={(e) => setInspectForm({ ...inspectForm, views: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Likes</Label>
                  <Input
                    type="number"
                    value={inspectForm.likes}
                    onChange={(e) => setInspectForm({ ...inspectForm, likes: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Comments</Label>
                  <Input
                    type="number"
                    value={inspectForm.comments}
                    onChange={(e) => setInspectForm({ ...inspectForm, comments: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Placement Notes</Label>
                <textarea
                  className="w-full border border-input rounded-lg p-2.5 text-sm h-20 resize-none outline-none"
                  value={inspectForm.notes}
                  onChange={(e) => setInspectForm({ ...inspectForm, notes: e.target.value })}
                  placeholder="Shipping tracking ID, usage rights, shoot date..."
                />
              </div>

              <div className="pt-3 flex gap-2">
                <Button type="button" variant="outline" onClick={() => setInspectRecord(null)} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingInspect} className="flex-1 bg-zinc-900 text-white">
                  {isSavingInspect ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SLIDE-OUT ACTIVITY SIDEBAR */}
      {isActivitySidebarOpen && (
        <div
          className="fixed inset-0 bg-black/25 backdrop-blur-xs z-40"
          onClick={() => setIsActivitySidebarOpen(false)}
        />
      )}
      <div
        className={`fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-50 flex flex-col transform transition-transform duration-300 ${
          isActivitySidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="p-5 border-b border-zinc-200 flex justify-between items-center bg-zinc-50 shrink-0">
          <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <History className="w-4 h-4 text-zinc-500" />
            Activity &amp; Audit Log
          </h2>
          <button onClick={() => setIsActivitySidebarOpen(false)} className="text-zinc-400 hover:text-zinc-700 p-1 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-white">
          {activityLogs.length === 0 ? (
            <div className="text-sm text-zinc-500 text-center py-10">No activity recorded yet.</div>
          ) : (
            <div className="border-l-2 border-zinc-100 ml-2 pl-5 space-y-5">
              {activityLogs.map((log) => (
                <div key={log.id} className="relative">
                  <div className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 bg-zinc-900 rounded-full border-2 border-white" />
                  <div className="text-sm text-zinc-900 font-medium">{log.details}</div>
                  <div className="text-xs text-zinc-400 mt-1 flex gap-2 items-center">
                    <span className="bg-zinc-100 px-1.5 py-0.5 rounded text-zinc-600 font-medium">{log.action_type}</span>
                    <span>{new Date(log.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BRIEF MODAL */}
      {isBriefModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-zinc-200 flex flex-col max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 bg-zinc-50 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">Campaign Brief &amp; Deliverables</h2>
                <p className="text-xs text-zinc-500">Shared with creators via their submission portal.</p>
              </div>
              <button onClick={() => setIsBriefModalOpen(false)} className="text-zinc-400 hover:text-zinc-700 p-1 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 min-h-[280px]">
              {isEditingBrief ? (
                <textarea
                  className="w-full min-h-[280px] p-4 border border-zinc-300 rounded-xl text-sm text-zinc-800 leading-relaxed focus:ring-2 focus:ring-zinc-900 outline-none resize-none font-mono"
                  placeholder="Outline campaign deliverables, talking points, hashtags, do's & don'ts..."
                  value={briefText}
                  onChange={(e) => setBriefText(e.target.value)}
                  autoFocus
                />
              ) : (
                <div className="text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">
                  {campaign.brief || (
                    <span className="text-zinc-400 italic">No brief drafted yet. Click Edit Brief to add one.</span>
                  )}
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-2">
              {isEditingBrief ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setBriefText(
                        generateSmartCampaignBrief({
                          name: campaign.name,
                          brand: campaign.client_brand,
                          platform: campaign.platform,
                        })
                      );
                      toast({ title: 'Generated agency brief template!', variant: 'success' });
                    }}
                    className="bg-white gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Auto-Draft Brief
                  </Button>
                  <div className="flex gap-2 ml-auto">
                    <Button variant="outline" onClick={() => setIsEditingBrief(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSaveBrief} disabled={isSavingBrief} className="bg-zinc-900 text-white">
                      {isSavingBrief ? 'Saving...' : 'Save Brief'}
                    </Button>
                  </div>
                </>
              ) : (
                <Button variant="outline" onClick={() => setIsEditingBrief(true)} className="ml-auto">
                  Edit Brief
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MULTI-SELECT ADD CREATORS MODAL WITH SEARCH + NICHE FILTER */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg border border-zinc-200 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-lg font-bold text-zinc-900">Add Creators to Pipeline</h2>
              <div className="flex items-center gap-3">
                {filteredAvailableCreators.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      let remaining = Math.max(0, totalBudget - totalCommitted);
                      const ranked = [...filteredAvailableCreators]
                        .map((c) => ({
                          creator: c,
                          match: scoreCreatorMatch({
                            creatorPricing: c.pricing,
                            engagementRate: c.engagement_rate,
                            followers: c.follower_count,
                            remainingBudget: remaining || 100000,
                          }),
                        }))
                        .sort((a, b) => b.match.score - a.match.score);

                      const picked: string[] = [];
                      for (const item of ranked) {
                        const cost = Number(item.creator.pricing || 0);
                        if (remaining <= 0 || cost <= remaining) {
                          picked.push(item.creator.id);
                          remaining -= cost;
                          if (picked.length >= 6) break;
                        }
                      }
                      setSelectedCreatorIds(picked);
                      toast({
                        title: `Auto-selected ${picked.length} best-fit creator(s)`,
                        variant: 'success',
                      });
                    }}
                    className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Auto-Pick Best Fit
                  </button>
                )}
                {filteredAvailableCreators.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCreatorIds(
                        selectedCreatorIds.length === filteredAvailableCreators.length
                          ? []
                          : filteredAvailableCreators.map((c) => c.id)
                      )
                    }
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    {selectedCreatorIds.length === filteredAvailableCreators.length ? 'Deselect All' : 'Select All'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
              <Input
                placeholder="Search name, niche, city..."
                value={creatorSearchTerm}
                onChange={(e) => setCreatorSearchTerm(e.target.value)}
                className="sm:col-span-2"
                autoFocus
              />
              <select
                className="h-8 border border-input rounded-lg px-2 text-xs bg-white"
                value={creatorNicheFilter}
                onChange={(e) => setCreatorNicheFilter(e.target.value)}
              >
                <option value="">All Niches</option>
                {uniqueAvailableNiches.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto border border-zinc-200 rounded-xl bg-zinc-50/50 min-h-[200px] max-h-[340px]">
              {filteredAvailableCreators.length === 0 ? (
                <div className="p-6 text-center text-sm text-zinc-500">
                  {availableCreators.length === 0 ? 'No creators in CRM yet.' : 'No matching creators available.'}
                </div>
              ) : (
                filteredAvailableCreators.map((c) => {
                  const isSelected = selectedCreatorIds.includes(c.id);
                  const match = scoreCreatorMatch({
                    creatorPricing: c.pricing,
                    engagementRate: c.engagement_rate,
                    followers: c.follower_count,
                    remainingBudget: Math.max(0, totalBudget - totalCommitted),
                  });
                  return (
                    <div
                      key={c.id}
                      onClick={() =>
                        setSelectedCreatorIds((prev) =>
                          prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`p-3 border-b border-zinc-100 last:border-0 cursor-pointer flex items-center gap-3 transition-colors ${
                        isSelected ? 'bg-zinc-900/5 border-l-4 border-l-zinc-900' : 'bg-white hover:bg-zinc-50'
                      }`}
                    >
                      <input type="checkbox" checked={isSelected} readOnly className="w-4 h-4 rounded pointer-events-none" />
                      <div className="flex-1 flex justify-between items-center gap-2">
                        <div>
                          <div className="font-semibold text-sm text-zinc-900 flex items-center gap-2">
                            {c.name}
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                match.score >= 85
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : match.score >= 70
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-zinc-100 text-zinc-500'
                              }`}
                            >
                              {match.score}% {match.label}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-500">
                            {c.niche_category || 'General'} {c.city ? `• ${c.city}` : ''}{' '}
                            {c.engagement_rate ? `• ${c.engagement_rate}% ER` : ''}
                          </div>
                        </div>
                        <div className="text-xs font-semibold text-zinc-700 bg-zinc-100 px-2 py-1 rounded shrink-0">
                          {formatINR(c.pricing)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex gap-2.5 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setCreatorSearchTerm('');
                  setCreatorNicheFilter('');
                  setSelectedCreatorIds([]);
                }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleAddCreator}
                disabled={selectedCreatorIds.length === 0 || isAddingCreators}
                className="flex-1 bg-zinc-900 text-white"
              >
                {isAddingCreators
                  ? 'Adding...'
                  : selectedCreatorIds.length > 0
                  ? `Add ${selectedCreatorIds.length} Creator(s)`
                  : 'Select Creators'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* SUBMIT CONTENT MODAL (EXTERNAL LINKS ONLY) */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-zinc-200">
            <h2 className="text-lg font-bold mb-1 text-zinc-900">Submit External Draft Link</h2>
            <p className="text-xs text-zinc-500 mb-4">Paste a Google Drive, YouTube, Frame.io, or Dropbox URL (no file uploads).</p>
            <form onSubmit={handleContentSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Deliverable Type</Label>
                <select
                  className="w-full border border-input rounded-lg p-2 text-sm outline-none"
                  value={contentForm.deliverable_type}
                  onChange={(e) => setContentForm({ ...contentForm, deliverable_type: e.target.value })}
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
                  placeholder="https://drive.google.com/..."
                  value={contentForm.drive_link}
                  onChange={(e) => setContentForm({ ...contentForm, drive_link: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Caption / Notes</Label>
                <textarea
                  className="w-full border border-input rounded-lg p-2.5 text-sm outline-none h-24 resize-none"
                  placeholder="Drafted caption & hashtags..."
                  value={contentForm.caption}
                  onChange={(e) => setContentForm({ ...contentForm, caption: e.target.value })}
                />
              </div>
              <div className="flex gap-2.5 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsSubmitModalOpen(false)} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmittingContent} className="flex-1 bg-zinc-900 text-white">
                  {isSubmittingContent ? 'Submitting...' : 'Submit to Queue'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
