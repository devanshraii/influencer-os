'use client';

import { useState, useEffect, useMemo, Suspense, useCallback } from 'react';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useRouter, useSearchParams } from 'next/navigation';
import { formatINR, downloadCSV } from '@/lib/format';
import { Plus, Download, Search, FileText, CheckCircle2, Trash2, AlertTriangle, X } from 'lucide-react';

type PaymentItem = {
  id: string;
  amount: number;
  status: string;
  due_date?: string;
  notes?: string;
  transaction_ref?: string;
  tds_rate?: number;
  gst_applicable?: boolean;
  campaigns?: { name?: string };
  creators?: { name?: string };
};

type PaymentCampaign = { id: string; name: string };
type PaymentCreator = { id: string; name: string; niche_category?: string; pricing?: number; gst_status?: boolean };

function PaymentsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [campaigns, setCampaigns] = useState<PaymentCampaign[]>([]);
  const [creators, setCreators] = useState<PaymentCreator[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(() => searchParams.get('new') === '1');

  // Filters
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Overdue' | 'Paid'>('All');
  const [campaignFilter, setCampaignFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Form
  const [formData, setFormData] = useState({
    campaign_id: '',
    creator_id: '',
    amount: '',
    due_date: '',
    tds_rate: '10',
    gst_applicable: false,
    payment_method: 'Bank Transfer / NEFT',
    notes: '',
  });

  // Searchable Dropdown States
  const [campaignSearch, setCampaignSearch] = useState('');
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [creatorSearch, setCreatorSearch] = useState('');
  const [showCreatorDropdown, setShowCreatorDropdown] = useState(false);

  // Settle Payment Modal & Delete Confirm
  const [settleTarget, setSettleTarget] = useState<PaymentItem | null>(null);
  const [settleMethod, setSettleMethod] = useState('UPI / IMPS');
  const [settleRef, setSettleRef] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PaymentItem | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const [payRes, campRes, createRes] = await Promise.all([
        fetch(`/api/payments?userId=${userId}`),
        fetch(`/api/campaigns?userId=${userId}`),
        fetch(`/api/creators?userId=${userId}`),
      ]);

      if (payRes.ok) setPayments((await payRes.json()).payments || []);
      if (campRes.ok) setCampaigns((await campRes.json()).campaigns || []);
      if (createRes.ok) setCreators((await createRes.json()).creators || []);
    } catch {
      toast({ title: 'Failed to load financial ledger', variant: 'error' });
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

        const [payRes, campRes, createRes] = await Promise.all([
          fetch(`/api/payments?userId=${userId}`),
          fetch(`/api/campaigns?userId=${userId}`),
          fetch(`/api/creators?userId=${userId}`),
        ]);

        if (!active) return;
        if (payRes.ok) setPayments((await payRes.json()).payments || []);
        if (campRes.ok) setCampaigns((await campRes.json()).campaigns || []);
        if (createRes.ok) setCreators((await createRes.json()).creators || []);
      } catch {
        if (active) toast({ title: 'Failed to load financial ledger', variant: 'error' });
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [toast]);

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.campaign_id || !formData.creator_id) {
      toast({ title: 'Select a valid Campaign and Creator from the list', variant: 'error' });
      return;
    }

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, user_id: userId }),
      });

      if (!res.ok) throw new Error('Failed to log payment');

      toast({ title: 'Payment logged to ledger', variant: 'success' });
      setFormData({
        campaign_id: '',
        creator_id: '',
        amount: '',
        due_date: '',
        tds_rate: '10',
        gst_applicable: false,
        payment_method: 'Bank Transfer / NEFT',
        notes: '',
      });
      setCampaignSearch('');
      setCreatorSearch('');
      setIsAdding(false);
      fetchData();
    } catch {
      toast({ title: 'Error logging payment', variant: 'error' });
    }
  };

  const handleSettlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const res = await fetch('/api/payments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: settleTarget.id,
          status: 'Paid',
          payment_method: settleMethod,
          transaction_ref: settleRef,
          user_id: userId,
        }),
      });
      if (!res.ok) throw new Error('Update failed');
      toast({ title: 'Payment marked as Paid', variant: 'success' });
      setSettleTarget(null);
      setSettleRef('');
      fetchData();
    } catch {
      toast({ title: 'Error updating payment status', variant: 'error' });
    }
  };

  const handleDeletePayment = async () => {
    if (!deleteTarget) return;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      const res = await fetch(`/api/payments?id=${deleteTarget.id}&userId=${userId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      toast({ title: 'Payment deleted', variant: 'info' });
      setDeleteTarget(null);
      fetchData();
    } catch {
      toast({ title: 'Failed to delete payment', variant: 'error' });
    }
  };

  const handleExportCSV = () => {
    const headers = ['Creator', 'Campaign', 'Base Amount (INR)', 'TDS (%)', 'GST (18%)', 'Status', 'Due Date', 'Ref / UTR', 'Notes'];
    const rows = filteredPayments.map((p) => [
      p.creators?.name || '',
      p.campaigns?.name || '',
      p.amount || 0,
      p.tds_rate || 0,
      p.gst_applicable ? 'Yes' : 'No',
      p.status,
      p.due_date || '',
      p.transaction_ref || '',
      p.notes || '',
    ]);
    downloadCSV('invode_financial_ledger.csv', headers, rows);
    toast({ title: 'Exported financial ledger CSV', variant: 'success' });
  };

  const filteredCampaigns = campaigns.filter((c) => c.name.toLowerCase().includes(campaignSearch.toLowerCase()));
  const filteredCreators = creators.filter((c) => {
    const q = creatorSearch.toLowerCase();
    return c.name?.toLowerCase().includes(q) || c.niche_category?.toLowerCase().includes(q);
  });

  const isOverdue = (p: PaymentItem) => p.status === 'Pending' && Boolean(p.due_date && new Date(p.due_date) < new Date());

  const filteredPayments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return payments.filter((p) => {
      const matchesStatus =
        statusFilter === 'All'
          ? true
          : statusFilter === 'Overdue'
          ? isOverdue(p)
          : p.status === statusFilter;
      const matchesCampaign = campaignFilter === 'All' || p.campaigns?.name === campaignFilter;
      const matchesSearch =
        !q ||
        (p.creators?.name || '').toLowerCase().includes(q) ||
        (p.campaigns?.name || '').toLowerCase().includes(q) ||
        (p.notes || '').toLowerCase().includes(q) ||
        (p.transaction_ref || '').toLowerCase().includes(q);
      return matchesStatus && matchesCampaign && matchesSearch;
    });
  }, [payments, statusFilter, campaignFilter, searchTerm]);

  const totalPending = payments
    .filter((p) => p.status === 'Pending')
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const totalPaid = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const overdueCount = payments.filter(isOverdue).length;

  // Tax preview for form
  const baseAmt = Number(formData.amount || 0);
  const gstAmt = formData.gst_applicable ? baseAmt * 0.18 : 0;
  const tdsAmt = baseAmt * (Number(formData.tds_rate || 0) / 100);
  const netPayable = Math.max(0, baseAmt + gstAmt - tdsAmt);

  if (isLoading) return <div className="p-8 text-zinc-500">Loading financial ledger...</div>;

  return (
    <div className="space-y-6 pb-12">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete payment entry?"
        description={`This removes the ${formatINR(deleteTarget?.amount)} payment entry for ${deleteTarget?.creators?.name || 'creator'}.`}
        confirmLabel="Delete Payment"
        destructive
        onConfirm={handleDeletePayment}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Payments & Tax Ledger</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Track payouts, TDS/GST deductions, UTR references, and generate printable tax invoices.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV} className="bg-white gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setIsAdding(!isAdding);
              setCampaignSearch('');
              setCreatorSearch('');
            }}
            className="bg-zinc-900 text-white hover:bg-zinc-800 gap-1.5"
          >
            <Plus className="w-4 h-4" /> {isAdding ? 'Close Form' : 'Log Payment'}
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Total Outstanding</div>
          <div className="text-3xl font-black text-amber-600 mt-1">{formatINR(totalPending)}</div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Total Disbursed</div>
          <div className="text-3xl font-black text-emerald-600 mt-1">{formatINR(totalPaid)}</div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Overdue Payouts</div>
          <div className={`text-3xl font-black mt-1 ${overdueCount > 0 ? 'text-red-600' : 'text-zinc-900'}`}>
            {overdueCount}
          </div>
        </div>
      </div>

      {/* Log Payment Form */}
      {isAdding && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 shadow-sm">
          <h2 className="text-lg font-bold mb-4 text-zinc-900">Log New Creator Payout</h2>
          <form onSubmit={handleAddPayment} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 relative">
              <Label>Campaign *</Label>
              <Input
                required={!formData.campaign_id}
                placeholder="Search campaign..."
                value={campaignSearch}
                onChange={(e) => {
                  setCampaignSearch(e.target.value);
                  setShowCampaignDropdown(true);
                  if (formData.campaign_id) setFormData({ ...formData, campaign_id: '' });
                }}
                onFocus={() => setShowCampaignDropdown(true)}
                onBlur={() => setTimeout(() => setShowCampaignDropdown(false), 200)}
              />
              {showCampaignDropdown && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                  {filteredCampaigns.length === 0 ? (
                    <div className="p-3 text-sm text-zinc-500">No campaigns found.</div>
                  ) : (
                    filteredCampaigns.map((c) => (
                      <div
                        key={c.id}
                        onMouseDown={() => {
                          setFormData({ ...formData, campaign_id: c.id });
                          setCampaignSearch(c.name);
                          setShowCampaignDropdown(false);
                        }}
                        className="p-3 text-sm hover:bg-zinc-50 cursor-pointer border-b border-zinc-100 last:border-0"
                      >
                        {c.name}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5 relative">
              <Label>Creator *</Label>
              <Input
                required={!formData.creator_id}
                placeholder="Search creator..."
                value={creatorSearch}
                onChange={(e) => {
                  setCreatorSearch(e.target.value);
                  setShowCreatorDropdown(true);
                  if (formData.creator_id) setFormData({ ...formData, creator_id: '' });
                }}
                onFocus={() => setShowCreatorDropdown(true)}
                onBlur={() => setTimeout(() => setShowCreatorDropdown(false), 200)}
              />
              {showCreatorDropdown && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                  {filteredCreators.length === 0 ? (
                    <div className="p-3 text-sm text-zinc-500">No creators found.</div>
                  ) : (
                    filteredCreators.map((c) => (
                      <div
                        key={c.id}
                        onMouseDown={() => {
                          setFormData({
                            ...formData,
                            creator_id: c.id,
                            amount: formData.amount || (c.pricing ? String(c.pricing) : ''),
                            gst_applicable: Boolean(c.gst_status),
                          });
                          setCreatorSearch(c.name);
                          setShowCreatorDropdown(false);
                        }}
                        className="p-3 text-sm hover:bg-zinc-50 cursor-pointer border-b border-zinc-100 last:border-0 flex justify-between"
                      >
                        <span className="font-medium text-zinc-900">{c.name}</span>
                        <span className="text-xs text-zinc-500">{c.niche_category || 'General'}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Base Fee (₹) *</Label>
                <Input
                  required
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  placeholder="25000"
                />
              </div>
              <div className="space-y-1.5">
                <Label>TDS Rate</Label>
                <select
                  className="w-full h-8 border border-input rounded-lg px-2.5 text-sm bg-white"
                  value={formData.tds_rate}
                  onChange={(e) => setFormData({ ...formData, tds_rate: e.target.value })}
                >
                  <option value="0">0% (No TDS)</option>
                  <option value="2">2% (Sec 194C)</option>
                  <option value="10">10% (Sec 194J)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Due Date</Label>
              <Input type="date" value={formData.due_date} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} />
            </div>

            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 p-3 rounded-xl bg-zinc-50 border border-zinc-200">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.gst_applicable}
                  onChange={(e) => setFormData({ ...formData, gst_applicable: e.target.checked })}
                  className="rounded border-zinc-300 w-4 h-4"
                />
                <span>Add 18% GST (Registered Creator)</span>
              </label>
              <div className="text-xs text-zinc-600 flex items-center gap-4">
                <span>+GST: {formatINR(gstAmt)}</span>
                <span>-TDS: {formatINR(tdsAmt)}</span>
                <span className="text-sm font-bold text-zinc-900">Net Payable: {formatINR(netPayable)}</span>
              </div>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <Label>Milestone / Notes</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="e.g. 100% payout upon Reel go-live"
              />
            </div>

            <div className="md:col-span-2 flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-zinc-900 text-white">
                Save to Ledger
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'Pending', 'Overdue', 'Paid'] as const).map((st) => (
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
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search creator, UTR, notes..."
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
            {campaigns.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs overflow-hidden overflow-x-auto">
        <table className="min-w-full divide-y divide-zinc-200">
          <thead className="bg-zinc-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Creator & Campaign</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Base / Tax</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Due Date</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase">Status</th>
              <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-zinc-100">
            {filteredPayments.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-sm text-zinc-500">
                  No payments match your filters.
                </td>
              </tr>
            ) : (
              filteredPayments.map((payment) => {
                const overdue = isOverdue(payment);
                return (
                  <tr key={payment.id} className="hover:bg-zinc-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-zinc-900">{payment.creators?.name || 'Unknown'}</div>
                      <div className="text-xs text-zinc-500">{payment.campaigns?.name || 'Unknown'}</div>
                      {payment.transaction_ref && (
                        <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                          Ref: {payment.transaction_ref}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-zinc-900">{formatINR(payment.amount)}</div>
                      <div className="text-[11px] text-zinc-500">
                        {payment.gst_applicable ? '+18% GST ' : ''}
                        {Number(payment.tds_rate || 0) > 0 ? `-${payment.tds_rate}% TDS` : ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-zinc-600">
                      <div className={`flex items-center gap-1 ${overdue ? 'text-red-600 font-bold' : ''}`}>
                        {overdue && <AlertTriangle className="w-3.5 h-3.5" />}
                        {payment.due_date ? new Date(payment.due_date).toLocaleDateString() : '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={payment.status === 'Paid' ? 'success' : overdue ? 'danger' : 'warning'}>
                        {overdue ? 'Overdue' : payment.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm space-x-1.5">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => router.push(`/dashboard/payments/${payment.id}/invoice`)}
                        className="gap-1 bg-white"
                      >
                        <FileText className="w-3 h-3" /> Invoice
                      </Button>

                      {payment.status === 'Pending' && (
                        <Button
                          size="xs"
                          onClick={() => setSettleTarget(payment)}
                          className="bg-zinc-900 text-white hover:bg-zinc-800 gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Mark Paid
                        </Button>
                      )}

                      <button
                        onClick={() => setDeleteTarget(payment)}
                        className="p-1 text-zinc-400 hover:text-red-600"
                        title="Delete payment"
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

      {/* SETTLE PAYMENT MODAL */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-zinc-900">Record Payout Settlement</h3>
              <button onClick={() => setSettleTarget(null)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-500 mb-4">
              Settling <strong>{formatINR(settleTarget.amount)}</strong> to{' '}
              <strong>{settleTarget.creators?.name}</strong>.
            </p>
            <form onSubmit={handleSettlePayment} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <select
                  className="w-full h-9 border border-input rounded-lg px-3 text-sm bg-white"
                  value={settleMethod}
                  onChange={(e) => setSettleMethod(e.target.value)}
                >
                  <option>UPI / IMPS</option>
                  <option>NEFT / RTGS</option>
                  <option>RazorpayX / Payout Link</option>
                  <option>International Wire</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>UTR / Transaction Reference (Optional)</Label>
                <Input
                  placeholder="e.g. UTR41298501928"
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setSettleTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                  Confirm Paid
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-zinc-500 text-sm">Loading payments...</div>}>
      <PaymentsContent />
    </Suspense>
  );
}
