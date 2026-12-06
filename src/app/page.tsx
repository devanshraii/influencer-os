'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { InvodeLogo } from '@/components/ui/invode-logo';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  Zap,
  Users,
  Kanban,
  Link2,
  CreditCard,
  FileSignature,
  BarChart3,
  ShieldCheck,
  Sparkles,
  Clock,
  ChevronDown,
  MessageCircle,
  Play,
} from 'lucide-react';

type PreviewTab = 'kanban' | 'portal' | 'automation' | 'screenshot';

const FAQS = [
  {
    q: 'Do creators need to create an account or download an app?',
    a: 'No. Every creator gets a unique, zero-login Invode Portal link where they can read the campaign brief, check their promo code, and paste their Google Drive, YouTube, or Frame.io draft links directly.',
  },
  {
    q: 'Does Invode store large video files or charge for media storage?',
    a: 'Never. Invode is strictly link-based for creator assets — creators submit Google Drive, YouTube, Frame.io, or Dropbox links so your team previews everything inline with zero storage bloat.',
  },
  {
    q: 'Does the Financial Ledger handle Indian GST and TDS?',
    a: 'Yes. You can mark creators as GST-registered (18% GST), select 0%, 2% (194C), or 10% (194J) TDS deductions, record UTR transaction references, and export printable tax invoices in one click.',
  },
  {
    q: 'How fast can we migrate from Excel / Google Sheets?',
    a: 'Under 5 minutes. Our Talent Network CRM supports 1-click bulk CSV import so your entire creator roster, handles, rates, and niches are searchable right away.',
  },
];

