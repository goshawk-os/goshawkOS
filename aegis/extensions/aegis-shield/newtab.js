const SEARCH_ENGINES = {
  ddg: 'https://duckduckgo.com/?q=',
  startpage: 'https://www.startpage.com/sp/search?query=',
  brave: 'https://search.brave.com/search?q=',
  qwant: 'https://www.qwant.com/?q=',
  kagi: 'https://kagi.com/search?q=',
};

const DEFAULT_SHORTCUTS = [
  { title: 'DuckDuckGo', url: 'https://duckduckgo.com' },
  { title: 'GitHub', url: 'https://github.com' },
  { title: 'Arch Wiki', url: 'https://wiki.archlinux.org' },
  { title: 'Wikipedia', url: 'https://en.wikipedia.org' },
  { title: 'Proton', url: 'https://proton.me' },
];

const STORAGE_KEY_DIALS = 'aegis_ntp_shortcuts_v2';
const STORAGE_KEY_ENGINE = 'aegis_ntp_engine_v2';

function loadShortcuts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DIALS);
    if (!raw) return DEFAULT_SHORTCUTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_SHORTCUTS;
  } catch {
    return DEFAULT_SHORTCUTS;
  }
}

function saveShortcuts(list) {
  try {
    localStorage.setItem(STORAGE_KEY_DIALS, JSON.stringify(list));
  } catch {}
}

function initials(title) {
  const words = String(title || 'AE').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] || 'AE').slice(0, 2).toUpperCase();
}

function updateClock() {
  const now = new Date();
  const clockEl = document.getElementById('ntp-clock');
  const dateEl = document.getElementById('date-line');
  if (clockEl) {
    clockEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (dateEl) {
    dateEl.textContent = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  }
}

function renderDials() {
  const grid = document.getElementById('dial-grid');
  if (!grid) return;
  const list = loadShortcuts();
  grid.innerHTML = '';
  list.forEach((item, idx) => {
    const card = document.createElement('a');
    card.className = 'dial-card';
    card.href = item.url;

    const glyph = document.createElement('span');
    glyph.className = 'dial-glyph';
    glyph.textContent = initials(item.title);

    const title = document.createElement('span');
    title.className = 'dial-title';
    title.textContent = item.title;

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'dial-remove';
    rm.title = 'Remove shortcut';
    rm.textContent = '×';
    rm.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const next = loadShortcuts().filter((_, i) => i !== idx);
      saveShortcuts(next);
      renderDials();
    });

    card.append(glyph, title, rm);
    grid.appendChild(card);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  updateClock();
  setInterval(updateClock, 15000);
  renderDials();

  // Pull real total blocked count & saved default search engine from Aegis Shield storage
  const engineSel = document.getElementById('engine-select');
  const savedEngine = localStorage.getItem(STORAGE_KEY_ENGINE);
  if (savedEngine && SEARCH_ENGINES[savedEngine]) {
    engineSel.value = savedEngine;
  }

  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    chrome.storage.local.get({ totalBlocked: 0, searchEngine: '' }, (res) => {
      const el = document.getElementById('ntp-blocked');
      if (el) {
        const n = Number(res.totalBlocked || 0);
        el.textContent = `${n.toLocaleString()} tracker${n === 1 ? '' : 's'} blocked`;
      }
      if (res.searchEngine && SEARCH_ENGINES[res.searchEngine]) {
        engineSel.value = res.searchEngine;
        localStorage.setItem(STORAGE_KEY_ENGINE, res.searchEngine);
      }
    });
  } else {
    const el = document.getElementById('ntp-blocked');
    if (el) el.textContent = 'Aegis Shield active';
  }

  engineSel.addEventListener('change', () => {
    localStorage.setItem(STORAGE_KEY_ENGINE, engineSel.value);
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.set({ searchEngine: engineSel.value });
    }
  });

  const form = document.getElementById('search-form');
  const input = document.getElementById('search-input');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    const looksLikeUrl = /^(https?:\/\/|localhost[:/]|([a-z0-9-]+\.)+[a-z]{2,}(\/|$))/i.test(q);
    if (looksLikeUrl) {
      window.location.href = /^https?:\/\//i.test(q) ? q : `https://${q}`;
      return;
    }
    const base = SEARCH_ENGINES[engineSel.value] || SEARCH_ENGINES.ddg;
    window.location.href = base + encodeURIComponent(q);
  });

  const dialog = document.getElementById('shortcut-dialog');
  const addBtn = document.getElementById('add-shortcut-btn');
  const cancelBtn = document.getElementById('sc-cancel');
  const scForm = document.getElementById('shortcut-form');
  const scTitle = document.getElementById('sc-title');
  const scUrl = document.getElementById('sc-url');

  addBtn.addEventListener('click', () => {
    scTitle.value = '';
    scUrl.value = '';
    dialog.showModal();
  });

  cancelBtn.addEventListener('click', () => dialog.close());

  scForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const title = scTitle.value.trim();
    let url = scUrl.value.trim();
    if (!title || !url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    const list = loadShortcuts();
    list.push({ title, url });
    saveShortcuts(list);
    renderDials();
    dialog.close();
  });
});
