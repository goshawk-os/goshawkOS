// Verified binary GZIP downloader for Raven Media Player (Linux).
// Prevents auth-proxied iframes or proxies from saving an HTML redirect page or
// auto-decompressed stream as a corrupted "raven.tar.gz".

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

export async function downloadVerifiedRavenLinuxTarGz(): Promise<{ ok: boolean; error?: string }> {
  const filename = 'raven.tar.gz';
  const cacheBust = Date.now();

  // Attempt 1: JSON base64 API (100% immune to proxy auto-gunzip & iframe auth HTML redirects)
  try {
    const res = await fetch(`/api/raven-bundle?t=${cacheBust}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { base64?: string };
      if (typeof data?.base64 === 'string' && data.base64.length > 0) {
        const bytes = decodeBase64ToBytes(data.base64);
        if (isGzipMagic(bytes)) {
          triggerBlobDownload(bytes, filename);
          return { ok: true };
        }
      }
    }
  } catch {
    // Fall through to direct binary fetch
  }

  // Attempt 2: direct binary fetch with GZIP magic verification
  try {
    const res = await fetch(`/download/raven.tar.gz?t=${cacheBust}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (isGzipMagic(bytes)) {
        triggerBlobDownload(bytes, filename);
        return { ok: true };
      }
    }
  } catch {
    // Fall through to error message
  }

  return {
    ok: false,
    error:
      'Could not fetch a valid raven.tar.gz archive from this host. Please refresh the page and try again.',
  };
}