export default function LandingPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<PreviewTab>('kanban');
  const [creatorsPerMonth, setCreatorsPerMonth] = useState<number>(25);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [leadForm, setLeadForm] = useState({
    name: '',
    company: '',
    email: '',
    monthly_spend: '',
  });

  const hoursSavedMonthly = Math.round(creatorsPerMonth * 1.4);
  const opsCostSavedINR = hoursSavedMonthly * 850;

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormStatus('submitting');
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leadForm),
      });
      if (!res.ok) throw new Error('Submission failed');
      setFormStatus('success');
      setLeadForm({ name: '', company: '', email: '', monthly_spend: '' });
      toast({ title: 'Access request received!', variant: 'success' });
    } catch {
      setFormStatus('idle');
      toast({ title: 'Could not submit request. Please try again.', variant: 'error' });
    }
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900 font-sans selection:bg-zinc-900 selection:text-white">
      {/* Top Conversion Strip */}
      <div className="bg-zinc-950 text-zinc-200 text-xs py-2 px-4 text-center border-b border-zinc-800">
        <span className="inline-flex items-center gap-2 font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>
            <strong className="text-white">Invode Creator OS:</strong> Automated 9-stage pipelines, link-only creator portals &amp; GST/TDS payout ledgers.
          </span>
          <a href="#contact" className="underline underline-offset-4 text-white font-semibold hover:text-emerald-300 hidden sm:inline">
            Request Invite →
          </a>
        </span>
      </div>

      {/* Sticky Glass Navbar */}
      <nav className="sticky top-0 z-50 bg-white/85 backdrop-blur-lg border-b border-zinc-200/70">
        <div className="flex items-center justify-between px-6 py-3.5 max-w-7xl mx-auto">
          <Link href="/" className="flex items-center">
            <InvodeLogo theme="light" size="md" />
          </Link>

          <div className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
            <a href="#workflow" className="hover:text-zinc-950 transition-colors">
              Product
            </a>
            <a href="#comparison" className="hover:text-zinc-950 transition-colors">
              Why Invode
            </a>
            <a href="#features" className="hover:text-zinc-950 transition-colors">
              Capabilities
            </a>
            <a href="#roi-calc" className="hover:text-zinc-950 transition-colors">
              ROI Calculator
            </a>
            <a href="#faq" className="hover:text-zinc-950 transition-colors">
              FAQ
            </a>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="text-sm font-semibold text-zinc-700 hover:text-zinc-950 px-3 py-1.5 rounded-lg transition-colors hidden sm:inline-block"
            >
              Sign In
            </Link>
            <a href="#contact">
              <Button variant="outline" className="rounded-full border-zinc-300 bg-white hidden sm:inline-flex h-9 px-4 text-xs font-bold">
                Book a Demo
              </Button>
            </a>
            <Link href="/login">
              <Button className="bg-zinc-950 hover:bg-zinc-800 text-white rounded-full h-9 px-5 text-xs font-bold shadow-md shadow-zinc-300/60 gap-1.5">
                Open Workspace <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-24 bg-gradient-to-b from-zinc-50 via-white to-white">
        <div
          className="absolute inset-0 -z-10 opacity-[0.35]"
          style={{
            backgroundImage: 'radial-gradient(#d4d4d8 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[420px] bg-gradient-to-r from-blue-100/60 via-emerald-100/50 to-amber-100/60 blur-3xl rounded-full -z-10" />

        <div className="max-w-7xl mx-auto px-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-bold text-zinc-700 shadow-xs mb-7">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Built for High-Velocity D2C Brands &amp; Creator Agencies
          </div>

          <h1 className="mx-auto max-w-5xl text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-zinc-950 leading-[1.05]">
            Turn creator chaos into a{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-zinc-950 via-blue-700 to-emerald-600">
              scalable revenue engine.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-xl text-zinc-600 leading-relaxed font-medium">
            Replace messy spreadsheets and lost WhatsApp threads. Invode automates your influencer CRM, 9-stage pipeline, link-only creator portals, SOW contracts, and GST/TDS payouts in one command center.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <a href="#contact" className="w-full sm:w-auto">
              <Button
                size="lg"
                className="w-full sm:w-auto bg-zinc-950 hover:bg-zinc-800 text-white rounded-full px-8 h-13 text-sm sm:text-base font-bold shadow-xl shadow-zinc-300/70 gap-2"
              >
                Request Workspace Access <ArrowRight className="w-4 h-4" />
              </Button>
            </a>
            <Link href="/login" className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto rounded-full px-8 h-13 text-sm sm:text-base font-bold bg-white border-zinc-300 hover:bg-zinc-50 gap-2"
              >
                <Play className="w-4 h-4 fill-zinc-900" /> Launch Brand Dashboard
              </Button>
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-zinc-500">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Bulk CSV CRM import in 60s
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Zero creator login required
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Auto Net-15 payouts &amp; PDF invoices
            </span>
          </div>
        </div>

        {/* INTERACTIVE PRODUCT PREVIEW */}
        <div id="workflow" className="max-w-6xl mx-auto px-6 mt-14">
          <div className="rounded-3xl border border-zinc-200 bg-white shadow-2xl shadow-zinc-300/50 overflow-hidden">
            {/* Browser Bar + Interactive Tabs */}
            <div className="bg-zinc-950 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-400/90" />
                <div className="w-3 h-3 rounded-full bg-amber-400/90" />
                <div className="w-3 h-3 rounded-full bg-emerald-400/90" />
                <span className="ml-3 text-xs font-semibold text-zinc-400 hidden sm:inline">
                  app.invode.os/dashboard
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'kanban', label: '9-Stage Pipeline' },
                    { id: 'portal', label: 'Creator Portal' },
                    { id: 'automation', label: 'Auto-Triggers' },
                    { id: 'screenshot', label: 'Full UI Preview' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                      activeTab === tab.id
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            {activeTab === 'kanban' && (
              <div className="p-6 sm:p-8 bg-zinc-50">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Diwali Mega Launch • 24 Creators
                    </div>
                    <h3 className="text-lg font-black text-zinc-900">Full-View Campaign Pipeline</h3>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
                      Projected Reach: 1.8M Views
                    </span>
                    <span className="bg-zinc-900 text-white px-3 py-1 rounded-full">
                      Est. CPM: ₹142
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    {
                      stage: 'Shortlisted',
                      count: 6,
                      accent: 'border-l-zinc-900',
                      creator: 'Aarav Tech',
                      niche: 'Tech • 210K',
                      fee: '₹28,000',
                      tag: 'Portal Ready',
                    },
                    {
                      stage: 'Content Drafted',
                      count: 4,
                      accent: 'border-l-amber-400',
                      creator: 'Meera Kapoor',
                      niche: 'Skincare • 145K',
                      fee: '₹22,000',
                      tag: 'Drive Link Submitted',
                    },
                    {
                      stage: 'Content Approved',
                      count: 5,
                      accent: 'border-l-blue-500',
                      creator: 'Kabir Fitness',
                      niche: 'Fitness • 380K',
                      fee: '₹45,000',
                      tag: 'Auto-Synced',
                    },
                    {
                      stage: 'Posted & Paid',
                      count: 9,
                      accent: 'border-l-emerald-500',
                      creator: 'Sana Lifestyle',
                      niche: 'Fashion • 510K',
                      fee: '₹55,000',
                      tag: '198K Views • Paid',
                    },
                  ].map((col) => (
                    <div key={col.stage} className="bg-zinc-100/80 border border-zinc-200 rounded-2xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                          {col.stage}
                        </span>
                        <span className="bg-zinc-900 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {col.count}
                        </span>
                      </div>
                      <div className={`bg-white p-3.5 rounded-xl border border-zinc-200 border-l-4 ${col.accent} shadow-xs`}>
                        <div className="font-bold text-sm text-zinc-900">{col.creator}</div>
                        <div className="flex items-center justify-between text-xs text-zinc-500 mt-1">
                          <span>{col.niche}</span>
                          <span className="font-bold text-zinc-900">{col.fee}</span>
                        </div>
                        <div className="mt-2.5 pt-2 border-t border-zinc-100 flex items-center justify-between">
                          <span className="text-[10px] font-semibold bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded">
                            {col.tag}
                          </span>
                          <span className="text-[10px] font-bold text-blue-600">Inspect →</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'portal' && (
              <div className="p-6 sm:p-10 bg-zinc-50 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-4">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" /> Zero-Login External Link Portal
                  </span>
                  <h3 className="text-2xl font-black text-zinc-900">
                    Creators drop Drive &amp; YouTube links in 10 seconds.
                  </h3>
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    Stop chasing drafts over WhatsApp. Copy a creator&apos;s unique portal URL—they see your campaign brief, promo code, and deliverables, then paste their Google Drive or Unlisted YouTube link directly into your Approval Queue.
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs font-semibold text-zinc-700">
                    <span className="bg-white border border-zinc-200 px-3 py-1.5 rounded-lg">Google Drive</span>
                    <span className="bg-white border border-zinc-200 px-3 py-1.5 rounded-lg">YouTube Unlisted</span>
                    <span className="bg-white border border-zinc-200 px-3 py-1.5 rounded-lg">Frame.io</span>
                    <span className="bg-white border border-zinc-200 px-3 py-1.5 rounded-lg">Dropbox</span>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-md space-y-3.5">
                  <div className="bg-zinc-950 text-white rounded-xl p-4">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      Invode Creator Portal
                    </div>
                    <div className="text-base font-bold mt-1">Summer Glow Launch — @riya.creates</div>
                    <div className="text-xs text-zinc-400 mt-1">Promo Code: RIYA15 • Deliverable: 1x IG Reel</div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-zinc-700">External Draft URL</div>
                    <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-emerald-700 font-medium">
                      ✓ https://drive.google.com/file/d/1x9A... (Google Drive verified)
                    </div>
                  </div>
                  <div className="h-9 rounded-lg bg-zinc-950 text-white text-xs font-bold flex items-center justify-center">
                    Submit Link for Brand Review
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'automation' && (
              <div className="p-6 sm:p-10 bg-zinc-50 grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    trigger: 'content.submitted',
                    title: 'Auto-Move to Content Drafted',
                    desc: 'The moment a creator submits a Drive/YouTube link in their portal, their Kanban card advances automatically.',
                  },
                  {
                    trigger: 'content.approved',
                    title: 'Sync Pipeline on Approval',
                    desc: 'Click Approve once — Invode updates the approval queue, advances the pipeline card, and readies the WhatsApp go-live message.',
                  },
                  {
                    trigger: 'pipeline.posted',
                    title: 'Auto-Create Net-15 Payout',
                    desc: 'Moving a creator to Posted automatically logs a Pending payout in the Financial Ledger using their Agreed Fee.',
                  },
                ].map((rule) => (
                  <div key={rule.trigger} className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <code className="text-[11px] font-semibold bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded">
                          {rule.trigger}
                        </code>
                        <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Active
                        </span>
                      </div>
                      <h4 className="font-bold text-zinc-900 text-base mb-1.5">{rule.title}</h4>
                      <p className="text-xs text-zinc-600 leading-relaxed">{rule.desc}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-zinc-100 text-[11px] font-bold text-zinc-400">
                      Zero manual follow-up
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'screenshot' && (
              <div className="bg-zinc-50">
                <Image
                  src="/Gemini_Generated_Image_s3f8d4s3f8d4s3f8.png"
                  alt="Invode Campaign Pipeline Workspace"
                  width={1920}
                  height={1080}
                  className="w-full h-auto object-cover"
                  priority
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* METRICS / VALUE PROOF BAR */}
      <section className="border-y border-zinc-200 bg-zinc-50/70 py-12">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
          <div>
            <div className="text-3xl sm:text-4xl font-black text-zinc-950">12+ hrs</div>
            <div className="text-xs sm:text-sm text-zinc-500 font-medium mt-1">Saved weekly per manager</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black text-zinc-950">3.2x</div>
            <div className="text-xs sm:text-sm text-zinc-500 font-medium mt-1">Faster draft-to-live turnaround</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black text-zinc-950">9 Stages</div>
            <div className="text-xs sm:text-sm text-zinc-500 font-medium mt-1">End-to-end automated workflow</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black text-zinc-950">₹0</div>
            <div className="text-xs sm:text-sm text-zinc-500 font-medium mt-1">Media storage bloat (link-only)</div>
          </div>
        </div>
      </section>

      {/* BEFORE VS AFTER COMPARISON */}
      <section id="comparison" className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">Why Teams Switch</span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 mt-2">
              Outgrow spreadsheets in one afternoon.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-8">
              <div className="text-xs font-bold uppercase tracking-wider text-red-600 mb-2">Without Invode</div>
              <h3 className="text-xl font-bold text-zinc-900 mb-5">Spreadsheets + WhatsApp Chaos</h3>
              <ul className="space-y-3.5 text-sm text-zinc-600">
                {[
                  'Creators lost across 6 Google Sheets & DM threads',
                  'Draft video links buried in WhatsApp chats before launch',
                  'Manual invoice follow-ups, missed TDS/GST calculations',
                  'Hours wasted formatting client performance PDFs every Friday',
                  'No single source of truth for agreed fees vs. actual CPM',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-zinc-900 bg-zinc-950 text-white p-8 shadow-xl">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-2">With Invode OS</div>
              <h3 className="text-xl font-bold mb-5">Automated Creator Operations</h3>
              <ul className="space-y-3.5 text-sm text-zinc-300">
                {[
                  'Searchable Talent CRM with multi-platform handles & rate cards',
                  'Self-serve Creator Portals for Google Drive & YouTube draft links',
                  '1-click approvals that auto-sync pipeline stages & WhatsApp replies',
                  'Auto-generated Net-15 payouts with TDS/GST & printable PDF invoices',
                  'Live ROI Predictor + Client-Safe Campaign Reports in one click',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* BENTO CAPABILITIES GRID */}
      <section id="features" className="py-24 bg-zinc-50 border-t border-zinc-200/70">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">The Complete Arsenal</span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 mt-2">
              Every tool your partnerships team needs.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: <Users className="w-5 h-5 text-zinc-900" />,
                title: 'Searchable Talent CRM',
                desc: 'Filter creators by niche, city, tier, and budget. Import hundreds of contacts via CSV in seconds.',
              },
              {
                icon: <Kanban className="w-5 h-5 text-blue-600" />,
                title: 'Full-View & Kanban Pipeline',
                desc: 'Switch seamlessly between horizontal Kanban, 9-stage Full Grid View, and Bulk Action tables.',
              },
              {
                icon: <Link2 className="w-5 h-5 text-emerald-600" />,
                title: 'Link-Only Creator Portals',
                desc: 'Creators view briefs & promo codes and submit Drive/YouTube links with zero account friction.',
              },
              {
                icon: <MessageCircle className="w-5 h-5 text-[#25D366]" />,
                title: 'Stage Outreach Sequences',
                desc: 'Send personalized WhatsApp & Email pitches to entire pipeline stages using dynamic variables.',
              },
              {
                icon: <FileSignature className="w-5 h-5 text-violet-600" />,
                title: 'Smart SOW Contracts',
                desc: 'Generate printable creator agreements pre-filled from CRM data and sync signed status automatically.',
              },
              {
                icon: <CreditCard className="w-5 h-5 text-amber-600" />,
                title: 'TDS, 18% GST & Tax Invoices',
                desc: 'Auto-create Net-15 payouts when creators go live, track UTR numbers, and export A4 PDF invoices.',
              },
              {
                icon: <BarChart3 className="w-5 h-5 text-indigo-600" />,
                title: 'ROI Predictor & Analytics',
                desc: 'Forecast campaign CPM & reach before launch, then track live engagement rates and P&L margins.',
              },
              {
                icon: <Zap className="w-5 h-5 text-amber-500" />,
                title: 'Event-Driven Automations',
                desc: 'Toggle built-in workflow rules to eliminate repetitive status updates and audit logging.',
              },
              {
                icon: <Clock className="w-5 h-5 text-zinc-900" />,
                title: 'Client-Safe PDF Reports',
                desc: 'Generate executive campaign summaries with a 1-click toggle to hide internal creator margins.',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="bg-white rounded-2xl p-6 border border-zinc-200/80 shadow-xs hover:shadow-md transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center mb-4">
                  {feat.icon}
                </div>
                <h3 className="text-base font-bold text-zinc-950 mb-1.5">{feat.title}</h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* INTERACTIVE ROI CALCULATOR */}
      <section id="roi-calc" className="py-24 bg-white border-t border-zinc-200/70">
        <div className="max-w-5xl mx-auto px-6">
          <div className="rounded-3xl bg-zinc-950 text-white p-8 sm:p-12 shadow-2xl grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-400">
                <Zap className="w-3.5 h-3.5" /> Interactive Savings Estimator
              </span>
              <h2 className="text-3xl font-black tracking-tight leading-tight">
                See how much time Invode gives back to your team.
              </h2>
              <div className="space-y-3 pt-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Creators managed per month</span>
                  <span className="font-black text-white text-base">{creatorsPerMonth} creators</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={150}
                  step={5}
                  value={creatorsPerMonth}
                  onChange={(e) => setCreatorsPerMonth(Number(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-zinc-500">
                  <span>5 / mo</span>
                  <span>75 / mo</span>
                  <span>150 / mo</span>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
                  <div className="text-[11px] font-bold uppercase text-zinc-400">Hours Saved / Mo</div>
                  <div className="text-3xl font-black text-emerald-400 mt-1">{hoursSavedMonthly} hrs</div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
                  <div className="text-[11px] font-bold uppercase text-zinc-400">Ops Value / Mo</div>
                  <div className="text-3xl font-black text-white mt-1">
                    ₹{opsCostSavedINR.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
              <a href="#contact" className="block">
                <Button className="w-full h-11 bg-white text-zinc-950 hover:bg-zinc-200 font-bold rounded-xl gap-2">
                  Unlock Your Workspace <ArrowRight className="w-4 h-4" />
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section id="faq" className="py-20 bg-zinc-50 border-t border-zinc-200/70">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">FAQ</span>
            <h2 className="text-3xl font-black text-zinc-950 mt-2">Common Questions</h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-zinc-900"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-zinc-600 leading-relaxed border-t border-zinc-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HIGH-CONVERTING LEAD CAPTURE SECTION */}
      <section id="contact" className="bg-zinc-950 py-24 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '32px 32px' }}
        />

        <div className="max-w-6xl mx-auto px-6 relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="text-white space-y-6">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-400">
              Early Brand &amp; Agency Access
            </span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              Ready to scale creator partnerships without the chaos?
            </h2>
            <p className="text-zinc-400 text-base leading-relaxed">
              Request your workspace invite code or book a 15-minute live walkthrough. We&apos;ll even help import your existing creator spreadsheet.
            </p>

            <div className="space-y-4 pt-2">
              {[
                { step: '01', title: 'Request your workspace invite', desc: 'Get onboarded within 24 hours.' },
                { step: '02', title: 'Import your creator CSV', desc: 'Bring all rates, niches & handles in 60 seconds.' },
                { step: '03', title: 'Automate your next launch', desc: 'Send portal links, approve drafts & settle invoices.' },
              ].map((s) => (
                <div key={s.step} className="flex items-start gap-3.5">
                  <span className="text-xs font-black text-zinc-950 bg-emerald-400 px-2 py-1 rounded-md shrink-0">
                    {s.step}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">{s.title}</div>
                    <div className="text-xs text-zinc-400">{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 sm:p-10 shadow-2xl">
            {formStatus === 'success' ? (
              <div className="text-center py-10">
                <div className="w-14 h-14 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-5">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Request Received!</h3>
                <p className="text-zinc-400 text-sm">
                  Our team will send your workspace invite code and demo link shortly.
                </p>
                <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                  <Link href="/login">
                    <Button className="bg-white text-zinc-950 hover:bg-zinc-200 font-bold">
                      Go to Workspace Login
                    </Button>
                  </Link>
                  <Button
                    onClick={() => setFormStatus('idle')}
                    variant="outline"
                    className="border-zinc-700 text-zinc-200 hover:bg-zinc-800 bg-transparent"
                  >
                    Submit Another
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="mb-2">
                  <h3 className="text-xl font-bold text-white">Request Access / Book Demo</h3>
                  <p className="text-xs text-zinc-400 mt-1">Takes 30 seconds. No credit card required.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-zinc-300 text-xs">Your Name *</Label>
                    <Input
                      required
                      value={leadForm.name}
                      onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                      className="bg-zinc-950 border-zinc-800 text-white h-10"
                      placeholder="Jane Doe"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-zinc-300 text-xs">Brand / Agency Name *</Label>
                    <Input
                      required
                      value={leadForm.company}
                      onChange={(e) => setLeadForm({ ...leadForm, company: e.target.value })}
                      className="bg-zinc-950 border-zinc-800 text-white h-10"
                      placeholder="Acme Corp"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-zinc-300 text-xs">Work Email *</Label>
                  <Input
                    type="email"
                    required
                    value={leadForm.email}
                    onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                    className="bg-zinc-950 border-zinc-800 text-white h-10"
                    placeholder="jane@brand.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-zinc-300 text-xs">Estimated Monthly Influencer Spend</Label>
                  <select
                    value={leadForm.monthly_spend}
                    onChange={(e) => setLeadForm({ ...leadForm, monthly_spend: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm text-white outline-none focus:border-zinc-600"
                  >
                    <option value="">Select spend tier...</option>
                    <option value="under-1L">Under ₹1 Lakh</option>
                    <option value="1L-5L">₹1 Lakh – ₹5 Lakhs</option>
                    <option value="5L-20L">₹5 Lakhs – ₹20 Lakhs</option>
                    <option value="20L+">₹20 Lakhs+</option>
                  </select>
                </div>

                <Button
                  type="submit"
                  disabled={formStatus === 'submitting'}
                  className="w-full h-11 text-sm font-bold bg-white text-zinc-950 hover:bg-zinc-200 transition-colors rounded-xl mt-2"
                >
                  {formStatus === 'submitting' ? 'Sending Request...' : 'Get Invite Code & Book Demo →'}
                </Button>
                <p className="text-[11px] text-center text-zinc-500">
                  Already have an invite code?{' '}
                  <Link href="/login" className="text-zinc-300 underline hover:text-white">
                    Create your workspace here
                  </Link>
                  .
                </p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-200 bg-white py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center text-sm text-zinc-500 font-medium gap-4">
          <div className="flex items-center gap-3">
            <InvodeLogo theme="light" size="sm" />
            <span className="text-xs text-zinc-400">© {new Date().getFullYear()} All Rights Reserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold">
            <a href="#workflow" className="hover:text-zinc-950 transition-colors">
              Product
            </a>
            <a href="#features" className="hover:text-zinc-950 transition-colors">
              Capabilities
            </a>
            <a href="#roi-calc" className="hover:text-zinc-950 transition-colors">
              ROI Calculator
            </a>
            <Link href="/login" className="hover:text-zinc-950 transition-colors">
              Brand Login
            </Link>
            {/* <a href="mailto:hello@invode.com" className="hover:text-zinc-950 transition-colors">
              hello@invode.com
            </a> */}
          </div>
        </div>
      </footer>
    </div>
  );
}
