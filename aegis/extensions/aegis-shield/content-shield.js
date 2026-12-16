// Aegis Shield MAIN-world Compatibility-Safe Anti-Fingerprinting Guard
// Designed to defeat tracking without breaking banking, logins, WebGL, Figma, or video playback.
(function () {
  'use strict';

  const state = {
    fingerprintGuard: true,
    gpcEnabled: true,
    bypassed: false,
  };

  window.addEventListener('__aegis_shield_config__', (ev) => {
    if (ev && ev.detail) {
      state.fingerprintGuard = Boolean(ev.detail.fingerprintGuard);
      state.gpcEnabled = Boolean(ev.detail.gpcEnabled);
      state.bypassed = Boolean(ev.detail.bypassed);
    }
  });

  // 1. Expose Global Privacy Control (Sec-GPC) & DNT cleanly to JS APIs
  try {
    Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', {
      get: () => (state.gpcEnabled ? true : undefined),
      configurable: true,
    });
  } catch {}

  try {
    Object.defineProperty(Navigator.prototype, 'doNotTrack', {
      get: () => (state.gpcEnabled ? '1' : null),
      configurable: true,
    });
  } catch {}

  // 2. Clamp high-entropy hardware fingerprint vectors to common median values
  try {
    Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', {
      get: () => (state.fingerprintGuard ? 8 : 8),
      configurable: true,
    });
  } catch {}

  try {
    if ('deviceMemory' in Navigator.prototype) {
      Object.defineProperty(Navigator.prototype, 'deviceMemory', {
        get: () => (state.fingerprintGuard ? 8 : 8),
        configurable: true,
      });
    }
  } catch {}

  // 3. Neutralize Battery Status API fingerprinting (returns realistic plugged-in desktop state)
  try {
    if (typeof Navigator.prototype.getBattery === 'function') {
      const origBattery = Navigator.prototype.getBattery;
      Navigator.prototype.getBattery = function () {
        if (!state.fingerprintGuard) return origBattery.apply(this, arguments);
        return Promise.resolve({
          charging: true,
          chargingTime: 0,
          dischargingTime: Infinity,
          level: 1.0,
          addEventListener: () => {},
          removeEventListener: () => {},
        });
      };
    }
  } catch {}

  // 4. Filter cross-origin tracker sendBeacon() pings without breaking same-origin app beacons
  try {
    const TRACKER_BEACON_RE =
      /(google-analytics|googletagmanager|doubleclick|segment\.io|mixpanel|amplitude|hotjar|fullstory|clarity\.ms|sentry\.io|nr-data\.net|datadoghq|bat\.bing\.com|facebook\.com\/tr|connect\.facebook|tiktok\.com\/api\/v2\/monitor|analytics\.tiktok)/i;
    const origBeacon = Navigator.prototype.sendBeacon;
    if (typeof origBeacon === 'function') {
      Navigator.prototype.sendBeacon = function (url, data) {
        if (state.fingerprintGuard && typeof url === 'string' && TRACKER_BEACON_RE.test(url)) {
          return true;
        }
        return origBeacon.apply(this, arguments);
      };
    }
  } catch {}

  // 5. Subtle 1-LSB per-origin session noise on Canvas readback (imperceptible visually, breaks hash tracking)
  try {
    const seedStr = (location.origin || 'aegis') + ':' + String(Math.floor(Date.now() / 86400000));
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) {
      seed = ((seed << 5) - seed + seedStr.charCodeAt(i)) | 0;
    }
    const delta = (Math.abs(seed) % 2) === 0 ? 1 : -1;

    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function () {
      if (state.fingerprintGuard && this.width > 0 && this.height > 0 && this.width * this.height <= 262144) {
        try {
          const ctx = this.getContext('2d');
          if (ctx) {
            const img = ctx.getImageData(0, 0, 1, 1);
            img.data[0] = Math.max(0, Math.min(255, img.data[0] + delta));
            ctx.putImageData(img, 0, 0);
          }
        } catch {}
      }
      return origToDataURL.apply(this, arguments);
    };
  } catch {}
})();
