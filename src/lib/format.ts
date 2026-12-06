export const PIPELINE_STAGES = [
  'Shortlisted',
  'Reached Out',
  'Negotiating',
  'Contract Signed',
  'Product Sent',
  'Content Drafted',
  'Content Approved',
  'Posted',
  'Completed',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatCompactNumber(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num) || num === 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num.toLocaleString('en-IN');
}

export function getCreatorTier(followers: number | null | undefined): {
  label: string;
  color: string;
} {
  const f = Number(followers || 0);
  if (f >= 1_000_000) return { label: 'Mega', color: 'bg-purple-100 text-purple-700 border-purple-200' };
  if (f >= 250_000) return { label: 'Macro', color: 'bg-indigo-100 text-indigo-700 border-indigo-200' };
  if (f >= 50_000) return { label: 'Mid-Tier', color: 'bg-blue-100 text-blue-700 border-blue-200' };
  if (f >= 10_000) return { label: 'Micro', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
  if (f > 0) return { label: 'Nano', color: 'bg-zinc-100 text-zinc-700 border-zinc-200' };
  return { label: 'Unclassified', color: 'bg-zinc-100 text-zinc-500 border-zinc-200' };
}

export function extractSocialHandles(handles: unknown): {
  primary: string;
  instagram: string;
  youtube: string;
  other: string;
} {
  if (!handles) return { primary: '', instagram: '', youtube: '', other: '' };
  if (typeof handles === 'string') {
    return { primary: handles, instagram: handles, youtube: '', other: '' };
  }
  if (typeof handles === 'object') {
    const obj = handles as Record<string, string | undefined>;
    return {
      primary: obj.primary || obj.instagram || obj.youtube || '',
      instagram: obj.instagram || obj.primary || '',
      youtube: obj.youtube || '',
      other: obj.other || obj.tiktok || '',
    };
  }
  return { primary: '', instagram: '', youtube: '', other: '' };
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  let clean = phone.replace(/\D/g, '');
  if (!clean) return null;
  if (clean.length === 10) clean = `91${clean}`;
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function buildMailtoUrl(
  email: string | null | undefined,
  subject: string,
  body: string
): string | null {
  if (!email) return null;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function interpolateTemplate(
  template: string,
  vars: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = vars[key];
    return val !== undefined && val !== null && val !== '' ? String(val) : `[${key}]`;
  });
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const escapeCell = (cell: string | number | boolean | null | undefined) => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseCSV(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    return obj;
  });
}

export function getEmbedPreviewUrl(url: string): { type: 'iframe' | 'image' | 'video' | 'external'; embedUrl: string } {
  if (!url) return { type: 'external', embedUrl: '' };
  const lower = url.toLowerCase();

  // Google Drive file link -> preview iframe
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch?.[1]) {
    return { type: 'iframe', embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview` };
  }

  // YouTube link -> embed iframe
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch?.[1]) {
    return { type: 'iframe', embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}` };
  }

  if (/\.(png|jpe?g|gif|webp|avif)(\?|$)/.test(lower)) {
    return { type: 'image', embedUrl: url };
  }

  if (/\.(mp4|webm|mov)(\?|$)/.test(lower)) {
    return { type: 'video', embedUrl: url };
  }

  return { type: 'external', embedUrl: url };
}

export function validateExternalMediaUrl(rawUrl: string): {
  valid: boolean;
  provider?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please paste a Google Drive, YouTube, or cloud media link.' };
  }
  if (/^(data:|blob:|file:|javascript:)/i.test(trimmed)) {
    return { valid: false, error: 'Direct file uploads are disabled. Paste an external Google Drive or YouTube URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Please enter a valid URL starting with https://' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only http:// or https:// external links are supported.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) {
    return { valid: false, error: 'Local links cannot be reviewed. Use Google Drive, YouTube, Dropbox, Frame.io, etc.' };
  }

  if (host.includes('drive.google.com') || host.includes('docs.google.com')) return { valid: true, provider: 'Google Drive' };
  if (host.includes('youtube.com') || host.includes('youtu.be')) return { valid: true, provider: 'YouTube' };
  if (host.includes('frame.io')) return { valid: true, provider: 'Frame.io' };
  if (host.includes('dropbox.com')) return { valid: true, provider: 'Dropbox' };
  if (host.includes('vimeo.com')) return { valid: true, provider: 'Vimeo' };
  if (host.includes('loom.com')) return { valid: true, provider: 'Loom' };
  if (host.includes('onedrive.live.com') || host.includes('sharepoint.com')) return { valid: true, provider: 'OneDrive' };
  if (host.includes('instagram.com')) return { valid: true, provider: 'Instagram' };
  if (host.includes('tiktok.com')) return { valid: true, provider: 'TikTok' };
  if (host.includes('canva.com')) return { valid: true, provider: 'Canva' };

  return { valid: true, provider: host.replace(/^www\./, '') };
}

export function generateSmartCampaignBrief(params: {
  name: string;
  brand?: string;
  platform?: string;
  goals?: string;
  tone?: 'Authentic & Raw' | 'High-Energy Promo' | 'Educational / Tutorial' | 'Premium Aesthetic';
}): string {
  const brand = params.brand || 'our brand';
  const platform = params.platform || 'Instagram Reels & YouTube';
  const tone = params.tone || 'Authentic & Raw';

  return `CAMPAIGN BRIEF — ${params.name.toUpperCase()}
Prepared by: ${brand} | Platform: ${platform} | Tone: ${tone}

1. CAMPAIGN OBJECTIVE
${params.goals || `Drive high-intent product discovery, authentic creator storytelling, and measurable conversions for ${brand}.`}

2. REQUIRED DELIVERABLES
• 1x Primary Hero Video (30–45s Reel / Short / Integration)
• 2x Story Frames with link sticker + unique promo code
• Submit draft Google Drive / Unlisted YouTube link via your Invode Creator Portal 48 hours prior to go-live

3. RECOMMENDED HOOK & SHOT LIST
• 0:00–0:03 (Hook): Open with a relatable pain point or bold visual transformation.
• 0:03–0:15 (Demo): Show the product in real-life daily usage with natural lighting.
• 0:15–0:30 (Proof & CTA): Highlight 2 key benefits, share your honest takeaway, and call out your exclusive promo code in audio + on-screen text.

4. DOs & DON'Ts
✓ Keep branding visible and well-lit; speak naturally in your own voice.
✓ Pin your promo code / CTA comment right after posting.
✗ Do not mention competitor brands or use copyrighted background audio for paid-usage clips.`;
}

export function scoreCreatorMatch(params: {
  creatorPricing?: number | null;
  engagementRate?: number | null;
  followers?: number | null;
  remainingBudget: number;
}): { score: number; label: string } {
  let score = 55;
  const er = Number(params.engagementRate || 0);
  const price = Number(params.creatorPricing || 0);
  const followers = Number(params.followers || 0);

  if (er >= 6) score += 25;
  else if (er >= 4) score += 18;
  else if (er >= 2.5) score += 10;

  if (price > 0 && params.remainingBudget > 0) {
    if (price <= params.remainingBudget * 0.25) score += 15;
    else if (price <= params.remainingBudget) score += 8;
    else score -= 20;
  }

  if (followers >= 50000) score += 5;

  const clamped = Math.max(25, Math.min(99, score));
  const label = clamped >= 85 ? 'Top Match' : clamped >= 70 ? 'Good Fit' : 'Standard';
  return { score: clamped, label };
}
