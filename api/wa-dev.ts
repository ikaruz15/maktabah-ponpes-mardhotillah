/// <reference types="node" />

interface VercelRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => VercelResponse;
  redirect: (statusCode: number, url: string) => void;
  json: (body: Record<string, unknown>) => void;
  end: (body?: string) => void;
}

const FALLBACK_PATH = '/?bantuan=wa-belum-diset';
const MAX_LEN = {
  pondok: 60,
  role: 40,
  modul: 40,
} as const;

function firstQueryValue(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return typeof val[0] === 'string' ? val[0] : '';
  return typeof val === 'string' ? val : '';
}

function sanitizeParam(raw: string, maxLen: number): string {
  return raw
    .normalize('NFKC')
    // Remove control characters, bidi overrides, and angle/brace/bracket characters
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E<>{}[\]`\\]/g, ' ')
    // Allow letters (including accented), digits, spaces, and basic safe punctuation
    .replace(/[^\p{L}\p{N}\s.,/&()\-_:]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeWaNumber(raw: string | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  }
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) {
    return null;
  }
  return digits;
}

function sendRedirect(res: VercelResponse, location: string): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Location', location);
  res.status(302).end();
}

export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const query = req.query ?? {};
  const waNumber = normalizeWaNumber(process.env.DEV_WA_NUMBER);

  if (!waNumber) {
    if (firstQueryValue(query.format) === 'json') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(503).json({
        configured: false,
        fallbackUrl: FALLBACK_PATH,
      });
      return;
    }
    sendRedirect(res, FALLBACK_PATH);
    return;
  }

  const pondok = sanitizeParam(firstQueryValue(query.pondok), MAX_LEN.pondok);
  const role = sanitizeParam(firstQueryValue(query.role), MAX_LEN.role);
  const modul = sanitizeParam(firstQueryValue(query.modul), MAX_LEN.modul);

  const lines: string[] = [
    "Assalamu'alaikum Developer SIAKAD Pesantren,",
    'Saya ingin meminta bantuan/konsultasi terkait aplikasi.',
  ];

  const metaLines: string[] = [];
  if (pondok) metaLines.push(`- Pondok: ${pondok}`);
  if (role) metaLines.push(`- Peran: ${role}`);
  if (modul) metaLines.push(`- Modul: ${modul}`);

  if (metaLines.length > 0) {
    lines.push('', ...metaLines);
  }
  lines.push('', 'Terima kasih.');

  const text = encodeURIComponent(lines.join('\n'));
  const targetUrl = `https://wa.me/${waNumber}?text=${text}`;

  sendRedirect(res, targetUrl);
}
