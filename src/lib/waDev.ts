export interface WaDevParams {
  pondok?: string;
  role?: string;
  modul?: string;
}

function trimSafe(value: string | undefined, maxLen: number): string {
  if (!value) return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Builds a relative redirect path to the Vercel serverless function /api/wa-dev.
 * No phone number is ever embedded in client code.
 */
export function buildWaDevHref(params: WaDevParams = {}): string {
  const sp = new URLSearchParams();
  const pondok = trimSafe(params.pondok, 60);
  const role = trimSafe(params.role, 40);
  const modul = trimSafe(params.modul, 40);

  if (pondok) sp.set('pondok', pondok);
  if (role) sp.set('role', role);
  if (modul) sp.set('modul', modul);

  const qs = sp.toString();
  return qs ? `/api/wa-dev?${qs}` : '/api/wa-dev';
}
