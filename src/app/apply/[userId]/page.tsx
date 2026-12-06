'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InvodeLogo } from '@/components/ui/invode-logo';
import { useToast } from '@/components/ui/toast';
import { CheckCircle2, Sparkles } from 'lucide-react';

export default function CreatorApplicationPortalPage() {
  const params = useParams();
  const { toast } = useToast();
  const workspaceUserId = params.userId as string;

  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone_number: '',
    instagram: '',
    youtube: '',
    niche_category: '',
    city: '',
    language: 'English / Hindi',
    follower_count: '',
    engagement_rate: '',
    pricing: '',
    portfolio_note: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.instagram && !form.youtube) {
      toast({ title: 'Please enter your Instagram or YouTube handle', variant: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, user_id: workspaceUserId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');
      setIsSubmitted(true);
      toast({ title: 'Application sent!', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Could not submit application',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-zinc-950 text-white rounded-3xl p-7 sm:p-9 shadow-xl">
          <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
            <InvodeLogo theme="dark" size="sm" subtitle="Creator Intake" />
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" /> Open for Collaborations
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Apply to Join Our Brand Creator Network
          </h1>
          <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">
            Share your social handles, audience metrics, and standard rate card. Our partnerships team reviews inbound creators weekly for paid campaigns &amp; product seeding.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm p-6 sm:p-8">
          {isSubmitted ? (
            <div className="text-center py-10 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h2 className="text-2xl font-bold text-zinc-900">Profile Added to Talent Network!</h2>
              <p className="text-sm text-zinc-500 max-w-md mx-auto">
                Thank you for applying. When a matching campaign launches, our team will reach out via WhatsApp or Email with the campaign brief.
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setIsSubmitted(false);
                  setForm({
                    name: '',
                    email: '',
                    phone_number: '',
                    instagram: '',
                    youtube: '',
                    niche_category: '',
                    city: '',
                    language: 'English / Hindi',
                    follower_count: '',
                    engagement_rate: '',
                    pricing: '',
                    portfolio_note: '',
                  });
                }}
              >
                Submit Another Creator
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Full Name *</Label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Riya Kapoor"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Primary Niche *</Label>
                  <Input
                    required
                    value={form.niche_category}
                    onChange={(e) => setForm({ ...form, niche_category: e.target.value })}
                    placeholder="e.g. Skincare, Tech, Fitness"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Instagram Handle</Label>
                  <Input
                    value={form.instagram}
                    onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                    placeholder="@username"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>YouTube Channel</Label>
                  <Input
                    value={form.youtube}
                    onChange={(e) => setForm({ ...form, youtube: e.target.value })}
                    placeholder="@channel or link"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Email *</Label>
                  <Input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@creator.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>WhatsApp / Phone *</Label>
                  <Input
                    type="tel"
                    required
                    value={form.phone_number}
                    onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Followers</Label>
                  <Input
                    type="number"
                    value={form.follower_count}
                    onChange={(e) => setForm({ ...form, follower_count: e.target.value })}
                    placeholder="50000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Avg. Eng. Rate (%)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={form.engagement_rate}
                    onChange={(e) => setForm({ ...form, engagement_rate: e.target.value })}
                    placeholder="4.5"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Reel Rate (₹)</Label>
                  <Input
                    type="number"
                    value={form.pricing}
                    onChange={(e) => setForm({ ...form, pricing: e.target.value })}
                    placeholder="15000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>City</Label>
                  <Input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Mumbai"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Primary Language</Label>
                  <Input
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Portfolio Links / Past Brand Highlights</Label>
                <textarea
                  className="w-full border border-input rounded-xl p-3 text-sm h-24 resize-none outline-none"
                  placeholder="Share links to your best brand reels or media kit (Google Drive / YouTube)..."
                  value={form.portfolio_note}
                  onChange={(e) => setForm({ ...form, portfolio_note: e.target.value })}
                />
              </div>

              <Button type="submit" disabled={isSubmitting} className="w-full h-11 bg-zinc-950 text-white hover:bg-zinc-800 font-bold rounded-xl">
                {isSubmitting ? 'Submitting Application...' : 'Submit Creator Profile'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
