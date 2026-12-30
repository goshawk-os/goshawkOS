import express from 'express';
import crypto from 'crypto';
import { requireGoshawkAdmin } from './goshawkAuth';

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
}

export function getConfiguredR2PublicBase(): string {
  return (
    process.env.GOSHAWK_R2_BASE ||
    process.env.CLOUDFLARE_R2_PUBLIC_BASE_URL ||
    process.env.R2_PUBLIC_BASE_URL ||
    process.env.CF_R2_PUBLIC_BASE_URL ||
    process.env.APEXOS_R2_BASE ||
    'https://pub-6df4f2807a8a40499f47ad853a2a5565.r2.dev'
  )
    .trim()
    .replace(/\/+$/, '');
}

function getR2Config(): R2Config | null {
  const accountId = (
    process.env.CLOUDFLARE_R2_ACCOUNT_ID ||
    process.env.R2_ACCOUNT_ID ||
    process.env.CF_R2_ACCOUNT_ID ||
    ''
  ).trim();
  const accessKeyId = (
    process.env.CLOUDFLARE_R2_ACCESS_KEY_ID ||
    process.env.R2_ACCESS_KEY_ID ||
    process.env.CF_R2_ACCESS_KEY_ID ||
    ''
  ).trim();
  const secretAccessKey = (
    process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY ||
    process.env.R2_SECRET_ACCESS_KEY ||
    process.env.CF_R2_SECRET_ACCESS_KEY ||
    ''
  ).trim();
  const bucket = (
    process.env.CLOUDFLARE_R2_BUCKET ||
    process.env.CLOUDFLARE_R2_BUCKET_NAME ||
    process.env.R2_BUCKET ||
    process.env.R2_BUCKET_NAME ||
    process.env.CF_R2_BUCKET ||
    'kestrel'
  ).trim();
  const publicBaseUrl = getConfiguredR2PublicBase();

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodePath(key: string): string {
  return key
    .split('/')
    .map((seg) => encodeRfc3986(seg))
    .join('/');
}

function formatAmzDates(date = new Date()): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function deriveSigningKey(secretAccessKey: string, dateStamp: string, region = 'auto'): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  return hmacSha256(kService, 'aws4_request');
}

function signR2Request(params: {
  cfg: R2Config;
  method: string;
  key?: string;
  query?: Record<string, string>;
  body?: string;
  contentType?: string;
}): { url: string; headers: Record<string, string> } {
  const { cfg, method, key = '', query = {}, body = '', contentType } = params;
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = key ? `/${encodeRfc3986(cfg.bucket)}/${encodePath(key)}` : `/${encodeRfc3986(cfg.bucket)}`;
  const { amzDate, dateStamp } = formatAmzDates();
  const payloadHash = sha256Hex(body);

  const sortedQueryKeys = Object.keys(query).sort();
  const canonicalQuery = sortedQueryKeys
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(query[k])}`)
    .join('&');

  const headerMap: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) {
    headerMap['content-type'] = contentType;
  }

  const signedHeaderKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = signedHeaderKeys.map((k) => `${k}:${headerMap[k]}\n`).join('');
  const signedHeaders = signedHeaderKeys.join(';');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, 'auto');
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(stringToSign, 'utf8')
    .digest('hex');

  const authHeader = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `https://${host}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`;

  const outHeaders: Record<string, string> = {
    Authorization: authHeader,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) outHeaders['Content-Type'] = contentType;
  return { url, headers: outHeaders };
}

