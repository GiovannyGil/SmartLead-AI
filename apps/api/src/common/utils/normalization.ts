import { createHash } from 'node:crypto';

const NAME_SUFFIXES =
  /\b(s\.?a\.?s\.?|s\.?a\.?|ltda\.?|limitada|cia\.?\s*ltda\.?|e\.?u\.?|inc\.?|llc)\b/gi;

const ADDRESS_ABBREVIATIONS: Array<[RegExp, string]> = [
  [/\bcra\b/g, 'carrera'],
  [/\bcr\b/g, 'carrera'],
  [/\bcll\b/g, 'calle'],
  [/\bcl\b/g, 'calle'],
  [/\bav\b/g, 'avenida'],
  [/\bavda\b/g, 'avenida'],
  [/\bno\b/g, 'numero'],
  [/\bnro\b/g, 'numero'],
  [/\bnum\b/g, 'numero'],
  [/#/g, ' numero '],
];

/** Minusculas, sin acentos y sin espacios repetidos. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normaliza el nombre comercial para comparacion, conservando palabras distintivas. */
export function normalizeBusinessName(name: string): string {
  return normalizeText(name)
    .replace(NAME_SUFFIXES, ' ')
    .replace(/[^a-z0-9\s&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normaliza telefonos colombianos a E.164 cuando es posible. */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }
  const trimmed = phone.trim();
  if (!trimmed) {
    return null;
  }
  let digits = trimmed.replace(/[^\d+]/g, '');
  if (digits.startsWith('00')) {
    digits = `+${digits.slice(2)}`;
  }
  const hasPlus = digits.startsWith('+');
  const onlyDigits = digits.replace(/\D/g, '');
  if (!onlyDigits) {
    return null;
  }
  if (hasPlus) {
    return `+${onlyDigits}`;
  }
  if (onlyDigits.startsWith('57') && onlyDigits.length === 12) {
    return `+${onlyDigits}`;
  }
  if (onlyDigits.length === 10) {
    return `+57${onlyDigits}`;
  }
  if (onlyDigits.length === 7) {
    return `+57${onlyDigits}`;
  }
  return `+${onlyDigits}`;
}

/** Extrae un dominio normalizado (sin www, en minusculas) o null si no es valido. */
export function normalizeDomain(
  input: string | null | undefined,
): string | null {
  if (!input) {
    return null;
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    const withoutWww = host.startsWith('www.') ? host.slice(4) : host;
    return withoutWww.includes('.') ? withoutWww : null;
  } catch {
    return null;
  }
}

export function normalizeWebsite(input: string | null | undefined): string | null {
  const domain = normalizeDomain(input);
  return domain ? `https://${domain}` : null;
}

export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email) {
    return null;
  }
  const normalized = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}

export function extractEmailDomain(email: string | null | undefined): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return null;
  }
  return normalized.slice(normalized.indexOf('@') + 1);
}

export function normalizeAddress(address: string | null | undefined): string | null {
  if (!address) {
    return null;
  }
  let normalized = normalizeText(address)
    .replace(/[.,;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [pattern, replacement] of ADDRESS_ABBREVIATIONS) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized.replace(/\s+/g, ' ').trim() || null;
}

export function tokenize(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }
  return Array.from(
    new Set(
      normalizeText(value)
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length > 1),
    ),
  );
}

/** Similitud Jaccard entre conjuntos de tokens (0 a 1). */
export function tokenSimilarity(
  left: string | null | undefined,
  right: string | null | undefined,
): number {
  const a = tokenize(left);
  const b = tokenize(right);
  if (a.length === 0 || b.length === 0) {
    return 0;
  }
  const setB = new Set(b);
  const intersection = a.filter((token) => setB.has(token)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

export function fingerprintBusiness(name: string, city?: string | null): string {
  const normalizedName = normalizeBusinessName(name);
  const normalizedCity = city ? normalizeText(city) : '';
  return createHash('sha256')
    .update(`${normalizedName}|${normalizedCity}`)
    .digest('hex')
    .slice(0, 32);
}

/** Normaliza el valor de una exclusion comercial segun su tipo. */
export function normalizeSuppressionValue(
  type: string,
  value: string,
): string {
  switch (type) {
    case 'EMAIL':
      return normalizeEmail(value) ?? value.trim().toLowerCase();
    case 'DOMAIN':
      return normalizeDomain(value) ?? value.trim().toLowerCase().replace(/^www\./, '');
    case 'PHONE':
      return normalizePhone(value) ?? value.replace(/\D/g, '');
    default:
      return value.trim();
  }
}
