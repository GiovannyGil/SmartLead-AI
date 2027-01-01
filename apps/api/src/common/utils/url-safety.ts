import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

export interface SafeUrlOptions {
  allowLoopback?: boolean;
  allowedOrigins?: string[];
  allowedHosts?: string[];
}

function isPrivateIpv4(ip: string): boolean {
  const octets = ip.split('.').map((part) => Number(part));
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part))) {
    return true;
  }
  const [a, b] = octets as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && octets[2] === 100) return true;
  if (a === 203 && b === 0 && octets[2] === 113) return true;
  if (a >= 224) return true;
  return false;
}

function isLoopbackIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    return ip.startsWith('127.');
  }
  return ip === '::1' || ip === '0:0:0:0:0:0:0:1';
}

export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    return isPrivateIpv4(ip);
  }
  if (version === 6) {
    const lower = ip.toLowerCase().split('%')[0] ?? ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true;
    }
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('ff')) return true;
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice('::ffff:'.length);
      if (isIP(mapped) === 4) {
        return isPrivateIpv4(mapped);
      }
    }
    if (lower.startsWith('2001:db8:')) return true;
    return false;
  }
  // No es una IP valida: no se puede verificar.
  return true;
}

/**
 * Valida que una URL sea http(s), no tenga credenciales embebidas y que
 * TODOS sus registros DNS resuelvan a direcciones publicas (proteccion SSRF).
 */
export async function assertSafeHttpUrl(
  rawUrl: string,
  options: SafeUrlOptions = {},
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeUrlError('URL invalida');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UnsafeUrlError('Solo se permiten URLs http y https');
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError('La URL no puede incluir credenciales');
  }
  if (options.allowedOrigins && options.allowedOrigins.length > 0) {
    if (!options.allowedOrigins.includes(url.origin)) {
      throw new UnsafeUrlError('Origen no permitido por la configuracion');
    }
  }
  if (options.allowedHosts && options.allowedHosts.length > 0) {
    const host = url.hostname.toLowerCase();
    if (
      !options.allowedHosts.some(
        (allowed) =>
          host === allowed.toLowerCase() ||
          host.endsWith(`.${allowed.toLowerCase()}`),
      )
    ) {
      throw new UnsafeUrlError('Dominio no permitido');
    }
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (hostname === 'localhost') {
    if (!options.allowLoopback) {
      throw new UnsafeUrlError('Destino local no permitido');
    }
    return url;
  }
  if (isIP(hostname)) {
    if (isLoopbackIp(hostname) && options.allowLoopback) {
      return url;
    }
    if (isPrivateAddress(hostname)) {
      throw new UnsafeUrlError('Direccion IP privada o reservada no permitida');
    }
    return url;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new UnsafeUrlError('No se pudo resolver el dominio');
  }
  if (records.length === 0) {
    throw new UnsafeUrlError('El dominio no tiene direcciones DNS');
  }
  for (const record of records) {
    if (isLoopbackIp(record.address) && options.allowLoopback) {
      continue;
    }
    if (isPrivateAddress(record.address)) {
      throw new UnsafeUrlError('El dominio resuelve a una direccion privada');
    }
  }
  return url;
}

export interface SafeFetchOptions extends SafeUrlOptions {
  timeoutMs?: number;
  maxRedirects?: number;
  headers?: Record<string, string>;
}

export class SafeFetchError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'SafeFetchError';
    this.status = status;
  }
}

/** fetch con validacion SSRF en cada salto y sin seguir redirecciones ciegamente. */
export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<{ response: Response; finalUrl: string }> {
  let current = rawUrl;
  const maxRedirects = options.maxRedirects ?? 3;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const safeUrl = await assertSafeHttpUrl(current, options);
    let response: Response;
    try {
      response = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'user-agent': 'SmartLeadAI/0.2 (contacto configurado en la instalacion)',
          accept: 'application/json,text/html;q=0.9,*/*;q=0.5',
          ...options.headers,
        },
        signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new SafeFetchError('Tiempo de espera agotado');
      }
      throw new SafeFetchError('No se pudo conectar con el destino');
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new SafeFetchError(`Redireccion sin destino (HTTP ${response.status})`);
      }
      if (hop === maxRedirects) {
        throw new SafeFetchError('Demasiadas redirecciones');
      }
      current = new URL(location, safeUrl).toString();
      continue;
    }
    return { response, finalUrl: safeUrl.toString() };
  }
  throw new SafeFetchError('Demasiadas redirecciones');
}

export async function readResponseTextLimited(
  response: Response,
  maxBytes = 2_000_000,
): Promise<string> {
  const contentLength = response.headers.get('content-length');
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new SafeFetchError('La respuesta excede el tamano maximo permitido');
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > maxBytes) {
    throw new SafeFetchError('La respuesta excede el tamano maximo permitido');
  }
  return new TextDecoder().decode(buffer);
}
