import {
  ASSET_MAX_LENGTH,
  DEFAULT_FAVICON_URL,
  DEFAULT_NAMA_PONDOK,
  IdentitasPondok,
} from '../types/pesantren';

const STORAGE_KEY = 'maktab_identitas_pondok_v1';

export type AssetSlotKey =
  | 'logoPondokUrl'
  | 'bannerKopUrl'
  | 'ttdPengasuhUrl'
  | 'stempelPondokUrl'
  | 'previewCoverUrl'
  | 'watermarkUrl'
  | 'bgHalaman1Url'
  | 'bgHalaman2Url';

export interface AssetCompressionPreset {
  maxWidth: number;
  maxHeight: number;
  maxLength: number;
  preferTransparent: boolean;
  label: string;
  minPrintWidth?: number;
  minPrintHeight?: number;
}

export const ASSET_PRESETS: Record<AssetSlotKey, AssetCompressionPreset> = {
  logoPondokUrl: {
    maxWidth: 160,
    maxHeight: 160,
    maxLength: ASSET_MAX_LENGTH.logoPondokUrl,
    preferTransparent: true,
    label: 'Logo Utama Pondok',
  },
  bannerKopUrl: {
    maxWidth: 960,
    maxHeight: 220,
    maxLength: ASSET_MAX_LENGTH.bannerKopUrl,
    preferTransparent: false,
    label: 'Banner Kop Surat Raport',
    minPrintWidth: 640,
  },
  ttdPengasuhUrl: {
    maxWidth: 360,
    maxHeight: 160,
    maxLength: ASSET_MAX_LENGTH.ttdPengasuhUrl,
    preferTransparent: true,
    label: 'Tanda Tangan Digital Pengasuh',
  },
  stempelPondokUrl: {
    maxWidth: 240,
    maxHeight: 240,
    maxLength: ASSET_MAX_LENGTH.stempelPondokUrl,
    preferTransparent: true,
    label: 'Stempel Resmi Pondok',
  },
  previewCoverUrl: {
    maxWidth: 640,
    maxHeight: 420,
    maxLength: ASSET_MAX_LENGTH.previewCoverUrl,
    preferTransparent: false,
    label: 'Sampul / Cover Preview Raport',
  },
  watermarkUrl: {
    maxWidth: 360,
    maxHeight: 360,
    maxLength: ASSET_MAX_LENGTH.watermarkUrl,
    preferTransparent: true,
    label: 'Watermark Latar Raport',
  },
  bgHalaman1Url: {
    maxWidth: 840,
    maxHeight: 1188,
    maxLength: ASSET_MAX_LENGTH.bgHalaman1Url,
    preferTransparent: false,
    label: 'Latar / Bingkai Halaman 1',
    minPrintWidth: 600,
    minPrintHeight: 800,
  },
  bgHalaman2Url: {
    maxWidth: 840,
    maxHeight: 1188,
    maxLength: ASSET_MAX_LENGTH.bgHalaman2Url,
    preferTransparent: false,
    label: 'Latar / Bingkai Halaman 2 (Opsional)',
    minPrintWidth: 600,
    minPrintHeight: 800,
  },
};

export function resolveLogoUrl(identitas: IdentitasPondok): string {
  const modern = (identitas.logoPondokUrl || '').trim();
  if (modern) return modern;
  const legacy = (identitas.logoDataUrl || '').trim();
  return legacy;
}

export function validateAssetUrl(raw: string, maxLength = 150000): string | null {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (clean.length > maxLength) {
    return null;
  }
  if (/^https:\/\/.+/i.test(clean)) {
    try {
      const parsed = new URL(clean);
      if (parsed.protocol === 'https:') {
        return clean;
      }
    } catch {
      return null;
    }
  }
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[a-zA-Z0-9+/=]+$/.test(clean)) {
    return clean;
  }
  return null;
}

export function estimateIdentitasBase64Length(identitas: Partial<IdentitasPondok>): number {
  const fields = [
    identitas.logoDataUrl,
    identitas.logoPondokUrl,
    identitas.bannerKopUrl,
    identitas.ttdPengasuhUrl,
    identitas.stempelPondokUrl,
    identitas.previewCoverUrl,
    identitas.watermarkUrl,
    identitas.bgHalaman1Url,
    identitas.bgHalaman2Url,
  ];
  return fields.reduce((sum, val) => {
    const s = (val || '').trim();
    return s.startsWith('data:') ? sum + s.length : sum;
  }, 0);
}

export function getCachedIdentitas(): IdentitasPondok {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<IdentitasPondok>;
      return {
        namaPondok:
          typeof parsed.namaPondok === 'string' && parsed.namaPondok.trim().length >= 2
            ? parsed.namaPondok.trim()
            : DEFAULT_NAMA_PONDOK,
        logoDataUrl:
          typeof parsed.logoDataUrl === 'string' ? parsed.logoDataUrl : '',
        logoPondokUrl:
          typeof parsed.logoPondokUrl === 'string' ? parsed.logoPondokUrl : '',
        alamatPondok:
          typeof parsed.alamatPondok === 'string' ? parsed.alamatPondok : '',
        namaPengasuh:
          typeof parsed.namaPengasuh === 'string' ? parsed.namaPengasuh : '',
      };
    }
  } catch {
    // Ignore storage read failure
  }
  return {
    namaPondok: DEFAULT_NAMA_PONDOK,
    logoDataUrl: '',
  };
}

