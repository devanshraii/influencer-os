'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { InvodeLogo } from '@/components/ui/invode-logo';
import { formatINR } from '@/lib/format';
import { Printer, ArrowLeft } from 'lucide-react';

type InvoiceDocument = {
  id: string;
  amount: number;
  status: string;
  due_date?: string;
  created_at?: string;
  notes?: string;
  gst_applicable?: boolean;
  tds_rate?: number;
  payment_method?: string;
  transaction_ref?: string;
  campaigns?: { name?: string; client_brand?: string };
  creators?: { name?: string; email?: string; phone_number?: string; gst_status?: boolean };
};

export default function DocumentGeneratorPage() {
  const params = useParams();
  const router = useRouter();
  const paymentId = params.id as string;

  const [docData, setDocData] = useState<InvoiceDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDocumentData = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId) return;

        const res = await fetch(`/api/invoices?id=${paymentId}&userId=${userId}`);
        if (!res.ok) throw new Error('Failed to fetch document data');

        const data = await res.json();
        setDocData(data.documentData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load invoice');
      } finally {
        setIsLoading(false);
      }
    };
    if (paymentId) fetchDocumentData();
  }, [paymentId]);

  if (isLoading) return <div className="p-8 text-zinc-500">Generating Tax Invoice...</div>;
  if (error || !docData) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center space-y-4">
        <p className="text-red-600 text-sm font-medium">{error || 'Invoice not found.'}</p>
        <Button variant="outline" onClick={() => router.push('/dashboard/payments')}>
          ← Back to Ledger
        </Button>
      </div>
    );
  }

  const invoiceNumber = `INV-${docData.id.split('-')[0].toUpperCase()}`;
  const issueDate = docData.created_at ? new Date(docData.created_at).toLocaleDateString('en-IN') : 'Upon Issue';
  const dueDate = docData.due_date ? new Date(docData.due_date).toLocaleDateString('en-IN') : 'Upon Receipt';

  const baseAmount = Number(docData.amount || 0);
  const gstApplicable = Boolean(docData.gst_applicable ?? docData.creators?.gst_status);
  const tdsRate = Number(docData.tds_rate || 0);
  const gstAmount = gstApplicable ? Math.round(baseAmount * 0.18) : 0;
  const tdsAmount = Math.round(baseAmount * (tdsRate / 100));
  const netTotal = Math.max(0, baseAmount + gstAmount - tdsAmount);

  return (
    <div className="min-h-screen bg-zinc-100 py-8 px-4 print:bg-white print:py-0 print:px-0">
      <div className="max-w-4xl mx-auto mb-6 flex items-center justify-between print:hidden">
        <Button variant="ghost" onClick={() => router.back()} className="gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Ledger
        </Button>
        <Button onClick={() => window.print()} className="bg-zinc-900 text-white gap-2">
          <Printer className="w-4 h-4" /> Print / Save as PDF
        </Button>
      </div>

      <div className="max-w-4xl mx-auto bg-white border border-zinc-200 rounded-2xl print:rounded-none shadow-xl print:shadow-none print:border-none p-10 sm:p-16 text-zinc-900 font-sans">
        <div className="flex justify-between items-start mb-12 border-b border-zinc-200 pb-8">
          <div>
            <InvodeLogo theme="light" size="md" />
            <p className="text-xs text-zinc-500 mt-1.5">Influencer Work Order &amp; Payout Invoice</p>
          </div>
          <div className="text-right space-y-1">
            <div className="text-xl font-bold text-zinc-900">{invoiceNumber}</div>
            <div className="text-xs text-zinc-500">Issued: {issueDate}</div>
            <div className="text-xs text-zinc-500">
              Status:{' '}
              <span className={docData.status === 'Paid' ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                {docData.status.toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-10 mb-12">
          <div>
            <h3 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">Prepared For (Brand)</h3>
            <p className="font-bold text-lg text-zinc-900">
              {docData.campaigns?.client_brand || docData.campaigns?.name}
            </p>
            <p className="text-sm font-medium text-zinc-700">{docData.campaigns?.name}</p>
            <p className="text-xs text-zinc-500 mt-1">Invode Managed Workspace</p>
          </div>
          <div>
            <h3 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">Contractor (Creator)</h3>
            <p className="font-bold text-lg text-zinc-900">{docData.creators?.name}</p>
            <p className="text-xs text-zinc-600 mt-1">{docData.creators?.email || 'Email not provided'}</p>
            <p className="text-xs text-zinc-600">{docData.creators?.phone_number || 'Phone not provided'}</p>
            <p className="text-xs text-zinc-600">
              GST Status: {docData.creators?.gst_status ? 'Registered (18%)' : 'Unregistered'}
            </p>
          </div>
        </div>

        <h3 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-3">Statement of Work & Fees</h3>
        <div className="border border-zinc-200 rounded-xl overflow-hidden mb-8">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                <th className="py-3 px-4 font-semibold text-zinc-700">Description</th>
                <th className="py-3 px-4 font-semibold text-zinc-700 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              <tr>
                <td className="py-4 px-4 text-zinc-800">
                  <div className="font-semibold">Campaign Deliverables Execution</div>
                  <div className="text-xs text-zinc-500 mt-1">
                    {docData.notes || 'As per agreed campaign terms and deliverables.'}
                  </div>
                </td>
                <td className="py-4 px-4 text-zinc-900 font-semibold text-right">{formatINR(baseAmount)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mb-12">
          <div className="w-full sm:w-1/2 space-y-2 text-sm">
            <div className="flex justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-500">Agreed Base Fee</span>
              <span className="font-medium text-zinc-900">{formatINR(baseAmount)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-500">GST (18%)</span>
              <span className="font-medium text-zinc-900">{gstApplicable ? `+${formatINR(gstAmount)}` : 'N/A'}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-500">TDS Deduction ({tdsRate}%)</span>
              <span className="font-medium text-red-600">{tdsRate > 0 ? `-${formatINR(tdsAmount)}` : '₹0'}</span>
            </div>
            <div className="flex justify-between py-3 text-lg font-black">
              <span>Net Payable</span>
              <span>{formatINR(netTotal)}</span>
            </div>
            <div className="text-right text-xs text-zinc-500 space-y-0.5">
              <div>Payment Due By: {dueDate}</div>
              {docData.payment_method && <div>Method: {docData.payment_method}</div>}
              {docData.transaction_ref && <div>Ref / UTR: {docData.transaction_ref}</div>}
            </div>
          </div>
        </div>

        <div className="mb-10 border border-zinc-200 bg-zinc-50 rounded-xl p-5 text-[11px] leading-relaxed text-zinc-500 print:bg-transparent">
          <h4 className="font-bold text-zinc-700 uppercase tracking-wider mb-1.5 text-[10px]">
            Standard Terms & Platform Disclaimer
          </h4>
          <ol className="list-decimal pl-4 space-y-1">
            <li>This document constitutes an independent agreement between the listed Brand and Creator.</li>
            <li>Invode acts exclusively as a SaaS workflow and ledger utility and is not a party to settlement.</li>
            <li>All payments and statutory tax filings are settled directly between Brand and Creator.</li>
          </ol>
        </div>

        <div className="grid grid-cols-2 gap-12 pt-10 border-t border-zinc-200">
          <div>
            <div className="h-14 border-b border-zinc-300 mb-2" />
            <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Brand Authorization</p>
          </div>
          <div>
            <div className="h-14 border-b border-zinc-300 mb-2" />
            <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Creator Acceptance</p>
          </div>
        </div>
      </div>
    </div>
  );
}
