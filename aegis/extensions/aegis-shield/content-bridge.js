// Bridge script (isolated world) -> reads user settings & notifies MAIN world shield synchronously when cached
(function () {
  const host = (location.hostname || '').toLowerCase();
  chrome.storage.local.get({ fingerprintGuard: true, gpcEnabled: true, bypassedDomains: [] }, (res) => {
    const bypassed = Array.isArray(res.bypassedDomains) && res.bypassedDomains.includes(host);
    window.dispatchEvent(
      new CustomEvent('__aegis_shield_config__', {
        detail: {
          fingerprintGuard: Boolean(res.fingerprintGuard) && !bypassed,
          gpcEnabled: Boolean(res.gpcEnabled) && !bypassed,
          bypassed,
        },
      })
    );
  });
})();