export function applyWindowBranding(identitas: IdentitasPondok): void {
  const cleanName = identitas.namaPondok.trim() || DEFAULT_NAMA_PONDOK;
  const logo = resolveLogoUrl(identitas);

  if (typeof document !== 'undefined') {
    const isDefaultName = cleanName.toLowerCase() === DEFAULT_NAMA_PONDOK.toLowerCase();
    document.title = isDefaultName
      ? 'SIAKAD Pesantren — Kantor Digital Madrasah'
      : `${cleanName} — SIAKAD Pesantren`;
    let link = document.getElementById('app-favicon') as HTMLLinkElement | null;
    if (!link) {
      link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    }
    if (!link) {
      link = document.createElement('link');
      link.id = 'app-favicon';
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    const pngLink = document.getElementById('app-favicon-png') as HTMLLinkElement | null;
    const appleLink = document.getElementById('app-apple-touch-icon') as HTMLLinkElement | null;
    if (logo) {
      if (logo.startsWith('data:image/svg')) {
        link.type = 'image/svg+xml';
      } else if (logo.startsWith('data:image/webp')) {
        link.type = 'image/webp';
      } else if (logo.startsWith('data:image/jpeg') || logo.startsWith('data:image/jpg')) {
        link.type = 'image/jpeg';
      } else {
        link.type = 'image/png';
      }
      link.href = logo;
      if (pngLink) pngLink.href = logo;
      if (appleLink) appleLink.href = logo;
    } else {
      link.type = 'image/svg+xml';
      link.href = DEFAULT_FAVICON_URL;
      if (pngLink) pngLink.href = '/favicon.png';
      if (appleLink) appleLink.href = '/apple-touch-icon.png';
    }
  }

  try {
    // Cache only lightweight fields in localStorage to avoid exceeding storage quota
    const lightweightLogo = logo.startsWith('data:') && logo.length > 150000 ? '' : logo;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        namaPondok: cleanName,
        logoDataUrl: lightweightLogo,
        logoPondokUrl: lightweightLogo,
        alamatPondok: (identitas.alamatPondok || '').trim(),
        namaPengasuh: (identitas.namaPengasuh || '').trim(),
      })
    );
  } catch {
    // Ignore storage quota failure
  }
}

export async function compressAssetFile(
  file: File,
  preset: AssetCompressionPreset
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar berformat PNG, JPG, WEBP, atau SVG.');
  }

  if (file.type === 'image/svg+xml') {
    if (file.size > 30_000) {
      throw new Error('Ukuran file SVG maksimal 30 KB.');
    }
    const svgData = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Gagal membaca file SVG.'));
        }
      };
      reader.onerror = () => reject(new Error('Gagal membaca file SVG.'));
      reader.readAsDataURL(file);
    });
    if (svgData.length > preset.maxLength) {
      throw new Error(`Ukuran SVG melebihi batas aman untuk ${preset.label}. Gunakan tautan HTTPS.`);
    }
    return svgData;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('File gambar tidak dapat diproses.'));
      el.src = objectUrl;
    });

    const scaleSteps = [1, 0.8, 0.65, 0.5];
    for (const factor of scaleSteps) {
      const targetMaxW = Math.max(64, Math.round(preset.maxWidth * factor));
      const targetMaxH = Math.max(64, Math.round(preset.maxHeight * factor));
      const ratio = Math.min(1, targetMaxW / img.width, targetMaxH / img.height);
      const drawW = Math.max(1, Math.round(img.width * ratio));
      const drawH = Math.max(1, Math.round(img.height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = drawW;
      canvas.height = drawH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Browser tidak mendukung pemrosesan gambar.');
      }

      if (!preset.preferTransparent) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, drawW, drawH);
      } else {
        ctx.clearRect(0, 0, drawW, drawH);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, drawW, drawH);

      const candidates = preset.preferTransparent
        ? [canvas.toDataURL('image/webp', 0.82), canvas.toDataURL('image/png')]
        : [canvas.toDataURL('image/webp', 0.78), canvas.toDataURL('image/jpeg', 0.76)];

      for (const candidate of candidates) {
        if (candidate.length <= preset.maxLength) {
          return candidate;
        }
      }
    }

    throw new Error(
      `Gambar terlalu besar untuk batas aman ${preset.label}. Gunakan gambar lebih sederhana atau tempel tautan URL HTTPS.`
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressLogoFile(file: File): Promise<string> {
  return compressAssetFile(file, ASSET_PRESETS.logoPondokUrl);
}
