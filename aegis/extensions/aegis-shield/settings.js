document.addEventListener('DOMContentLoaded', () => {
  const navButtons = Array.from(document.querySelectorAll('.nav-item'));
  const panels = Array.from(document.querySelectorAll('.panel'));
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function activateSection(id) {
    const valid = ['privacy', 'search', 'appearance', 'advanced', 'about'].includes(id) ? id : 'privacy';
    navButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.section === valid));
    panels.forEach((p) => p.classList.toggle('active', p.id === `sec-${valid}`));
    document.title = valid === 'about' ? 'About Aegis — Aegis Browser' : 'Settings — Aegis Browser';
    if (window.location.hash !== `#${valid}`) {
      history.replaceState(null, '', `#${valid}`);
    }
  }

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => activateSection(btn.dataset.section));
  });

  window.addEventListener('hashchange', () => {
    const target = window.location.hash.replace(/^#/, '');
    if (target) activateSection(target);
  });

  const initialHash = window.location.hash.replace(/^#/, '');
  activateSection(initialHash || 'privacy');

  // Populate dynamic Aegis engine & OS metadata on About Aegis
  const ua = navigator.userAgent || '';
  const engineMatch = ua.match(/Chrom(?:e|ium)\/([\d.]+)/);
  const engineEl = document.getElementById('about-engine');
  if (engineEl) {
    engineEl.textContent = engineMatch
      ? `Aegis Core ${engineMatch[1]} (Zero-Telemetry Hardened)`
      : 'Aegis Core (Zero-Telemetry Hardened)';
  }
  const platEl = document.getElementById('about-platform');
  if (platEl) {
    platEl.textContent = navigator.platform || 'Linux x86_64';
  }

  // Bind privacy & integration settings
  const optTrackers = document.getElementById('set-trackers');
  const optParams = document.getElementById('set-params');
  const optGpc = document.getElementById('set-gpc');
  const optFp = document.getElementById('set-fp');
  const optIntercept = document.getElementById('set-intercept');
  const totalBlockedEl = document.getElementById('stat-total-blocked');
  const bypassListEl = document.getElementById('bypass-list');
  const bypassForm = document.getElementById('bypass-form');
  const bypassInput = document.getElementById('bypass-input');
  const defaultEngineSel = document.getElementById('default-engine');
  const searchStatusEl = document.getElementById('search-status');

  function renderBypassList(domains) {
    if (!bypassListEl) return;
    bypassListEl.innerHTML = '';
    const list = Array.isArray(domains) ? domains : [];
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'domain-empty';
      li.textContent = 'No bypassed domains. Aegis Shield is active across all websites.';
      bypassListEl.appendChild(li);
      return;
    }
    list.forEach((host) => {
      const li = document.createElement('li');
      li.className = 'domain-item';
      const span = document.createElement('span');
      span.textContent = host;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'domain-rm';
      btn.textContent = 'Remove';
      btn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ type: 'TOGGLE_SITE_BYPASS', host }, (res) => {
          if (res?.ok) {
            renderBypassList(res.bypassedDomains);
            showToast(`Re-enabled Aegis Shield for ${host}`);
          }
        });
      });
      li.append(span, btn);
      bypassListEl.appendChild(li);
    });
  }

  const hasExtApi = typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage);

  function loadAllState() {
    if (!hasExtApi) {
      renderBypassList([]);
      return;
    }
    chrome.runtime.sendMessage({ type: 'GET_STATE' }, (res) => {
      if (!res || !res.ok) return;
      const s = res.settings || {};
      if (totalBlockedEl) totalBlockedEl.textContent = Number(s.totalBlocked || 0).toLocaleString();
      if (optTrackers) optTrackers.checked = s.trackersEnabled !== false;
      if (optParams) optParams.checked = s.paramsEnabled !== false;
      if (optGpc) optGpc.checked = s.gpcEnabled !== false;
      if (optFp) optFp.checked = s.fingerprintGuard !== false;
      if (optIntercept) optIntercept.checked = s.interceptSettings !== false;
      renderBypassList(s.bypassedDomains || []);
      if (defaultEngineSel && s.searchEngine) {
        defaultEngineSel.value = s.searchEngine;
      }
    });
  }

  loadAllState();

  function bindSettingToggle(el, key, label) {
    if (!el) return;
    el.addEventListener('change', () => {
      if (!hasExtApi) {
        showToast(`${label} ${el.checked ? 'enabled' : 'disabled'}`);
        return;
      }
      chrome.runtime.sendMessage({ type: 'SET_SETTING', key, value: el.checked }, () => {
        showToast(`${label} ${el.checked ? 'enabled' : 'disabled'}`);
      });
    });
  }

  bindSettingToggle(optTrackers, 'trackersEnabled', 'Native Tracker Blocker');
  bindSettingToggle(optParams, 'paramsEnabled', 'URL Parameter Stripper');
  bindSettingToggle(optGpc, 'gpcEnabled', 'Global Privacy Control');
  bindSettingToggle(optFp, 'fingerprintGuard', 'Fingerprint Guard');
  bindSettingToggle(optIntercept, 'interceptSettings', 'Aegis Settings Routing');

  if (bypassForm && bypassInput) {
    bypassForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      let host = bypassInput.value.trim().toLowerCase();
      host = host.replace(/^https?:\/\//, '').split('/')[0].trim();
      if (!host || !host.includes('.')) {
        showToast('Enter a valid domain like example.com');
        return;
      }
      if (!hasExtApi) {
        showToast('Open chrome://extensions to manage unpacked Shield permissions');
        return;
      }
      chrome.runtime.sendMessage({ type: 'ADD_SITE_BYPASS', host }, (res) => {
        if (res?.ok) {
          bypassInput.value = '';
          renderBypassList(res.bypassedDomains);
          showToast(`Added ${host} to Compatibility Mode`);
        }
      });
    });
  }

  // Clear browsing data
  const burnExecBtn = document.getElementById('burn-execute');
  const burnRange = document.getElementById('burn-range');
  const burnStatus = document.getElementById('burn-status');
  if (burnExecBtn) {
    burnExecBtn.addEventListener('click', () => {
      if (!hasExtApi) {
        if (burnStatus) burnStatus.textContent = 'Press Ctrl+Shift+Delete to clear browsing data.';
        return;
      }
      const now = Date.now();
      const rangeMap = {
        hour: now - 3600 * 1000,
        day: now - 24 * 3600 * 1000,
        week: now - 7 * 24 * 3600 * 1000,
        all: 0,
      };
      const since = rangeMap[burnRange?.value || 'all'] ?? 0;
      const dataTypes = {
        cache: Boolean(document.getElementById('burn-cache')?.checked),
        cookies: Boolean(document.getElementById('burn-cookies')?.checked),
        indexedDB: Boolean(document.getElementById('burn-storage')?.checked),
        localStorage: Boolean(document.getElementById('burn-storage')?.checked),
        serviceWorkers: Boolean(document.getElementById('burn-storage')?.checked),
        history: Boolean(document.getElementById('burn-history')?.checked),
        downloads: Boolean(document.getElementById('burn-downloads')?.checked),
      };
      chrome.runtime.sendMessage({ type: 'BURN_ALL_DATA', since, dataTypes }, (res) => {
        if (res?.ok) {
          if (burnStatus) burnStatus.textContent = 'Selected browsing data cleared from Aegis profile.';
          showToast('Browsing data cleared');
        } else {
          if (burnStatus) burnStatus.textContent = 'Unable to clear selected data.';
        }
      });
    });
  }

  // Default search engine sync
  if (defaultEngineSel) {
    const fallbackEngine = localStorage.getItem('aegis_ntp_engine_v2');
    if (fallbackEngine) defaultEngineSel.value = fallbackEngine;
    defaultEngineSel.addEventListener('change', () => {
      const val = defaultEngineSel.value;
      localStorage.setItem('aegis_ntp_engine_v2', val);
      if (hasExtApi) {
        chrome.runtime.sendMessage({ type: 'SET_SETTING', key: 'searchEngine', value: val }, () => {
          if (searchStatusEl) searchStatusEl.textContent = 'Default New Tab search engine saved.';
          showToast('Search engine updated');
        });
      } else {
        if (searchStatusEl) searchStatusEl.textContent = 'Default New Tab search engine saved.';
        showToast('Search engine updated');
      }
    });
  }

  // New Tab shortcuts actions
  document.getElementById('open-newtab-btn')?.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
      chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html') });
    } else {
      window.location.href = 'newtab.html';
    }
  });

  document.getElementById('reset-dials-btn')?.addEventListener('click', () => {
    localStorage.removeItem('aegis_ntp_shortcuts_v2');
    showToast('New Tab shortcuts reset to defaults');
  });

  // Engine shortcut links
  document.querySelectorAll('.engine-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetUrl = btn.getAttribute('data-url');
      if (!targetUrl) return;
      if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
        chrome.tabs.create({ url: targetUrl });
      } else {
        window.open(targetUrl, '_blank');
      }
    });
  });

  // Open raw Chromium engine settings once
  document.getElementById('open-raw-settings')?.addEventListener('click', () => {
    if (hasExtApi) {
      chrome.runtime.sendMessage({ type: 'OPEN_RAW_ENGINE_SETTINGS' });
    } else {
      showToast('Open chrome://settings in the address bar');
    }
  });
});
