import { normalizeText } from './normalization';

/** Genera un slug URL-safe en minusculas a partir de un texto. */
export function slugifyText(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
