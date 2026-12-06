'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/library/supabase';
import { isAdminEmail } from '@/lib/admin';
import {
  Search,
  LayoutDashboard,
  Target,
  Users,
  Zap,
  CheckSquare,
  CreditCard,
  BarChart3,
  Inbox,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { formatINR } from '@/lib/format';

type PaletteItem = {
  id: string;
  group: 'Navigation' | 'Quick Actions' | 'Campaigns' | 'Talent Network';
  title: string;
  subtitle?: string;
  href: string;
  icon: React.ReactNode;
};

export function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const router = useRouter();

  const [userEmail, setUserEmail] = useState<string>('');
  const [campaigns, setCampaigns] = useState<
    { id: string; name: string; client_brand?: string; status?: string }[]
  >([]);
  const [creators, setCreators] = useState<
    { id: string; name: string; niche_category?: string; pricing?: number }[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setActiveIndex(0);
        setIsOpen((open) => !open);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleCustomOpen = () => {
      setActiveIndex(0);
      setIsOpen(true);
    };

    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-command-palette', handleCustomOpen);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-command-palette', handleCustomOpen);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const fetchSearchData = async () => {
      setIsLoading(true);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId) return;
        setUserEmail(session?.user?.email || '');

        const [campRes, createRes] = await Promise.all([
          fetch(`/api/campaigns?userId=${userId}`),
          fetch(`/api/creators?userId=${userId}`),
        ]);

        if (campRes.ok) setCampaigns((await campRes.json()).campaigns || []);
        if (createRes.ok) setCreators((await createRes.json()).creators || []);
      } catch (err) {
        console.error('Error fetching search data', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchSearchData();
  }, [isOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = searchTerm.trim().toLowerCase();

    const navItems: PaletteItem[] = (
      [
        { id: 'nav-overview', group: 'Navigation', title: 'Overview Command Center', subtitle: 'KPIs, funnel & urgent tasks', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4 text-zinc-600" /> },
        { id: 'nav-campaigns', group: 'Navigation', title: 'Campaigns', subtitle: 'Manage campaigns & pipelines', href: '/dashboard/campaigns', icon: <Target className="w-4 h-4 text-blue-600" /> },
        { id: 'nav-creators', group: 'Navigation', title: 'Talent Network CRM', subtitle: 'Creators, rates & contacts', href: '/dashboard/creators', icon: <Users className="w-4 h-4 text-emerald-600" /> },
        { id: 'nav-automations', group: 'Navigation', title: 'Automation & Outreach Hub', subtitle: 'Workflow rules, templates & SOWs', href: '/dashboard/automations', icon: <Zap className="w-4 h-4 text-amber-500" /> },
        { id: 'nav-approvals', group: 'Navigation', title: 'Content Approvals', subtitle: 'Review drafts & send feedback', href: '/dashboard/approvals', icon: <CheckSquare className="w-4 h-4 text-violet-600" /> },
        { id: 'nav-payments', group: 'Navigation', title: 'Payments & Invoices', subtitle: 'Ledger, TDS/GST & PDF invoices', href: '/dashboard/payments', icon: <CreditCard className="w-4 h-4 text-rose-600" /> },
        { id: 'nav-reports', group: 'Navigation', title: 'ROI & Financial Reports', subtitle: 'Charts, P&L & CPM metrics', href: '/dashboard/reports', icon: <BarChart3 className="w-4 h-4 text-indigo-600" /> },
        ...(isAdminEmail(userEmail)
          ? [{ id: 'nav-leads', group: 'Navigation' as const, title: 'Inbound Sales Leads', subtitle: 'Admin-only landing page requests', href: '/dashboard/leads', icon: <Inbox className="w-4 h-4 text-emerald-600" /> }]
          : []),
      ] satisfies PaletteItem[]
    ).filter((i) => !q || i.title.toLowerCase().includes(q) || (i.subtitle || '').toLowerCase().includes(q));

    const quickActions: PaletteItem[] = (
      [
        { id: 'act-camp', group: 'Quick Actions', title: 'Launch New Campaign', href: '/dashboard/campaigns?new=1', icon: <Plus className="w-4 h-4 text-zinc-700" /> },
        { id: 'act-creator', group: 'Quick Actions', title: 'Add Creator to CRM', href: '/dashboard/creators?new=1', icon: <Plus className="w-4 h-4 text-zinc-700" /> },
        { id: 'act-pay', group: 'Quick Actions', title: 'Log New Payment', href: '/dashboard/payments?new=1', icon: <Plus className="w-4 h-4 text-zinc-700" /> },
      ] satisfies PaletteItem[]
    ).filter((i) => !q || i.title.toLowerCase().includes(q));

    const campItems: PaletteItem[] = campaigns
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.client_brand || '').toLowerCase().includes(q))
      .slice(0, 6)
      .map((c) => ({
        id: `camp-${c.id}`,
        group: 'Campaigns',
        title: c.name,
        subtitle: `${c.client_brand || 'Brand Workspace'} • ${c.status || 'Active'}`,
        href: `/dashboard/campaigns/${c.id}`,
        icon: <Target className="w-4 h-4 text-blue-600" />,
      }));

    const creatorItems: PaletteItem[] = creators
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.niche_category || '').toLowerCase().includes(q))
      .slice(0, 6)
      .map((c) => ({
        id: `creator-${c.id}`,
        group: 'Talent Network',
        title: c.name,
        subtitle: `${c.niche_category || 'Creator'} • ${formatINR(c.pricing)}`,
        href: `/dashboard/creators/${c.id}`,
        icon: (
          <span className="w-5 h-5 rounded-full bg-zinc-200 text-zinc-700 text-[10px] font-bold flex items-center justify-center">
            {c.name.charAt(0).toUpperCase()}
          </span>
        ),
      }));

    return [...quickActions, ...campItems, ...creatorItems, ...navItems];
  }, [searchTerm, campaigns, creators, userEmail]);

  const handleSelect = (href: string) => {
    setIsOpen(false);
    setSearchTerm('');
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = items[activeIndex];
      if (target) handleSelect(target.href);
    }
  };

  if (!isOpen) return null;

  const groups: PaletteItem['group'][] = ['Quick Actions', 'Campaigns', 'Talent Network', 'Navigation'];

  return (
    <>
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-xs z-[100] transition-opacity"
        onClick={() => setIsOpen(false)}
      />

      <div className="fixed top-[12%] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-2xl bg-white rounded-2xl shadow-2xl z-[101] overflow-hidden border border-zinc-200 flex flex-col max-h-[75vh]">
        <div className="flex items-center px-4 border-b border-zinc-100 shrink-0">
          <Search className="w-5 h-5 text-zinc-400 mr-3 shrink-0" />
          <input
            type="text"
            className="w-full py-4 text-base outline-none text-zinc-900 placeholder:text-zinc-400 bg-transparent"
            placeholder="Search campaigns, creators, pages, or actions..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            autoFocus
          />
          <kbd className="text-[11px] font-semibold text-zinc-400 bg-zinc-100 px-2 py-1 rounded border border-zinc-200">
            ESC
          </kbd>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {isLoading && campaigns.length === 0 && creators.length === 0 ? (
            <div className="p-6 text-sm text-zinc-500 text-center">Loading workspace index...</div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">
              No results found for &ldquo;<span className="text-zinc-900 font-medium">{searchTerm}</span>&rdquo;
            </div>
          ) : (
            groups.map((groupName) => {
              const groupItems = items.filter((i) => i.group === groupName);
              if (groupItems.length === 0) return null;

              return (
                <div key={groupName}>
                  <div className="px-3 py-1.5 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    {groupName}
                  </div>
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      const idx = items.indexOf(item);
                      const isActive = idx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelect(item.href)}
                          className={`w-full flex items-center px-3 py-2.5 rounded-xl transition-colors text-left ${
                            isActive ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-100 text-zinc-900'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 shrink-0 ${
                              isActive ? 'bg-zinc-800 text-white' : 'bg-zinc-100'
                            }`}
                          >
                            {item.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold truncate">{item.title}</div>
                            {item.subtitle && (
                              <div className={`text-xs truncate ${isActive ? 'text-zinc-300' : 'text-zinc-500'}`}>
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                          <ArrowRight
                            className={`w-4 h-4 ml-2 shrink-0 transition-opacity ${
                              isActive ? 'opacity-100 text-zinc-300' : 'opacity-0'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
          <span>Use ↑↓ to navigate, Enter to open</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </>
  );
}
