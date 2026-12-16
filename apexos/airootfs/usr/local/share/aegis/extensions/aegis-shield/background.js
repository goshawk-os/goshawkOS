// Aegis Shield MV3 Service Worker — Native C++ DNR controller, per-site compatibility allowlist, live counters & Aegis Settings/About router
const DEFAULT_SETTINGS = {
  trackersEnabled: true,
  paramsEnabled: true,
  gpcEnabled: true,
  fingerprintGuard: true,
  interceptSettings: true,
  searchEngine: 'ddg',
  bypassedDomains: [],
  totalBlocked: 0,
};

const tabCounts = new Map();
let allowRawSettingsUntil = 0;

async function getSettings() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS, ...stored };
}

function normalizeHost(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.hostname.toLowerCase();
  } catch {
    return '';
  }
}

async function maybeRedirectInternalPage(tabId, rawUrl) {
  if (typeof tabId !== 'number' || tabId < 0 || !rawUrl) return;
  const normalized = String(rawUrl).toLowerCase().replace(/\/+$/, '');
  const isAbout =
    normalized === 'chrome://settings/help' ||
    normalized === 'chrome://help' ||
    normalized.startsWith('chrome://settings/help?');
  const isTopSettings =
    normalized === 'chrome://settings' ||
    normalized.startsWith('chrome://settings/?') ||
    normalized.startsWith('chrome://settings?');

  if (!isAbout && !isTopSettings) return;

  const settings = await getSettings();
  if (settings.interceptSettings === false) return;

  if (isAbout) {
    chrome.tabs.update(tabId, { url: chrome.runtime.getURL('settings.html#about') }).catch(() => {});
    return;
  }

  if (isTopSettings && Date.now() > allowRawSettingsUntil) {
    chrome.tabs.update(tabId, { url: chrome.runtime.getURL('settings.html') }).catch(() => {});
  }
}

async function syncStaticRulesets(settings) {
  const enable = [];
  const disable = [];
  (settings.trackersEnabled ? enable : disable).push('aegis_trackers');
  (settings.paramsEnabled ? enable : disable).push('aegis_params');
  (settings.gpcEnabled ? enable : disable).push('aegis_headers');
  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: enable,
      disableRulesetIds: disable,
    });
  } catch {
    // ignore if ruleset unchanged
  }
}

async function syncBypassRules(domains) {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);
  const addRules = (domains || []).slice(0, 200).map((domain, idx) => ({
    id: 50000 + idx,
    priority: 100,
    action: { type: 'allowAllRequests' },
    condition: {
      requestDomains: [domain],
      resourceTypes: ['main_frame', 'sub_frame'],
    },
  }));
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });
}

function updateBadge(tabId, count, bypassed = false) {
  if (typeof tabId !== 'number' || tabId < 0) return;
  if (bypassed) {
    chrome.action.setBadgeText({ tabId, text: 'OFF' }).catch(() => {});
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#475569' }).catch(() => {});
    return;
  }
  const label = count > 99 ? '99+' : count > 0 ? String(count) : '';
  chrome.action.setBadgeText({ tabId, text: label }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#00C8E6' }).catch(() => {});
  chrome.action.setBadgeTextColor?.({ tabId, color: '#05080F' }).catch?.(() => {});
}

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await getSettings();
  await chrome.storage.local.set(settings);
  await syncStaticRulesets(settings);
  await syncBypassRules(settings.bypassedDomains);
});

