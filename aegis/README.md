# Aegis Browser

Clean, crisp, fast, zero-telemetry Chromium browser for Goshawk OS & Linux with Neon Obsidian styling and maximum privacy without breaking web compatibility.

## Architecture
- **Pure Chromium Engine:** Prefers `ungoogled-chromium`, falls back to `chromium` (never Google Chrome) in an isolated profile (`~/.config/aegis-browser/profile`).
- **Zero Telemetry:** Enforced across 3 layers — hardened Chromium CLI flags (`--disable-background-networking`, `--disable-component-update`, `--disable-domain-reliability`, `--disable-breakpad`, `--no-pings`, Privacy Sandbox disabled), Chromium Enterprise policy, and stripped Google API keys.
- **Compatibility-Safe Privacy (`aegis-shield` MV3):**
  - Native C++-speed DeclarativeNetRequest tracker & ad blocking (130+ curated telemetry/ad domains, zero breakage for logins, banking, CDNs, or video).
  - Automatic URL tracking parameter stripping (`utm_*`, `fbclid`, `gclid`, `msclkid`, `mc_eid`, `twclid`, `ttclid`, etc.).
  - `Sec-GPC: 1` (Global Privacy Control) + `DNT: 1` headers.
  - Lightweight anti-fingerprinting (blocks battery fingerprinting, clamps `hardwareConcurrency`/`deviceMemory`, subtle 1-LSB canvas/audio readback protection) + one-click **Per-Site Compatibility Mode** & **Burn Site Data** in the toolbar popup.
- **Neon Obsidian UI:** Native Chromium Manifest Theme + instant local Neon New Tab Page with selectable private search engines (DuckDuckGo, Startpage, Brave Search, Qwant, Kagi) and editable Speed Dial.

## Install
```bash
bash ./install.sh
```

## Run
```bash
aegis                 # Open Aegis Browser
aegis --private       # Open a Private Window
aegis --diagnostics   # Print zero-telemetry & privacy status
```
