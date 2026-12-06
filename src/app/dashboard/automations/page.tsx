'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { useToast } from '@/components/ui/toast';
import {
  formatINR,
  interpolateTemplate,
  buildWhatsAppUrl,
  buildMailtoUrl,
} from '@/lib/format';
import {
  Zap,
  Send,
  FileSignature,
  Plus,
  MessageCircle,
  Mail,
  Copy,
  CheckCircle2,
  Printer,
  Trash2,
} from 'lucide-react';

type RuleItem = {
  id?: string;
  rule_key: string;
  name: string;
  description?: string;
  trigger_event: string;
  action_type: string;
  is_enabled: boolean;
  execution_count?: number;
};

type TemplateItem = {
  id?: string;
  name: string;
  channel: string;
  stage: string;
  subject?: string;
  body: string;
};

type OutreachLogItem = {
  id: string;
  channel: string;
  template_name?: string;
  message_preview?: string;
  creators?: { name?: string };
};

type ContractItem = {
  id: string;
  title: string;
  fee: number;
  deliverables?: string;
  usage_rights?: string;
  exclusivity?: string;
  payment_terms?: string;
  status: string;
  creators?: { name?: string; email?: string; phone_number?: string };
  campaigns?: { name?: string; client_brand?: string };
};

type SimpleCampaign = { id: string; name: string; client_brand?: string };
type SimpleCreator = { id: string; name: string; niche_category?: string; pricing?: number; phone_number?: string; email?: string };

