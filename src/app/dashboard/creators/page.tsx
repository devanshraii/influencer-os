'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { useToast } from '@/components/ui/toast';
import { supabase } from '@/library/supabase';
import {
  formatINR,
  formatCompactNumber,
  getCreatorTier,
  extractSocialHandles,
  downloadCSV,
  parseCSV,
} from '@/lib/format';
import { Plus, Upload, Download, Search, ArrowUpDown, Target, X, Link2 } from 'lucide-react';

type Creator = {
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
  created_at?: string;
};

function CreatorsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [creators, setCreators] = useState<Creator[]>([]);
  const [campaigns, setCampaigns] = useState<{ id: string; name: string; status: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(() => searchParams.get('new') === '1');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Import Modal
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  // Quick Assign Modal
  const [assignTarget, setAssignTarget] = useState<Creator | null>(null);
  const [assignCampaignId, setAssignCampaignId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    phone_number: '',
    email: '',
    instagram: '',
    youtube: '',
    other_handle: '',
    niche_category: '',
    city: '',
    language: '',
    follower_count: '',
    engagement_rate: '',
    pricing: '',
    manager_details: '',
    notes: '',
    gst_status: false,
  });

  // Filters & Sort
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNiche, setSelectedNiche] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'followers' | 'pricing_asc' | 'engagement' | 'name'>('newest');

  const fetchCreators = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const [creRes, campRes] = await Promise.all([
        fetch(`/api/creators?userId=${userId}`),
        fetch(`/api/campaigns?userId=${userId}`),
      ]);

      if (!creRes.ok) throw new Error('Failed to fetch creators');
      const data = await creRes.json();
      setCreators(data.creators || []);

      if (campRes.ok) {
        setCampaigns((await campRes.json()).campaigns || []);
      }
    } catch (err) {
      toast({
        title: 'Error loading creators',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId || !active) return;

        const [creRes, campRes] = await Promise.all([
          fetch(`/api/creators?userId=${userId}`),
          fetch(`/api/campaigns?userId=${userId}`),
        ]);

        if (!active) return;
        if (!creRes.ok) throw new Error('Failed to fetch creators');
        const data = await creRes.json();
        setCreators(data.creators || []);
        if (campRes.ok) setCampaigns((await campRes.json()).campaigns || []);
      } catch (err) {
        if (active) {
          toast({
            title: 'Error loading creators',
            description: err instanceof Error ? err.message : undefined,
            variant: 'error',
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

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
        name: formData.name,
        phone_number: formData.phone_number,
        email: formData.email,
        niche_category: formData.niche_category,
        city: formData.city,
        language: formData.language,
        follower_count: formData.follower_count,
        engagement_rate: formData.engagement_rate,
        pricing: formData.pricing,
        manager_details: formData.manager_details,
        notes: formData.notes,
        gst_status: formData.gst_status,
        social_handles: handlesPayload,
        user_id: userId,
      };

      const res = await fetch('/api/creators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add creator');

      toast({ title: 'Creator saved to CRM', variant: 'success' });
      setFormData({
        name: '',
        phone_number: '',
        email: '',
        instagram: '',
        youtube: '',
        other_handle: '',
        niche_category: '',
        city: '',
        language: '',
        follower_count: '',
        engagement_rate: '',
        pricing: '',
        manager_details: '',
        notes: '',
        gst_status: false,
      });
      setIsAdding(false);
      fetchCreators();
    } catch (err) {
      toast({
        title: 'Could not add creator',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkImport = async () => {
    const parsed = parseCSV(csvText);
    if (parsed.length === 0) {
      toast({ title: 'Invalid CSV', description: 'Include a header row and at least one creator row.', variant: 'error' });
      return;
    }

    setIsImporting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const userId = session?.user?.id;

      const mapped = parsed.map((row) => ({
        name: row.name || row.creator_name || '',
        email: row.email || '',
        phone_number: row.phone || row.phone_number || '',
        niche_category: row.niche || row.niche_category || '',
        city: row.city || '',
        language: row.language || '',
        follower_count: row.followers || row.follower_count || '',
        engagement_rate: row.engagement_rate || row.er || '',
        pricing: row.pricing || row.rate || '',
        social_handles: row.handle || row.instagram ? { primary: row.handle || row.instagram, instagram: row.instagram || row.handle } : null,
      }));

      const res = await fetch('/api/creators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, creators: mapped }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');

      toast({
        title: `Imported ${data.importedCount || mapped.length} creator(s)`,
        variant: 'success',
      });
      setIsImportOpen(false);
      setCsvText('');
      fetchCreators();
    } catch (err) {
      toast({
        title: 'Import failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Name', 'Handle', 'Email', 'Phone', 'Niche', 'City', 'Followers', 'ER (%)', 'Pricing (INR)', 'GST Registered'];
    const rows = filteredCreators.map((c) => {
      const h = extractSocialHandles(c.social_handles);
      return [
        c.name,
        h.primary,
        c.email || '',
        c.phone_number || '',
        c.niche_category || '',
        c.city || '',
        c.follower_count || 0,
        c.engagement_rate || 0,
        c.pricing || 0,
        c.gst_status ? 'Yes' : 'No',
      ];
    });
    downloadCSV('invode_creators_crm.csv', headers, rows);
    toast({ title: 'Exported creators CSV', variant: 'success' });
  };

  const handleQuickAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !assignCampaignId) return;
    setIsAssigning(true);
    try {
      const res = await fetch('/api/campaign-creators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaign_id: assignCampaignId,
          creator_id: assignTarget.id,
          agreed_fee: assignTarget.pricing || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign creator');
      toast({
        title: `${assignTarget.name} shortlisted`,
        description: 'Added to campaign pipeline.',
        variant: 'success',
      });
      setAssignTarget(null);
      setAssignCampaignId('');
    } catch (err) {
      toast({
        title: 'Assignment failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsAssigning(false);
    }
  };

  const uniqueNiches = useMemo(
    () => Array.from(new Set(creators.map((c) => c.niche_category).filter(Boolean))).sort() as string[],
    [creators]
  );

  const uniqueCities = useMemo(
    () => Array.from(new Set(creators.map((c) => c.city).filter(Boolean))).sort() as string[],
    [creators]
  );

  const filteredCreators = (() => {
    const q = searchTerm.toLowerCase();
    const list = creators.filter((creator) => {
      const handles = extractSocialHandles(creator.social_handles);
      const matchesSearch =
        !q ||
        creator.name?.toLowerCase().includes(q) ||
        handles.primary.toLowerCase().includes(q) ||
        handles.instagram.toLowerCase().includes(q) ||
        handles.youtube.toLowerCase().includes(q) ||
        (creator.email || '').toLowerCase().includes(q);

      const matchesNiche = !selectedNiche || creator.niche_category === selectedNiche;
      const matchesCity = !selectedCity || creator.city === selectedCity;
      const matchesPrice = !maxPrice || (creator.pricing !== undefined && creator.pricing <= Number(maxPrice));

      return matchesSearch && matchesNiche && matchesCity && matchesPrice;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'followers') return (b.follower_count || 0) - (a.follower_count || 0);
      if (sortBy === 'pricing_asc') return (a.pricing || Infinity) - (b.pricing || Infinity);
      if (sortBy === 'engagement') return (b.engagement_rate || 0) - (a.engagement_rate || 0);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return 0;
    });
  })();

  const handleCopyIntakeLink = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return;
    const url = `${window.location.origin}/apply/${userId}`;
    navigator.clipboard.writeText(url);
    toast({
      title: 'Creator Application Link Copied',
      description: 'Share this URL in your bio or DMs — creators who apply automatically appear in your CRM.',
      variant: 'success',
    });
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Talent Network CRM</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {creators.length} creators indexed with rates, niches, and multi-platform handles.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleCopyIntakeLink} className="bg-white gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-emerald-600" /> Intake Form Link
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsImportOpen(true)} className="bg-white gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Import CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCSV} className="bg-white gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
          <Button onClick={() => setIsAdding(!isAdding)} size="sm" className="bg-zinc-900 text-white hover:bg-zinc-800 gap-1.5">
            <Plus className="w-4 h-4" /> {isAdding ? 'Close Form' : 'Add Creator'}
          </Button>
        </div>
      </div>

      {/* Add Creator Form */}
      {isAdding && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 shadow-sm">
          <h2 className="text-lg font-bold mb-4 text-zinc-900">Add New Creator</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Aarav Sharma" />
            </div>
            <div className="space-y-1.5">
              <Label>Instagram Handle</Label>
              <Input placeholder="@username" value={formData.instagram} onChange={(e) => setFormData({ ...formData, instagram: e.target.value })} />
            </div>

            <div className="space-y-1.5">
              <Label>YouTube Channel</Label>
              <Input placeholder="@channel or URL" value={formData.youtube} onChange={(e) => setFormData({ ...formData, youtube: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Other Handle (X / LinkedIn)</Label>
              <Input placeholder="@handle" value={formData.other_handle} onChange={(e) => setFormData({ ...formData, other_handle: e.target.value })} />
            </div>

            <div className="space-y-1.5">
              <Label>Phone Number</Label>
              <Input type="tel" value={formData.phone_number} onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })} placeholder="+91 98765 43210" />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="creator@example.com" />
            </div>

            <div className="space-y-1.5">
              <Label>Niche Category</Label>
              <Input placeholder="e.g. Tech, Skincare, Finance" value={formData.niche_category} onChange={(e) => setFormData({ ...formData, niche_category: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} placeholder="Mumbai" />
            </div>

            <div className="space-y-1.5">
              <Label>Primary Language</Label>
              <Input placeholder="e.g. Hindi, English" value={formData.language} onChange={(e) => setFormData({ ...formData, language: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Manager Details</Label>
              <Input placeholder="Agency / Manager contact" value={formData.manager_details} onChange={(e) => setFormData({ ...formData, manager_details: e.target.value })} />
            </div>

            <div className="space-y-1.5">
              <Label>Followers</Label>
              <Input type="number" value={formData.follower_count} onChange={(e) => setFormData({ ...formData, follower_count: e.target.value })} placeholder="125000" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Eng. Rate (%)</Label>
                <Input type="number" step="0.1" placeholder="4.5" value={formData.engagement_rate} onChange={(e) => setFormData({ ...formData, engagement_rate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Est. Pricing (₹)</Label>
                <Input type="number" value={formData.pricing} onChange={(e) => setFormData({ ...formData, pricing: e.target.value })} placeholder="25000" />
              </div>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <Label>Internal Notes</Label>
              <textarea
                className="w-full border border-input rounded-lg p-3 text-sm outline-none resize-none h-20"
                placeholder="Past performance, shipping address, brand preferences..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>

            <div className="md:col-span-2 flex items-center space-x-2">
              <input
                type="checkbox"
                id="gst_status"
                className="rounded border-zinc-300 w-4 h-4"
                checked={formData.gst_status}
                onChange={(e) => setFormData({ ...formData, gst_status: e.target.checked })}
              />
              <Label htmlFor="gst_status" className="font-normal cursor-pointer">
                Creator is GST Registered (18% GST applicable)
              </Label>
            </div>

            <div className="md:col-span-2 pt-3 border-t border-zinc-100 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-zinc-900 text-white hover:bg-zinc-800">
                {isSubmitting ? 'Saving...' : 'Save Creator to CRM'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Filter & Sort Bar */}
      {creators.length > 0 && (
        <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <Label className="text-[11px] text-zinc-500 mb-1 block">Search</Label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Name, handle, or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-9 pl-8 text-sm"
              />
            </div>
          </div>
          <div>
            <Label className="text-[11px] text-zinc-500 mb-1 block">Niche</Label>
            <select
              className="w-full h-9 border border-input rounded-lg px-2.5 text-sm bg-white"
              value={selectedNiche}
              onChange={(e) => setSelectedNiche(e.target.value)}
            >
              <option value="">All Niches</option>
              {uniqueNiches.map((niche) => (
                <option key={niche} value={niche}>
                  {niche}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className="text-[11px] text-zinc-500 mb-1 block">City</Label>
            <select
              className="w-full h-9 border border-input rounded-lg px-2.5 text-sm bg-white"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
            >
              <option value="">All Cities</option>
              {uniqueCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className="text-[11px] text-zinc-500 mb-1 block">Max Budget (₹)</Label>
            <Input
              type="number"
              placeholder="Any price"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-9 text-sm"
            />
          </div>
          <div>
            <Label className="text-[11px] text-zinc-500 mb-1 flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3" /> Sort By
            </Label>
            <select
              className="w-full h-9 border border-input rounded-lg px-2.5 text-sm bg-white"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            >
              <option value="newest">Newest Added</option>
              <option value="followers">Followers (High → Low)</option>
              <option value="engagement">Engagement (High → Low)</option>
              <option value="pricing_asc">Pricing (Low → High)</option>
              <option value="name">Name (A → Z)</option>
            </select>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-xs overflow-hidden overflow-x-auto">
        <table className="min-w-full divide-y divide-zinc-200">
          <thead className="bg-zinc-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Creator</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Handles & Contact</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-zinc-500 uppercase tracking-wider">Tier / City</th>
              <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase tracking-wider">Reach & ER</th>
              <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase tracking-wider">Est. Pricing</th>
              <th className="px-6 py-3 text-right text-xs font-bold text-zinc-500 uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-zinc-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-sm text-zinc-500">
                  Loading talent network...
                </td>
              </tr>
            ) : filteredCreators.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-sm text-zinc-500">
                  No creators found.
                </td>
              </tr>
            ) : (
              filteredCreators.map((creator) => {
                const handles = extractSocialHandles(creator.social_handles);
                const tier = getCreatorTier(creator.follower_count);
                return (
                  <tr
                    key={creator.id}
                    onClick={() => router.push(`/dashboard/creators/${creator.id}`)}
                    className="hover:bg-zinc-50 cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-zinc-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {creator.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-zinc-900">{creator.name}</div>
                          <div className="text-xs text-zinc-500">{creator.niche_category || 'General'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-zinc-900">{handles.primary || '-'}</div>
                      <div className="text-xs text-zinc-500">{creator.phone_number || creator.email || '-'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${tier.color}`}>
                        {tier.label}
                      </span>
                      <div className="text-xs text-zinc-500 mt-1">{creator.city || '-'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="text-sm font-bold text-zinc-900">
                        {creator.follower_count ? formatCompactNumber(creator.follower_count) : '-'}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {creator.engagement_rate ? `${creator.engagement_rate}% ER` : '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="text-sm font-bold text-zinc-900">
                        {creator.pricing ? formatINR(creator.pricing) : '-'}
                      </div>
                      {creator.gst_status && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 mt-0.5">
                          GST
                        </Badge>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAssignTarget(creator);
                        }}
                        className="gap-1 bg-white"
                      >
                        <Target className="w-3 h-3" /> Shortlist
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* BULK CSV IMPORT MODAL */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-zinc-900">Bulk Import Creators (CSV)</h3>
                <p className="text-xs text-zinc-500">
                  Paste CSV rows or upload a `.csv` file with columns like <code className="bg-zinc-100 px-1 rounded">name,handle,email,phone,niche,city,followers,pricing</code>
                </p>
              </div>
              <button onClick={() => setIsImportOpen(false)} className="text-zinc-400 hover:text-zinc-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setCsvText(String(reader.result || ''));
                reader.readAsText(file);
              }}
              className="text-xs text-zinc-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-zinc-200 file:bg-zinc-50 file:font-semibold"
            />

            <textarea
              className="w-full h-40 border border-zinc-200 rounded-xl p-3 text-xs font-mono outline-none focus:ring-2 focus:ring-zinc-900"
              placeholder={`name,handle,email,phone,niche,city,followers,pricing\nRiya Kapoor,@riyakapoor,riya@mail.com,9876543210,Beauty,Mumbai,145000,30000`}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsImportOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleBulkImport} disabled={isImporting || !csvText.trim()} className="bg-zinc-900 text-white">
                {isImporting ? 'Importing...' : 'Import Creators'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ASSIGN TO CAMPAIGN MODAL */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-zinc-900">Shortlist {assignTarget.name}</h3>
            <p className="text-xs text-zinc-500 mt-0.5 mb-4">Add this creator directly to an active campaign pipeline.</p>
            <form onSubmit={handleQuickAssign} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Select Campaign *</Label>
                <SearchableSelect
                  required
                  value={assignCampaignId}
                  onChange={setAssignCampaignId}
                  placeholder="Search & select campaign..."
                  searchPlaceholder="Type campaign name..."
                  options={campaigns.map((c) => ({
                    value: c.id,
                    label: c.name,
                    badge: c.status,
                  }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isAssigning} className="bg-zinc-900 text-white">
                  {isAssigning ? 'Adding...' : 'Add to Shortlist'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CreatorsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-zinc-500 text-sm">Loading talent network...</div>}>
      <CreatorsContent />
    </Suspense>
  );
}
