// Verified binary ZIP downloader for Aegis Browser (Windows 10 / 11).
// Prevents browsers inside auth-proxied iframes (or behind stale deploys) from
// silently saving an HTML page as a corrupted "aegis-browser-windows.zip".

function isZipMagic(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 22 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06)
  );
}

function triggerBlobDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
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

export async function downloadVerifiedAegisWindowsZip(): Promise<{ ok: boolean; error?: string }> {
  const filename = 'aegis-browser-windows.zip';
  const cacheBust = Date.now();

  // Attempt 1: direct binary fetch within the current authenticated session
  try {
    const res = await fetch(`/download/aegis-browser-windows.zip?v=3&t=${cacheBust}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (isZipMagic(bytes)) {
        triggerBlobDownload(bytes, filename);
        return { ok: true };
      }
    }
  } catch {
    // Fall through to JSON base64 fallback
  }

  // Attempt 2: JSON base64 API fallback (bypasses any proxy or iframe .zip interception)
  try {
    const res = await fetch(`/api/aegis-windows-bundle?v=3&t=${cacheBust}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { base64?: string };
      if (typeof data?.base64 === 'string' && data.base64.length > 0) {
        const bytes = decodeBase64ToBytes(data.base64);
        if (isZipMagic(bytes)) {
          triggerBlobDownload(bytes, filename);
          return { ok: true };
        }
      }
    }
  } catch {
    // Fall through to error message
  }

  return {
    ok: false,
    error:
      'Could not fetch a valid ZIP from this host. Please refresh the page or re-deploy the latest build before downloading.',
  };
}