export default function AutomationsPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'rules' | 'outreach' | 'contracts'>('rules');
  const [isLoading, setIsLoading] = useState(true);

  const [rules, setRules] = useState<RuleItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [outreachLogs, setOutreachLogs] = useState<OutreachLogItem[]>([]);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [campaigns, setCampaigns] = useState<SimpleCampaign[]>([]);
  const [creators, setCreators] = useState<SimpleCreator[]>([]);

  // Outreach Studio State
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [selectedCreatorId, setSelectedCreatorId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [outreachChannel, setOutreachChannel] = useState<'WhatsApp' | 'Email'>('WhatsApp');
  const [isNewTplOpen, setIsNewTplOpen] = useState(false);
  const [newTpl, setNewTpl] = useState({ name: '', channel: 'WhatsApp', stage: 'Shortlisted', subject: '', body: '' });

  // Contract Form & Print Preview
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [contractForm, setContractForm] = useState({
    campaign_id: '',
    creator_id: '',
    title: '',
    fee: '',
    deliverables: '1x Instagram Reel + 2x Story Frames',
    usage_rights: '90 days organic + paid amplification',
    exclusivity: '30 days category exclusivity',
    payment_terms: 'Net 15 upon content go-live',
  });
  const [previewContract, setPreviewContract] = useState<ContractItem | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const [autoRes, campRes, creRes] = await Promise.all([
        fetch(`/api/automations?userId=${userId}`),
        fetch(`/api/campaigns?userId=${userId}`),
        fetch(`/api/creators?userId=${userId}`),
      ]);

      if (autoRes.ok) {
        const autoJson = await autoRes.json();
        setRules(autoJson.rules || []);
        setTemplates(autoJson.templates || []);
        setOutreachLogs(autoJson.outreachLogs || []);
        setContracts(autoJson.contracts || []);
        if ((autoJson.templates || []).length > 0 && !selectedTemplateId) {
          const first = autoJson.templates[0];
          setSelectedTemplateId(first.id || first.name);
          setCustomSubject(first.subject || '');
          setCustomBody(first.body || '');
          setOutreachChannel(first.channel === 'Email' ? 'Email' : 'WhatsApp');
        }
      }
      if (campRes.ok) setCampaigns((await campRes.json()).campaigns || []);
      if (creRes.ok) setCreators((await creRes.json()).creators || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedTemplateId]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId || !active) return;

        const [autoRes, campRes, creRes] = await Promise.all([
          fetch(`/api/automations?userId=${userId}`),
          fetch(`/api/campaigns?userId=${userId}`),
          fetch(`/api/creators?userId=${userId}`),
        ]);

        if (!active) return;
        if (autoRes.ok) {
          const autoJson = await autoRes.json();
          setRules(autoJson.rules || []);
          setTemplates(autoJson.templates || []);
          setOutreachLogs(autoJson.outreachLogs || []);
          setContracts(autoJson.contracts || []);
          if ((autoJson.templates || []).length > 0) {
            const first = autoJson.templates[0];
            setSelectedTemplateId((prev) => prev || first.id || first.name);
            setCustomSubject((prev) => prev || first.subject || '');
            setCustomBody((prev) => prev || first.body || '');
            setOutreachChannel(first.channel === 'Email' ? 'Email' : 'WhatsApp');
          }
        }
        if (campRes.ok) setCampaigns((await campRes.json()).campaigns || []);
        if (creRes.ok) setCreators((await creRes.json()).creators || []);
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
  }, []);

  const handleToggleRule = async (rule: RuleItem) => {
    const nextVal = !rule.is_enabled;
    setRules((prev) => prev.map((r) => (r.rule_key === rule.rule_key ? { ...r, is_enabled: nextVal } : r)));

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/automations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, rule_key: rule.rule_key, is_enabled: nextVal }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to update rule');
      }

      toast({
        title: `${rule.name} ${nextVal ? 'enabled' : 'paused'}`,
        variant: 'success',
      });
    } catch (err) {
      setRules((prev) => prev.map((r) => (r.rule_key === rule.rule_key ? { ...r, is_enabled: !nextVal } : r)));
      toast({
        title: 'Rule update requires schema migration',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedCampaignId) || null,
    [campaigns, selectedCampaignId]
  );
  const selectedCreator = useMemo(
    () => creators.find((c) => c.id === selectedCreatorId) || null,
    [creators, selectedCreatorId]
  );

  const renderedPreview = useMemo(() => {
    const vars = {
      creator_name: selectedCreator?.name || 'Creator',
      campaign_name: selectedCampaign?.name || 'Upcoming Campaign',
      brand_name: selectedCampaign?.client_brand || 'Our Brand',
      niche: selectedCreator?.niche_category || 'your niche',
      fee: selectedCreator?.pricing ? formatINR(selectedCreator.pricing) : 'TBD',
      deliverables: '1x Reel + Stories',
      portal_url: typeof window !== 'undefined' ? `${window.location.origin}/dashboard/campaigns` : '',
    };
    return {
      subject: interpolateTemplate(customSubject, vars),
      body: interpolateTemplate(customBody, vars),
    };
  }, [customSubject, customBody, selectedCampaign, selectedCreator]);

  const handleSelectTemplate = (tpl: TemplateItem) => {
    setSelectedTemplateId(tpl.id || tpl.name);
    setCustomSubject(tpl.subject || '');
    setCustomBody(tpl.body || '');
    setOutreachChannel(tpl.channel === 'Email' ? 'Email' : 'WhatsApp');
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'template', user_id: userId, ...newTpl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save template');
      toast({ title: 'Outreach template saved', variant: 'success' });
      setIsNewTplOpen(false);
      setNewTpl({ name: '', channel: 'WhatsApp', stage: 'Shortlisted', subject: '', body: '' });
      loadAll();
    } catch (err) {
      toast({
        title: 'Could not save template',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDispatchOutreach = async (channel: 'WhatsApp' | 'Email') => {
    if (!selectedCreator) {
      toast({ title: 'Select a creator first', variant: 'error' });
      return;
    }

    if (channel === 'WhatsApp') {
      const url = buildWhatsAppUrl(selectedCreator.phone_number, renderedPreview.body);
      if (!url) {
        toast({ title: 'Creator has no phone number saved', variant: 'error' });
        return;
      }
      window.open(url, '_blank');
    } else {
      const url = buildMailtoUrl(selectedCreator.email, renderedPreview.subject, renderedPreview.body);
      if (!url) {
        toast({ title: 'Creator has no email saved', variant: 'error' });
        return;
      }
      window.location.href = url;
    }

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      const activeTpl = templates.find((t) => (t.id || t.name) === selectedTemplateId);

      await fetch('/api/outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          creator_id: selectedCreator.id,
          campaign_id: selectedCampaign?.id || null,
          channel,
          template_name: activeTpl?.name || 'Custom Outreach',
          message_preview: renderedPreview.body.slice(0, 180),
        }),
      });
      toast({ title: `Dispatched via ${channel}`, variant: 'success' });
      loadAll();
    } catch {
      // Non-blocking
    }
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, ...contractForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate contract');
      toast({ title: 'SOW Contract generated', variant: 'success' });
      setIsContractModalOpen(false);
      loadAll();
    } catch (err) {
      toast({
        title: 'Could not create contract',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleUpdateContractStatus = async (id: string, status: string) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      const res = await fetch('/api/contracts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, user_id: userId, status }),
      });
      if (!res.ok) throw new Error('Update failed');
      toast({
        title: status === 'Signed' ? 'Contract Signed & Pipeline Synced' : `Contract marked ${status}`,
        variant: 'success',
      });
      loadAll();
    } catch {
      toast({ title: 'Failed to update contract', variant: 'error' });
    }
  };

  const handleDeleteContract = async (id: string) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      await fetch(`/api/contracts?id=${id}&userId=${userId}`, { method: 'DELETE' });
      toast({ title: 'Contract deleted', variant: 'info' });
      loadAll();
    } catch {
      toast({ title: 'Failed to delete contract', variant: 'error' });
    }
  };

  if (isLoading) return <div className="p-8 text-zinc-500">Loading Automation Hub...</div>;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-5 print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="warning" className="gap-1">
              <Zap className="w-3 h-3" /> Workflow Automation
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Automation & Outreach Hub</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Automate pipeline transitions, outreach sequences, and smart creator SOW contracts.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
          <button
            onClick={() => setActiveTab('rules')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
              activeTab === 'rules' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5" /> Workflow Rules
          </button>
          <button
            onClick={() => setActiveTab('outreach')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
              activeTab === 'outreach' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Send className="w-3.5 h-3.5" /> Outreach Studio
          </button>
          <button
            onClick={() => setActiveTab('contracts')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
              activeTab === 'contracts' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <FileSignature className="w-3.5 h-3.5" /> Smart Contracts
          </button>
        </div>
      </div>

      {/* TAB 1: WORKFLOW RULES */}
      {activeTab === 'rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rules.map((rule) => (
            <div
              key={rule.rule_key}
              className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge variant={rule.is_enabled ? 'success' : 'secondary'}>
                      {rule.is_enabled ? 'Active' : 'Paused'}
                    </Badge>
                    <code className="text-[11px] text-zinc-500 bg-zinc-100 px-2 py-0.5 rounded">
                      {rule.trigger_event}
                    </code>
                  </div>
                  <h3 className="text-base font-bold text-zinc-900">{rule.name}</h3>
                  <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{rule.description}</p>
                </div>

                <button
                  onClick={() => handleToggleRule(rule)}
                  className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                    rule.is_enabled ? 'bg-emerald-500' : 'bg-zinc-300'
                  }`}
                  aria-label={`Toggle ${rule.name}`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      rule.is_enabled ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
                <span>
                  Action: <code className="text-zinc-700 font-semibold">{rule.action_type}</code>
                </span>
                <span className="font-medium">
                  Runs: <strong className="text-zinc-900">{rule.execution_count || 0}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: OUTREACH STUDIO */}
      {activeTab === 'outreach' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Templates List */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider">Templates</h3>
              <Button size="xs" variant="outline" onClick={() => setIsNewTplOpen(!isNewTplOpen)}>
                <Plus className="w-3 h-3 mr-1" /> New
              </Button>
            </div>

            {isNewTplOpen && (
              <form onSubmit={handleCreateTemplate} className="p-3 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2.5">
                <Input
                  required
                  placeholder="Template name"
                  value={newTpl.name}
                  onChange={(e) => setNewTpl({ ...newTpl, name: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    className="h-8 border border-input rounded-lg px-2 text-xs bg-white"
                    value={newTpl.channel}
                    onChange={(e) => setNewTpl({ ...newTpl, channel: e.target.value })}
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Email">Email</option>
                  </select>
                  <Input
                    placeholder="Stage"
                    value={newTpl.stage}
                    onChange={(e) => setNewTpl({ ...newTpl, stage: e.target.value })}
                  />
                </div>
                <Input
                  placeholder="Email subject (optional)"
                  value={newTpl.subject}
                  onChange={(e) => setNewTpl({ ...newTpl, subject: e.target.value })}
                />
                <textarea
                  required
                  className="w-full h-24 border border-input rounded-lg p-2 text-xs"
                  placeholder="Use {{creator_name}}, {{campaign_name}}, {{brand_name}}, {{fee}}..."
                  value={newTpl.body}
                  onChange={(e) => setNewTpl({ ...newTpl, body: e.target.value })}
                />
                <Button type="submit" size="xs" className="w-full bg-zinc-900 text-white">
                  Save Template
                </Button>
              </form>
            )}

            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {templates.map((tpl) => {
                const key = tpl.id || tpl.name;
                const active = selectedTemplateId === key;
                return (
                  <button
                    key={key}
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{tpl.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          active ? 'bg-zinc-800 text-zinc-200' : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {tpl.channel}
                      </span>
                    </div>
                    <div className={`text-[11px] mt-1 ${active ? 'text-zinc-300' : 'text-zinc-500'}`}>
                      Stage: {tpl.stage}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Composer & Live Preview */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-xs space-y-4">
              <h3 className="text-base font-bold text-zinc-900">Compose & Dispatch Outreach</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Target Creator *</Label>
                  <SearchableSelect
                    value={selectedCreatorId}
                    onChange={setSelectedCreatorId}
                    placeholder="Search & select creator..."
                    searchPlaceholder="Search by name or niche..."
                    options={creators.map((c) => ({
                      value: c.id,
                      label: c.name,
                      subtitle: c.niche_category || 'General',
                      badge: c.pricing ? formatINR(c.pricing) : undefined,
                    }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Campaign Context</Label>
                  <SearchableSelect
                    value={selectedCampaignId}
                    onChange={setSelectedCampaignId}
                    placeholder="Search & select campaign..."
                    searchPlaceholder="Search by campaign or brand..."
                    options={campaigns.map((c) => ({
                      value: c.id,
                      label: c.name,
                      subtitle: c.client_brand || 'Brand Workspace',
                    }))}
                  />
                </div>
              </div>

              {outreachChannel === 'Email' && (
                <div className="space-y-1.5">
                  <Label>Email Subject</Label>
                  <Input value={customSubject} onChange={(e) => setCustomSubject(e.target.value)} />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Template Body (supports &#123;&#123;creator_name&#125;&#125;, &#123;&#123;campaign_name&#125;&#125;, &#123;&#123;fee&#125;&#125;)</Label>
                <textarea
                  className="w-full h-32 border border-input rounded-xl p-3 text-sm outline-none"
                  value={customBody}
                  onChange={(e) => setCustomBody(e.target.value)}
                />
              </div>

              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Live Rendered Preview
                </div>
                {renderedPreview.subject && (
                  <div className="text-xs font-bold text-zinc-800 mb-1">Subject: {renderedPreview.subject}</div>
                )}
                <div className="text-sm text-zinc-700 whitespace-pre-wrap">{renderedPreview.body}</div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Button
                  type="button"
                  onClick={() => handleDispatchOutreach('WhatsApp')}
                  className="bg-[#25D366] hover:bg-[#1ebe57] text-white gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> Send via WhatsApp
                </Button>
                <Button type="button" variant="outline" onClick={() => handleDispatchOutreach('Email')} className="gap-1.5">
                  <Mail className="w-4 h-4" /> Send via Email
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    navigator.clipboard.writeText(renderedPreview.body);
                    toast({ title: 'Message copied to clipboard', variant: 'success' });
                  }}
                  className="gap-1.5"
                >
                  <Copy className="w-4 h-4" /> Copy Text
                </Button>
              </div>
            </div>

            {/* Recent Outreach Logs */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs">
              <h4 className="text-sm font-bold text-zinc-900 mb-3">Recent Outreach History</h4>
              {outreachLogs.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">No outreach dispatches logged yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {outreachLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                      <div className="min-w-0">
                        <span className="font-bold text-zinc-900">{log.creators?.name || 'Creator'}</span>
                        <span className="text-zinc-400 mx-1.5">•</span>
                        <span className="text-zinc-600">{log.template_name}</span>
                        <div className="text-zinc-400 truncate mt-0.5">{log.message_preview}</div>
                      </div>
                      <Badge variant="info">{log.channel}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SMART CONTRACTS */}
      {activeTab === 'contracts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between print:hidden">
            <p className="text-sm text-zinc-500">
              Generate ready-to-sign SOW agreements and automatically advance pipeline status upon signing.
            </p>
            <Button onClick={() => setIsContractModalOpen(true)} className="bg-zinc-900 text-white gap-1.5">
              <Plus className="w-4 h-4" /> New SOW Contract
            </Button>
          </div>

          {previewContract ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-8 sm:p-12 shadow-sm max-w-3xl mx-auto">
              <div className="flex justify-between items-center mb-8 print:hidden">
                <Button variant="ghost" onClick={() => setPreviewContract(null)}>
                  ← Back to Contracts
                </Button>
                <Button onClick={() => window.print()} className="bg-zinc-900 text-white gap-1.5">
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </Button>
              </div>
              <div className="border-b border-zinc-200 pb-6 mb-6 flex justify-between items-start">
                <div>
                  <h2 className="text-2xl font-black text-zinc-900">INFLUENCER STATEMENT OF WORK</h2>
                  <p className="text-sm text-zinc-500 mt-1">{previewContract.title}</p>
                </div>
                <Badge variant={previewContract.status === 'Signed' ? 'success' : 'warning'}>
                  {previewContract.status}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-6 text-sm mb-8">
                <div>
                  <div className="text-xs font-bold uppercase text-zinc-400 mb-1">Brand / Client</div>
                  <div className="font-bold text-zinc-900">
                    {previewContract.campaigns?.client_brand || previewContract.campaigns?.name}
                  </div>
                  <div className="text-zinc-600">Campaign: {previewContract.campaigns?.name}</div>
                </div>
                <div>
                  <div className="text-xs font-bold uppercase text-zinc-400 mb-1">Creator</div>
                  <div className="font-bold text-zinc-900">{previewContract.creators?.name}</div>
                  <div className="text-zinc-600">{previewContract.creators?.email || previewContract.creators?.phone_number || ''}</div>
                </div>
              </div>
              <div className="space-y-4 text-sm text-zinc-700 border-t border-b border-zinc-200 py-6 mb-8">
                <div>
                  <strong className="text-zinc-900">1. Scope & Deliverables:</strong> {previewContract.deliverables}
                </div>
                <div>
                  <strong className="text-zinc-900">2. Compensation:</strong> {formatINR(previewContract.fee)} ({previewContract.payment_terms})
                </div>
                <div>
                  <strong className="text-zinc-900">3. Usage Rights:</strong> {previewContract.usage_rights}
                </div>
                <div>
                  <strong className="text-zinc-900">4. Exclusivity:</strong> {previewContract.exclusivity}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-12 pt-8">
                <div>
                  <div className="h-12 border-b border-zinc-300 mb-2" />
                  <div className="text-xs font-bold text-zinc-500 uppercase">Brand Representative</div>
                </div>
                <div>
                  <div className="h-12 border-b border-zinc-300 mb-2" />
                  <div className="text-xs font-bold text-zinc-500 uppercase">Creator Signature</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs overflow-hidden overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Contract Title</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Creator & Campaign</th>
                    <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase">Fee</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Status</th>
                    <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {contracts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-sm text-zinc-500">
                        No smart contracts created yet.
                      </td>
                    </tr>
                  ) : (
                    contracts.map((ct) => (
                      <tr key={ct.id} className="hover:bg-zinc-50">
                        <td className="px-6 py-4">
                          <div className="text-sm font-bold text-zinc-900">{ct.title}</div>
                          <div className="text-xs text-zinc-500 truncate max-w-xs">{ct.deliverables}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-semibold text-zinc-900">{ct.creators?.name}</div>
                          <div className="text-xs text-zinc-500">{ct.campaigns?.name}</div>
                        </td>
                        <td className="px-6 py-4 text-right text-sm font-bold text-zinc-900">
                          {formatINR(ct.fee)}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={ct.status === 'Signed' ? 'success' : ct.status === 'Sent' ? 'info' : 'secondary'}>
                            {ct.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-right space-x-1.5">
                          <Button size="xs" variant="outline" onClick={() => setPreviewContract(ct)}>
                            View / PDF
                          </Button>
                          {ct.status !== 'Signed' && (
                            <Button
                              size="xs"
                              onClick={() => handleUpdateContractStatus(ct.id, 'Signed')}
                              className="bg-zinc-900 text-white gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Mark Signed
                            </Button>
                          )}
                          <button
                            onClick={() => handleDeleteContract(ct.id)}
                            className="p-1 text-zinc-400 hover:text-red-600"
                            title="Delete Contract"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* NEW CONTRACT MODAL */}
      {isContractModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-lg w-full p-6">
            <h3 className="text-lg font-bold text-zinc-900 mb-4">Generate Smart SOW Contract</h3>
            <form onSubmit={handleCreateContract} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Campaign *</Label>
                  <SearchableSelect
                    required
                    value={contractForm.campaign_id}
                    onChange={(val) => setContractForm({ ...contractForm, campaign_id: val })}
                    placeholder="Search campaign..."
                    searchPlaceholder="Type campaign or brand..."
                    options={campaigns.map((c) => ({
                      value: c.id,
                      label: c.name,
                      subtitle: c.client_brand || 'Brand Workspace',
                    }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Creator *</Label>
                  <SearchableSelect
                    required
                    value={contractForm.creator_id}
                    onChange={(val) => {
                      const cre = creators.find((x) => x.id === val);
                      setContractForm({
                        ...contractForm,
                        creator_id: val,
                        fee: cre?.pricing ? String(cre.pricing) : contractForm.fee,
                        title: contractForm.title || `${cre?.name || 'Creator'} Collaboration SOW`,
                      });
                    }}
                    placeholder="Search creator..."
                    searchPlaceholder="Type creator name or niche..."
                    options={creators.map((c) => ({
                      value: c.id,
                      label: c.name,
                      subtitle: c.niche_category || 'General',
                      badge: c.pricing ? formatINR(c.pricing) : undefined,
                    }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Contract Title *</Label>
                  <Input
                    required
                    value={contractForm.title}
                    onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })}
                    placeholder="Creator SOW Agreement"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Fee (₹)</Label>
                  <Input
                    type="number"
                    value={contractForm.fee}
                    onChange={(e) => setContractForm({ ...contractForm, fee: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Deliverables</Label>
                <Input
                  value={contractForm.deliverables}
                  onChange={(e) => setContractForm({ ...contractForm, deliverables: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Usage Rights</Label>
                  <Input
                    value={contractForm.usage_rights}
                    onChange={(e) => setContractForm({ ...contractForm, usage_rights: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Payment Terms</Label>
                  <Input
                    value={contractForm.payment_terms}
                    onChange={(e) => setContractForm({ ...contractForm, payment_terms: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <Button type="button" variant="outline" onClick={() => setIsContractModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="bg-zinc-900 text-white">
                  Generate SOW
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