function createPresignedR2Url(params: {
  cfg: R2Config;
  method: 'PUT' | 'GET';
  key: string;
  expiresSec?: number;
  extraQuery?: Record<string, string>;
}): string {
  const { cfg, method, key, expiresSec = 3600, extraQuery = {} } = params;
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeRfc3986(cfg.bucket)}/${encodePath(key)}`;
  const { amzDate, dateStamp } = formatAmzDates();
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const queryParams: Record<string, string> = {
    ...extraQuery,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${cfg.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresSec),
    'X-Amz-SignedHeaders': 'host',
  };

  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, 'auto');
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(stringToSign, 'utf8')
    .digest('hex');

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function sanitizeObjectKey(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._/-]/g, '-')
    .slice(0, 240);
}

interface R2ObjectEntry {
  key: string;
  size: number;
  lastModified: string;
}

const publicUrlProbeCache = new Map<string, { status: 'ok' | 'not_found' | 'unreachable'; checkedAt: number }>();
let r2ObjectListCache: { bucket: string; objects: R2ObjectEntry[]; fetchedAt: number } | null = null;

async function probePublicUrl(url: string): Promise<'ok' | 'not_found' | 'unreachable'> {
  const now = Date.now();
  const cached = publicUrlProbeCache.get(url);
  if (cached && now - cached.checkedAt < 120_000) {
    return cached.status;
  }
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(3500),
    });
    const status: 'ok' | 'not_found' | 'unreachable' = res.ok
      ? 'ok'
      : res.status === 404 || res.status === 410
        ? 'not_found'
        : 'unreachable';
    publicUrlProbeCache.set(url, { status, checkedAt: now });
    return status;
  } catch {
    publicUrlProbeCache.set(url, { status: 'unreachable', checkedAt: now });
    return 'unreachable';
  }
}

async function isPublicUrlReachable(url: string): Promise<boolean> {
  return (await probePublicUrl(url)) === 'ok';
}

async function listR2ObjectsCached(cfg: R2Config, force = false): Promise<R2ObjectEntry[]> {
  const now = Date.now();
  if (!force && r2ObjectListCache && r2ObjectListCache.bucket === cfg.bucket && now - r2ObjectListCache.fetchedAt < 120_000) {
    return r2ObjectListCache.objects;
  }
  const signed = signR2Request({
    cfg,
    method: 'GET',
    query: { 'list-type': '2', 'max-keys': '200' },
  });
  const r = await fetch(signed.url, { headers: signed.headers, signal: AbortSignal.timeout(6000) });
  if (!r.ok) {
    return r2ObjectListCache?.objects || [];
  }
  const xml = await r.text();
  const objects: R2ObjectEntry[] = [];
  const blockRe = /<Contents>([\s\S]*?)<\/Contents>/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(xml)) !== null) {
    const block = m[1];
    const key = (block.match(/<Key>([\s\S]*?)<\/Key>/)?.[1] || '').trim();
    const size = Number(block.match(/<Size>(\d+)<\/Size>/)?.[1] || 0);
    const lastModified = (block.match(/<LastModified>([\s\S]*?)<\/LastModified>/)?.[1] || '').trim();
    if (key) {
      objects.push({ key, size, lastModified });
    }
  }
  r2ObjectListCache = { bucket: cfg.bucket, objects, fetchedAt: now };
  return objects;
}

function pickBestR2Object(
  objects: R2ObjectEntry[],
  preferredKey: string,
  kind: 'iso' | 'torrent' | 'sha256'
): R2ObjectEntry | null {
  if (!objects.length) return null;
  const prefLower = preferredKey.toLowerCase();
  const exact = objects.find((o) => o.key.toLowerCase() === prefLower);
  if (exact) return exact;

  const suffix = kind === 'iso' ? '.iso' : kind === 'torrent' ? '.torrent' : '.sha256';
  const matching = objects.filter((o) => o.key.toLowerCase().endsWith(suffix));
  if (!matching.length) return null;

  // Prefer Goshawk-named files first, then newest by lastModified
  matching.sort((a, b) => {
    const aG = a.key.toLowerCase().includes('goshawk') ? 1 : 0;
    const bG = b.key.toLowerCase().includes('goshawk') ? 1 : 0;
    if (aG !== bG) return bG - aG;
    return Date.parse(b.lastModified || '0') - Date.parse(a.lastModified || '0');
  });
  return matching[0];
}

export interface ResolvedGoshawkDownload {
  url: string;
  filename: string;
  mirrorHost: string;
  viaPresigned: boolean;
}

export async function resolveGoshawkR2Download(
  preferredKey: string,
  kind: 'iso' | 'torrent' | 'sha256',
  fallbackPublicBase: string
): Promise<ResolvedGoshawkDownload | null> {
  const cleanBase = fallbackPublicBase.trim().replace(/\/+$/, '');
  const directUrl = `${cleanBase}/${encodePath(preferredKey)}`;

  let mirrorHost = 'Cloudflare R2 Global Edge';
  try {
    if (cleanBase) mirrorHost = new URL(cleanBase).host;
  } catch {}

  // 1. Probe the configured public CDN/R2 custom domain
  const probeStatus = cleanBase ? await probePublicUrl(directUrl) : 'not_found';
  if (probeStatus === 'ok') {
    return {
      url: directUrl,
      filename: preferredKey,
      mirrorHost,
      viaPresigned: false,
    };
  }

  // 2. Fallback: generate a direct 2-hour Cloudflare R2 presigned GET URL using server R2 credentials
  const cfg = getR2Config();
  if (!cfg) {
    // If the server-side HEAD probe was merely blocked by sandbox egress or Cloudflare WAF/timeout
    // (not an explicit 404), let the visitor's own browser follow the direct R2 public URL.
    if (cleanBase && probeStatus === 'unreachable') {
      return {
        url: directUrl,
        filename: preferredKey,
        mirrorHost,
        viaPresigned: false,
      };
    }
    return null;
  }

  try {
    const objects = await listR2ObjectsCached(cfg);
    const matched = pickBestR2Object(objects, preferredKey, kind);
    if (!matched) {
      return null;
    }

    const baseFilename = matched.key.split('/').pop() || preferredKey;
    if (cleanBase) {
      const matchedPublicUrl = `${cleanBase}/${encodePath(matched.key)}`;
      if (matchedPublicUrl !== directUrl && (await isPublicUrlReachable(matchedPublicUrl))) {
        let host = 'Cloudflare R2 Global Edge';
        try {
          host = new URL(cleanBase).host;
        } catch {}
        return {
          url: matchedPublicUrl,
          filename: baseFilename,
          mirrorHost: host,
          viaPresigned: false,
        };
      }
    }

    const safeFilename = baseFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const extraQuery: Record<string, string> = {
      'response-content-disposition': `attachment; filename="${safeFilename}"`,
    };
    if (kind === 'torrent') {
      extraQuery['response-content-type'] = 'application/x-bittorrent';
    } else if (kind === 'sha256') {
      extraQuery['response-content-type'] = 'text/plain; charset=utf-8';
    }

    const presignedUrl = createPresignedR2Url({
      cfg,
      method: 'GET',
      key: matched.key,
      expiresSec: 7200,
      extraQuery,
    });

    return {
      url: presignedUrl,
      filename: baseFilename,
      mirrorHost: 'Cloudflare R2 Direct',
      viaPresigned: true,
    };
  } catch {
    return null;
  }
}

export function isR2ApiConfigured(): boolean {
  return Boolean(getR2Config());
}

export const goshawkR2Router = express.Router();

goshawkR2Router.get('/status', requireGoshawkAdmin, (_req, res) => {
  const cfg = getR2Config();
  return res.json({
    configured: Boolean(cfg),
    bucket: cfg?.bucket || null,
    publicBaseUrl: cfg?.publicBaseUrl || 'https://pub-6df4f2807a8a40499f47ad853a2a5565.r2.dev',
  });
});

goshawkR2Router.get('/objects', requireGoshawkAdmin, async (_req, res) => {
  try {
    const cfg = getR2Config();
    if (!cfg) {
      return res.status(400).json({
        error:
          'Cloudflare R2 credentials are not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET in .env.',
      });
    }
    const signed = signR2Request({
      cfg,
      method: 'GET',
      query: { 'list-type': '2', 'max-keys': '100' },
    });
    const r = await fetch(signed.url, { headers: signed.headers });
    const xml = await r.text();
    if (!r.ok) {
      return res.status(502).json({ error: `R2 list failed (HTTP ${r.status}).` });
    }
    const objects: Array<{ key: string; size: number; lastModified: string; publicUrl: string }> = [];
    const blockRe = /<Contents>([\s\S]*?)<\/Contents>/g;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(xml)) !== null) {
      const block = m[1];
      const key = (block.match(/<Key>([\s\S]*?)<\/Key>/)?.[1] || '').trim();
      const size = Number(block.match(/<Size>(\d+)<\/Size>/)?.[1] || 0);
      const lastModified = (block.match(/<LastModified>([\s\S]*?)<\/LastModified>/)?.[1] || '').trim();
      if (key) {
        objects.push({
          key,
          size,
          lastModified,
          publicUrl: `${cfg.publicBaseUrl}/${key}`,
        });
      }
    }
    return res.json({ bucket: cfg.bucket, publicBaseUrl: cfg.publicBaseUrl, objects });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unable to list R2 objects.' });
  }
});

goshawkR2Router.post('/presign-put', requireGoshawkAdmin, (req, res) => {
  const cfg = getR2Config();
  if (!cfg) {
    return res.status(400).json({ error: 'Cloudflare R2 is not configured on this server.' });
  }
  const key = sanitizeObjectKey(req.body?.key || req.body?.filename || '');
  if (!key) {
    return res.status(400).json({ error: 'A valid filename or object key is required.' });
  }
  const uploadUrl = createPresignedR2Url({ cfg, method: 'PUT', key, expiresSec: 3600 });
  return res.json({
    key,
    uploadUrl,
    publicUrl: `${cfg.publicBaseUrl}/${key}`,
  });
});

goshawkR2Router.delete('/objects', requireGoshawkAdmin, async (req, res) => {
  try {
    const cfg = getR2Config();
    if (!cfg) {
      return res.status(400).json({ error: 'Cloudflare R2 is not configured on this server.' });
    }
    const key = sanitizeObjectKey(String(req.query.key || req.body?.key || ''));
    if (!key) {
      return res.status(400).json({ error: 'Object key is required.' });
    }
    const signed = signR2Request({ cfg, method: 'DELETE', key });
    const r = await fetch(signed.url, { method: 'DELETE', headers: signed.headers });
    if (!r.ok && r.status !== 204) {
      return res.status(502).json({ error: `R2 delete failed (HTTP ${r.status}).` });
    }
    return res.json({ success: true, key });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unable to delete object.' });
  }
});
