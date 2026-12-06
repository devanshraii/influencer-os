'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/library/supabase';
import { isAdminEmail } from '@/lib/admin';
import { CommandPalette } from '@/app/components/CommandPalette';
import { InvodeLogo, InvodeMark } from '@/components/ui/invode-logo';
import {
  LayoutDashboard,
  Target,
  Users,
  Zap,
  CheckSquare,
  CreditCard,
  BarChart3,
  Inbox,
  Search,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  AlertTriangle,
} from 'lucide-react';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [userEmail, setUserEmail] = useState<string>('');
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState<number>(0);

  const pathname = usePathname();
  const router = useRouter();

  const loadBadges = useCallback(async (userId: string) => {
    try {
      const [appRes, payRes] = await Promise.all([
        fetch(`/api/approvals?userId=${userId}`),
        fetch(`/api/payments?userId=${userId}`),
      ]);
      if (appRes.ok) {
        const { approvals } = await appRes.json();
        const pending = (approvals || []).filter((a: { status: string }) => a.status === 'Pending Review').length;
        setPendingApprovalsCount(pending);
      }
      if (payRes.ok) {
        const { payments } = await payRes.json();
        const pending = (payments || []).filter((p: { status: string }) => p.status === 'Pending').length;
        setPendingPaymentsCount(pending);
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    const verifyUser = async () => {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('invode_sidebar_collapsed') : null;
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (saved === 'true') setIsCollapsed(true);

      if (!session) {
        router.push('/login');
      } else {
        setUserEmail(session.user.email || '');
        setIsCheckingAuth(false);
        loadBadges(session.user.id);
      }
    };

    verifyUser();
  }, [router, loadBadges]);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('invode_sidebar_collapsed', String(next));
      }
      return next;
    });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const navigation = [
    {
      name: 'Overview',
      href: '/dashboard',
      exact: true,
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      name: 'Campaigns',
      href: '/dashboard/campaigns',
      exact: false,
      icon: <Target className="w-5 h-5" />,
    },
    {
      name: 'Talent Network',
      href: '/dashboard/creators',
      exact: false,
      icon: <Users className="w-5 h-5" />,
    },
    {
      name: 'Automations',
      href: '/dashboard/automations',
      exact: false,
      icon: <Zap className="w-5 h-5" />,
    },
    {
      name: 'Approvals',
      href: '/dashboard/approvals',
      exact: false,
      badge: pendingApprovalsCount,
      icon: <CheckSquare className="w-5 h-5" />,
    },
    {
      name: 'Payments',
      href: '/dashboard/payments',
      exact: false,
      badge: pendingPaymentsCount,
      icon: <CreditCard className="w-5 h-5" />,
    },
    {
      name: 'Reports',
      href: '/dashboard/reports',
      exact: false,
      icon: <BarChart3 className="w-5 h-5" />,
    },
    ...(isAdminEmail(userEmail)
      ? [
          {
            name: 'Leads',
            href: '/dashboard/leads',
            exact: false,
            icon: <Inbox className="w-5 h-5" />,
          },
        ]
      : []),
  ];

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center gap-3">
        <div className="animate-pulse">
          <InvodeMark size={40} variant="dark" />
        </div>
        <div className="text-sm text-zinc-500 font-medium">Verifying workspace session...</div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-zinc-50 flex flex-col md:flex-row overflow-hidden relative print:h-auto print:overflow-visible">
      <CommandPalette />

      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between bg-zinc-950 text-white px-4 py-3.5 z-50 shadow-md shrink-0 print:hidden">
        <Link href="/dashboard" className="flex items-center">
          <InvodeLogo theme="dark" size="sm" />
        </Link>
        <div className="flex items-center space-x-1">
          <button
            onClick={() => window.dispatchEvent(new Event('open-command-palette'))}
            className="p-2 text-zinc-400 hover:text-white rounded-lg transition-colors"
            aria-label="Open global search"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-zinc-200 hover:text-white rounded-lg"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Collapsible Sidebar Navigation */}
      <aside
        className={`
          ${isMobileMenuOpen ? 'flex fixed inset-0 top-[60px] w-full' : 'hidden'}
          md:static md:flex flex-col bg-zinc-950 text-zinc-300 z-40 transition-all duration-200 ease-in-out shadow-xl shrink-0 print:hidden
          ${isCollapsed ? 'md:w-20' : 'md:w-64'}
        `}
      >
        {/* Sidebar Header & Toggle */}
        <div
          className={`px-5 py-5 hidden md:flex items-center border-b border-zinc-800/80 ${
            isCollapsed ? 'justify-center px-3' : 'justify-between'
          }`}
        >
          {!isCollapsed ? (
            <Link href="/dashboard" className="flex items-center truncate">
              <InvodeLogo theme="dark" size="md" subtitle="Creator OS" />
            </Link>
          ) : (
            <Link href="/dashboard" className="flex items-center justify-center">
              <InvodeMark size={34} variant="light" />
            </Link>
          )}

          <button
            onClick={toggleCollapse}
            className="hidden md:flex items-center justify-center w-7 h-7 rounded-md text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors shrink-0"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Global Search Trigger */}
        <div className="px-3 pt-4 pb-1 hidden md:block shrink-0">
          <button
            onClick={() => window.dispatchEvent(new Event('open-command-palette'))}
            title={isCollapsed ? 'Search (Cmd/Ctrl+K)' : ''}
            className={`w-full flex items-center bg-zinc-900 text-zinc-400 rounded-xl border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200 hover:border-zinc-700 transition-all ${
              isCollapsed ? 'justify-center p-2.5' : 'px-3 py-2.5 text-sm'
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span className="ml-2.5 truncate flex-1 text-left font-medium">Search...</span>}
            {!isCollapsed && (
              <span className="ml-auto text-[10px] font-bold text-zinc-500 bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5">
                ⌘K
              </span>
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto overflow-x-hidden">
          {navigation.map((item) => {
            const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                title={isCollapsed ? item.name : ''}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center py-2.5 rounded-xl transition-all duration-150 relative ${
                  isCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
                } ${
                  isActive
                    ? 'bg-white text-zinc-950 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                {!isCollapsed && <span className="truncate text-sm flex-1">{item.name}</span>}
                {!isCollapsed && item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isActive ? 'bg-zinc-900 text-white' : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User & Sign Out Footer */}
        <div className="p-3 border-t border-zinc-800/80 shrink-0 space-y-2">
          {!isCollapsed && userEmail && (
            <div className="px-3 py-2 rounded-xl bg-zinc-900/70 border border-zinc-800/70">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Workspace</div>
              <div className="text-xs font-medium text-zinc-200 truncate mt-0.5">{userEmail}</div>
            </div>
          )}
          <button
            onClick={handleSignOut}
            title={isCollapsed ? 'Sign Out' : ''}
            className={`w-full flex items-center py-2.5 rounded-xl text-zinc-400 hover:bg-zinc-900 hover:text-red-400 transition-all duration-150 ${
              isCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
            }`}
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!isCollapsed && <span className="truncate text-sm font-medium">Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-8 bg-zinc-50 relative print:p-0 print:bg-white print:overflow-visible">
        <div className="max-w-[1600px] mx-auto">
          {!isSupabaseConfigured && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-center gap-3 print:hidden">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <span className="font-semibold">Supabase environment variables missing.</span> Add{' '}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{' '}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs">.env.local</code> and run{' '}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded text-xs">supabase/schema.sql</code>.
              </div>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