chrome.runtime.onStartup.addListener(async () => {
  const settings = await getSettings();
  await syncStaticRulesets(settings);
  await syncBypassRules(settings.bypassedDomains);
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(async (info) => {
    if (!info || !info.rule) return;
    if (info.rule.rulesetId !== 'aegis_trackers' && info.rule.rulesetId !== 'aegis_params') return;
    const tabId = info.request?.tabId;
    if (typeof tabId === 'number' && tabId >= 0) {
      const next = (tabCounts.get(tabId) || 0) + 1;
      tabCounts.set(tabId, next);
      updateBadge(tabId, next, false);
    }
    const { totalBlocked } = await chrome.storage.local.get({ totalBlocked: 0 });
    await chrome.storage.local.set({ totalBlocked: (totalBlocked || 0) + 1 });
  });
}

chrome.tabs.onCreated.addListener((tab) => {
  if (tab?.id >= 0) {
    maybeRedirectInternalPage(tab.id, tab.pendingUrl || tab.url);
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url || (changeInfo.status === 'loading' && tab?.url)) {
    maybeRedirectInternalPage(tabId, changeInfo.url || tab?.url);
  }
  if (changeInfo.status === 'loading') {
    tabCounts.set(tabId, 0);
    const settings = await getSettings();
    const host = normalizeHost(tab?.url || '');
    const bypassed = Boolean(host && settings.bypassedDomains.includes(host));
    updateBadge(tabId, 0, bypassed);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabCounts.delete(tabId);
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (!msg || typeof msg !== 'object') {
      sendResponse({ ok: false });
      return;
    }

    if (msg.type === 'GET_STATE') {
      const settings = await getSettings();
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const host = normalizeHost(activeTab?.url || '');
      const tabId = activeTab?.id ?? -1;
      const tabBlocked = tabCounts.get(tabId) || 0;
      const bypassed = Boolean(host && settings.bypassedDomains.includes(host));
      sendResponse({
        ok: true,
        settings,
        host,
        tabId,
        tabUrl: activeTab?.url || '',
        tabBlocked,
        bypassed,
      });
      return;
    }

    if (msg.type === 'SET_SETTING') {
      const settings = await getSettings();
      const updated = { ...settings, [msg.key]: msg.value };
      await chrome.storage.local.set(updated);
      await syncStaticRulesets(updated);
      sendResponse({ ok: true, settings: updated });
      return;
    }

    if (msg.type === 'ADD_SITE_BYPASS') {
      const host = String(msg.host || '').toLowerCase().trim();
      if (!host) {
        sendResponse({ ok: false });
        return;
      }
      const settings = await getSettings();
      const set = new Set(settings.bypassedDomains || []);
      set.add(host);
      const bypassedDomains = Array.from(set);
      await chrome.storage.local.set({ bypassedDomains });
      await syncBypassRules(bypassedDomains);
      sendResponse({ ok: true, bypassedDomains });
      return;
    }

    if (msg.type === 'TOGGLE_SITE_BYPASS') {
      const host = String(msg.host || '').toLowerCase().trim();
      if (!host) {
        sendResponse({ ok: false });
        return;
      }
      const settings = await getSettings();
      const set = new Set(settings.bypassedDomains || []);
      let bypassed = false;
      if (set.has(host)) {
        set.delete(host);
        bypassed = false;
      } else {
        set.add(host);
        bypassed = true;
      }
      const bypassedDomains = Array.from(set);
      await chrome.storage.local.set({ bypassedDomains });
      await syncBypassRules(bypassedDomains);
      if (typeof msg.tabId === 'number' && msg.tabId >= 0) {
        updateBadge(msg.tabId, tabCounts.get(msg.tabId) || 0, bypassed);
        chrome.tabs.reload(msg.tabId).catch(() => {});
      }
      sendResponse({ ok: true, bypassed, bypassedDomains });
      return;
    }

    if (msg.type === 'BURN_SITE_DATA') {
      const url = String(msg.url || '');
      try {
        const origin = new URL(url).origin;
        await chrome.browsingData.remove(
          { origins: [origin] },
          {
            cache: true,
            cookies: true,
            indexedDB: true,
            localStorage: true,
            serviceWorkers: true,
          }
        );
        if (typeof msg.tabId === 'number' && msg.tabId >= 0) {
          chrome.tabs.reload(msg.tabId).catch(() => {});
        }
        sendResponse({ ok: true, origin });
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
      }
      return;
    }

    if (msg.type === 'BURN_ALL_DATA') {
      try {
        const since = typeof msg.since === 'number' ? msg.since : 0;
        const dt = msg.dataTypes || {};
        await chrome.browsingData.remove(
          { since },
          {
            cache: Boolean(dt.cache),
            cookies: Boolean(dt.cookies),
            indexedDB: Boolean(dt.indexedDB),
            localStorage: Boolean(dt.localStorage),
            serviceWorkers: Boolean(dt.serviceWorkers),
            history: Boolean(dt.history),
            downloads: Boolean(dt.downloads),
          }
        );
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
      }
      return;
    }

    if (msg.type === 'OPEN_RAW_ENGINE_SETTINGS') {
      allowRawSettingsUntil = Date.now() + 8000;
      await chrome.tabs.create({ url: 'chrome://settings/' });
      sendResponse({ ok: true });
      return;
    }

    sendResponse({ ok: false });
  })();
  return true;
});
