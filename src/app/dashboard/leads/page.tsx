'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/library/supabase';
import { isAdminEmail } from '@/lib/admin';
import { buildMailtoUrl, downloadCSV } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Inbox, Search, Mail, Copy, Trash2, Download, ShieldCheck, Edit3, RefreshCw, Check, X } from 'lucide-react';

type LeadRow = {
  id: string;
  name: string;
  company: string;
  email: string;
  monthly_spend?: string | null;
  created_at: string;
};

const SPEND_LABELS: Record<string, string> = {
  'under-1L': 'Under ₹1 Lakh',
  '1L-5L': '₹1L – ₹5L',
  '5L-20L': '₹5L – ₹20L',
  '20L+': '₹20 Lakhs+',
};

export default function AdminLeadsPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [authorized, setAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [spendFilter, setSpendFilter] = useState('All');
  const [deleteTarget, setDeleteTarget] = useState<LeadRow | null>(null);

  const [inviteCode, setInviteCode] = useState(
    process.env.NEXT_PUBLIC_INVITE_CODE || 'INVODE-VIP-2026'
  );
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [codeDraft, setCodeDraft] = useState('');
  const [isSavingCode, setIsSavingCode] = useState(false);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.replace('/login');
          return;
        }

        if (!isAdminEmail(session.user.email)) {
          router.replace('/dashboard');
          return;
        }

        if (!active) return;
        setAuthorized(true);

        const [res, codeRes] = await Promise.all([
          fetch('/api/leads', {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }),
          fetch('/api/invite-code', {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }),
        ]);
        if (res.ok && active) {
          const data = await res.json();
          setLeads(data.leads || []);
        }
        if (codeRes.ok && active) {
          const codeData = await codeRes.json();
          if (codeData.inviteCode) setInviteCode(codeData.inviteCode);
        }
      } catch {
        if (active) toast({ title: 'Failed to load leads', variant: 'error' });
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [router, toast]);

  const handleSaveInviteCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = codeDraft.trim();
    if (trimmed.length < 4) {
      toast({ title: 'Invite code must be at least 4 characters', variant: 'error' });
      return;
    }

    setIsSavingCode(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch('/api/invite-code', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ inviteCode: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save invite code');

      setInviteCode(data.inviteCode);
      setIsEditingCode(false);
      toast({
        title: 'Workspace invite code updated',
        description: `New sign-ups now require "${data.inviteCode}".`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not update invite code',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsSavingCode(false);
    }
  };

  const handleGenerateRandomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCodeDraft(`INVODE-${suffix}`);
  };

  const handleDeleteLead = async () => {
    if (!deleteTarget) return;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch(`/api/leads?id=${deleteTarget.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      if (!res.ok) throw new Error('Delete failed');

      setLeads((prev) => prev.filter((l) => l.id !== deleteTarget.id));
      toast({ title: 'Lead deleted', variant: 'info' });
      setDeleteTarget(null);
    } catch {
      toast({ title: 'Could not delete lead', variant: 'error' });
    }
  };

  const handleCopyInvite = (lead: LeadRow) => {
    const loginUrl = typeof window !== 'undefined' ? `${window.location.origin}/login` : '';
    const msg = `Hi ${lead.name},\n\nThanks for requesting access to Invode for ${lead.company}! Here is your exclusive Workspace Invite Code:\n\nInvite Code: ${inviteCode}\nSign up here: ${loginUrl}\n\nLooking forward to helping you scale your creator campaigns!`;
    navigator.clipboard.writeText(msg);
    toast({
      title: `Invite message copied for ${lead.name}`,
      description: `Includes code ${inviteCode}`,
      variant: 'success',
    });
  };

  const filteredLeads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return leads.filter((l) => {
      const matchesSpend = spendFilter === 'All' || (l.monthly_spend || '') === spendFilter;
      const matchesSearch =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q);
      return matchesSpend && matchesSearch;
    });
  }, [leads, searchTerm, spendFilter]);

  const handleExportCSV = () => {
    const headers = ['Name', 'Company', 'Email', 'Monthly Spend', 'Submitted At'];
    const rows = filteredLeads.map((l) => [
      l.name,
      l.company,
      l.email,
      l.monthly_spend ? SPEND_LABELS[l.monthly_spend] || l.monthly_spend : 'Not specified',
      new Date(l.created_at).toLocaleString(),
    ]);
    downloadCSV('invode_inbound_leads.csv', headers, rows);
    toast({ title: 'Exported leads CSV', variant: 'success' });
  };

  if (isLoading || !authorized) {
    return (
      <div className="p-8 text-sm text-zinc-500 font-medium">
        Verifying admin permissions...
      </div>
    );
  }

  const highValueLeads = leads.filter(
    (l) => l.monthly_spend === '5L-20L' || l.monthly_spend === '20L+'
  ).length;

  return (
    <div className="space-y-6 pb-12">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove lead "${deleteTarget?.name}"?`}
        description="This permanently deletes this demo/access request from your leads inbox."
        confirmLabel="Delete Lead"
        destructive
        onConfirm={handleDeleteLead}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="info" className="gap-1">
              <ShieldCheck className="w-3 h-3" /> Admin Only
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
            <Inbox className="w-6 h-6 text-zinc-700" /> Inbound Sales Leads
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Demo &amp; workspace access requests submitted from the landing page.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={handleExportCSV} className="bg-white gap-1.5">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Total Leads</div>
          <div className="text-3xl font-black text-zinc-900 mt-1">{leads.length}</div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">High-Spend (₹5L+/mo)</div>
          <div className="text-3xl font-black text-emerald-600 mt-1">{highValueLeads}</div>
        </div>
        <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">Active Invite Code</div>
            {!isEditingCode && (
              <button
                type="button"
                onClick={() => {
                  setCodeDraft(inviteCode);
                  setIsEditingCode(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-md transition-colors"
              >
                <Edit3 className="w-3 h-3" /> Edit
              </button>
            )}
          </div>

          {isEditingCode ? (
            <form onSubmit={handleSaveInviteCode} className="mt-2 space-y-2">
              <div className="flex items-center gap-1.5">
                <Input
                  required
                  value={codeDraft}
                  onChange={(e) => setCodeDraft(e.target.value)}
                  className="h-8 bg-zinc-900 border-zinc-700 text-emerald-400 font-mono text-sm"
                  placeholder="INVODE-VIP-2026"
                />
                <button
                  type="button"
                  onClick={handleGenerateRandomCode}
                  title="Generate random code"
                  className="h-8 px-2 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditingCode(false)}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white px-2 py-1"
                >
                  <X className="w-3 h-3" /> Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCode}
                  className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 px-2.5 py-1 rounded-md"
                >
                  <Check className="w-3 h-3" /> {isSavingCode ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-lg font-mono font-bold text-emerald-400 mt-1.5 truncate">{inviteCode}</div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search by name, company, or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 bg-white"
          />
        </div>
        <select
          className="h-9 border border-input rounded-lg px-3 text-xs font-medium bg-white"
          value={spendFilter}
          onChange={(e) => setSpendFilter(e.target.value)}
        >
          <option value="All">All Spend Tiers</option>
          <option value="under-1L">Under ₹1 Lakh</option>
          <option value="1L-5L">₹1L – ₹5L</option>
          <option value="5L-20L">₹5L – ₹20L</option>
          <option value="20L+">₹20 Lakhs+</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs overflow-hidden overflow-x-auto">
        <table className="min-w-full divide-y divide-zinc-200">
          <thead className="bg-zinc-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Contact</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Brand / Agency</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Monthly Spend</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Received</th>
              <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filteredLeads.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-sm text-zinc-500">
                  {leads.length === 0
                    ? 'No leads submitted yet.'
                    : 'No leads match your current filter.'}
                </td>
              </tr>
            ) : (
              filteredLeads.map((lead) => {
                const mailUrl = buildMailtoUrl(
                  lead.email,
                  `Your Invode Workspace Invite Code (${lead.company})`,
                  `Hi ${lead.name},\n\nThanks for requesting access to Invode! Your Workspace Invite Code is: ${inviteCode}\n\nSign up here: ${
                    typeof window !== 'undefined' ? window.location.origin : ''
                  }/login`
                );
                const spendLabel = lead.monthly_spend
                  ? SPEND_LABELS[lead.monthly_spend] || lead.monthly_spend
                  : 'Not specified';
                const isHighSpend = lead.monthly_spend === '5L-20L' || lead.monthly_spend === '20L+';

                return (
                  <tr key={lead.id} className="hover:bg-zinc-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-zinc-900">{lead.name}</div>
                      <div className="text-xs text-zinc-500">{lead.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-zinc-800">
                      {lead.company}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={isHighSpend ? 'success' : 'secondary'}>{spendLabel}</Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-zinc-500">
                      {new Date(lead.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right space-x-1.5">
                      <Button size="xs" variant="outline" onClick={() => handleCopyInvite(lead)} className="gap-1 bg-white">
                        <Copy className="w-3 h-3" /> Copy Invite
                      </Button>
                      {mailUrl && (
                        <a
                          href={mailUrl}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800"
                        >
                          <Mail className="w-3 h-3" /> Email
                        </a>
                      )}
                      <button
                        onClick={() => setDeleteTarget(lead)}
                        className="p-1 text-zinc-400 hover:text-red-600"
                        title="Delete Lead"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
