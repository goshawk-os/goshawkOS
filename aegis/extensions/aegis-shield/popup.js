document.addEventListener('DOMContentLoaded', () => {
  const hostEl = document.getElementById('site-host');
  const siteBtn = document.getElementById('site-toggle');
  const tabBlockedEl = document.getElementById('tab-blocked');
  const totalBlockedEl = document.getElementById('total-blocked');
  const optTrackers = document.getElementById('opt-trackers');
  const optParams = document.getElementById('opt-params');
  const optGpc = document.getElementById('opt-gpc');
  const optFp = document.getElementById('opt-fp');
  const burnBtn = document.getElementById('burn-btn');
  const statusEl = document.getElementById('status-msg');

  let activeHost = '';
  let activeTabId = -1;
  let activeUrl = '';

  function renderSiteToggle(bypassed) {
    if (!activeHost) {
      siteBtn.textContent = 'System Page';
      siteBtn.disabled = true;
      siteBtn.classList.remove('off');
      burnBtn.disabled = true;
      return;
    }
    siteBtn.disabled = false;
    burnBtn.disabled = false;
    if (bypassed) {
      siteBtn.textContent = 'Compat Mode';
      siteBtn.classList.add('off');
    } else {
      siteBtn.textContent = 'Shields On';
      siteBtn.classList.remove('off');
    }
  }

  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (res) => {
    if (!res || !res.ok) return;
    activeHost = res.host || '';
    activeTabId = res.tabId;
    activeUrl = res.tabUrl || '';
    hostEl.textContent = activeHost || 'Internal Aegis page';
    tabBlockedEl.textContent = String(res.tabBlocked || 0);
    totalBlockedEl.textContent = String(res.settings?.totalBlocked || 0);

    optTrackers.checked = Boolean(res.settings?.trackersEnabled);
    optParams.checked = Boolean(res.settings?.paramsEnabled);
    optGpc.checked = Boolean(res.settings?.gpcEnabled);
    optFp.checked = Boolean(res.settings?.fingerprintGuard);
    renderSiteToggle(Boolean(res.bypassed));
  });

  function bindToggle(el, key) {
    el.addEventListener('change', () => {
      chrome.runtime.sendMessage({ type: 'SET_SETTING', key, value: el.checked }, () => {
        statusEl.textContent = 'Protection settings updated';
        setTimeout(() => (statusEl.textContent = ''), 1800);
      });
    });
  }

  bindToggle(optTrackers, 'trackersEnabled');
  bindToggle(optParams, 'paramsEnabled');
  bindToggle(optGpc, 'gpcEnabled');
  bindToggle(optFp, 'fingerprintGuard');

  siteBtn.addEventListener('click', () => {
    if (!activeHost) return;
    chrome.runtime.sendMessage({ type: 'TOGGLE_SITE_BYPASS', host: activeHost, tabId: activeTabId }, (res) => {
      if (!res || !res.ok) return;
      renderSiteToggle(Boolean(res.bypassed));
      statusEl.textContent = res.bypassed
        ? `Compatibility Mode enabled for ${activeHost}`
        : `Aegis Shield re-enabled for ${activeHost}`;
    });
  });

  burnBtn.addEventListener('click', () => {
    if (!activeUrl) return;
    chrome.runtime.sendMessage({ type: 'BURN_SITE_DATA', url: activeUrl, tabId: activeTabId }, (res) => {
      if (res && res.ok) {
        statusEl.textContent = `Cleared cookies & storage for ${activeHost}`;
      }
    });
  });

  document.getElementById('open-settings')?.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') });
  });

  document.getElementById('open-about')?.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('settings.html#about') });
  });
});
