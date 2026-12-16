// Verified binary GZIP (.tar.gz) downloader for Goshawk OS archives.
// Prevents auth-proxied preview iframes or reverse proxies from saving an HTML
// redirect page or transparently auto-gunzipping a .tar.gz download.

function isGzipMagic(bytes: Uint8Array): boolean {
  return bytes.length >= 20 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

function triggerBlobDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/octet-stream' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function downloadVerifiedTarGz(
  filename: string
): Promise<{ ok: boolean; error?: string }> {
  const safeFilename = filename.endsWith('.tar.gz') ? filename : `${filename}.tar.gz`;
  const slug = safeFilename.replace(/\.tar\.gz$/i, '');
  const cacheBust = Date.now();

  // Attempt 1: Raw binary API without a ".gz" URL suffix (prevents proxy auto-gunzip & works for large archives)
  try {
    const res = await fetch(`/api/archive-raw/${encodeURIComponent(slug)}?t=${cacheBust}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const expectedSize = Number(res.headers.get('X-Archive-Size') || '0');
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const sizeMatches = !expectedSize || bytes.length === expectedSize;
      if (isGzipMagic(bytes) && sizeMatches) {
        triggerBlobDownload(bytes, safeFilename);
        return { ok: true };
      }
    }
  } catch {
    // Fall through to JSON base64 API
  }

  // Attempt 2: JSON base64 API (100% immune to binary stream interception & auto-gunzip)
  try {
    const res = await fetch(`/api/archive-bundle/${encodeURIComponent(slug)}?t=${cacheBust}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { base64?: string; size?: number };
      if (typeof data?.base64 === 'string' && data.base64.length > 0) {
        const bytes = decodeBase64ToBytes(data.base64);
        const sizeMatches = !data.size || bytes.length === data.size;
        if (isGzipMagic(bytes) && sizeMatches) {
          triggerBlobDownload(bytes, safeFilename);
          return { ok: true };
        }
      }
    }
  } catch {
    // Fall through to direct /download binary fetch
  }

  // Attempt 3: Direct /download binary fetch with GZIP magic verification
  try {
    const res = await fetch(`/download/${encodeURIComponent(safeFilename)}?t=${cacheBust}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (isGzipMagic(bytes)) {
        triggerBlobDownload(bytes, safeFilename);
        return { ok: true };
      }
    }
  } catch {
    // Fall through to error message
  }

  return {
    ok: false,
    error: `Could not fetch a verified gzip archive for ${safeFilename}. Please refresh the page and try again.`,
  };
}
