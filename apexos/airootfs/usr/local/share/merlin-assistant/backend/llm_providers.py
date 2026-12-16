#!/usr/bin/env python3
"""Multi-provider AI backend for Merlin Assistant (pure Python stdlib).

Supports:
  - ollama         : Free, private, 100% local & offline (Ollama on 127.0.0.1:11434)
  - groq           : Free cloud tier, ultra-fast Llama/Qwen with native tool calling
  - openrouter     : Free cloud tier (:free models) via OpenAI-compatible endpoint
  - gemini         : Google Gemini API (AI Studio free tier & Pro models)
  - openai_compat  : Custom OpenAI-compatible server (LM Studio, llama.cpp, Cerebras, Mistral)

All cloud API keys stay strictly on the local machine in ~/.config/merlin-assistant/env (0600)
or environment variables and are NEVER returned to the browser UI.
"""

from __future__ import annotations

import json
import os
import re
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any

import gemini_client
from gemini_client import GeminiAPIError, resolve_gemini_api_key

CONFIG_DIR = Path.home() / ".config" / "merlin-assistant"
PROVIDER_CONFIG_FILE = CONFIG_DIR / "provider.json"
ENV_FILE = CONFIG_DIR / "env"

VALID_PROVIDERS = ("ollama", "groq", "openrouter", "gemini", "openai_compat")

DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434"
DEFAULT_CUSTOM_URL = "http://127.0.0.1:1234/v1"

PROVIDER_META: dict[str, dict[str, Any]] = {
    "ollama": {
        "id": "ollama",
        "label": "Ollama (Local)",
        "short_label": "Ollama",
        "badge": "Free · Offline",
        "requires_key": False,
        "env_var": "",
        "default_base_url": DEFAULT_OLLAMA_URL,
        "default_model": "qwen2.5:7b",
        "description": "100% free & private on your own PC. No API key, no rate limits, works offline.",
        "setup_hint": "Install & pull a tool-capable model: sudo pacman -S ollama && sudo systemctl enable --now ollama && ollama pull qwen2.5:7b",
        "docs_url": "https://ollama.com/library",
    },
    "groq": {
        "id": "groq",
        "label": "Groq (Free Cloud)",
        "short_label": "Groq",
        "badge": "Free Tier · Fast",
        "requires_key": True,
        "env_var": "GROQ_API_KEY",
        "default_base_url": "https://api.groq.com/openai/v1",
        "default_model": "llama-3.3-70b-versatile",
        "description": "Generous free cloud tier with ultra-fast Llama & Qwen tool calling. No local GPU needed.",
        "setup_hint": "Get a free key at console.groq.com/keys, then configure it via KDE Dialog or 'merlin-assistant --setup --provider groq'.",
        "docs_url": "https://console.groq.com/keys",
    },
    "openrouter": {
        "id": "openrouter",
        "label": "OpenRouter (Free Cloud)",
        "short_label": "OpenRouter",
        "badge": "Free Models",
        "requires_key": True,
        "env_var": "OPENROUTER_API_KEY",
        "default_base_url": "https://openrouter.ai/api/v1",
        "default_model": "meta-llama/llama-3.3-70b-instruct:free",
        "description": "Access free (:free) Llama, Qwen, Mistral, and DeepSeek models through one free API key.",
        "setup_hint": "Get a free key at openrouter.ai/keys, then configure it via KDE Dialog or 'merlin-assistant --setup --provider openrouter'.",
        "docs_url": "https://openrouter.ai/keys",
    },
    "gemini": {
        "id": "gemini",
        "label": "Google Gemini",
        "short_label": "Gemini",
        "badge": "Free Tier & Pro",
        "requires_key": True,
        "env_var": "GEMINI_API_KEY",
        "default_base_url": gemini_client.API_BASE,
        "default_model": gemini_client.DEFAULT_MODEL,
        "description": "Google Gemini models via AI Studio (free tier available) with live model discovery.",
        "setup_hint": "Get a key at aistudio.google.com/apikey, then configure it via KDE Dialog or 'merlin-assistant --setup --provider gemini'.",
        "docs_url": "https://aistudio.google.com/apikey",
    },
    "openai_compat": {
        "id": "openai_compat",
        "label": "Custom OpenAI-Compatible",
        "short_label": "Custom",
        "badge": "LM Studio / Local / Cloud",
        "requires_key": False,
        "env_var": "CUSTOM_AI_API_KEY",
        "default_base_url": DEFAULT_CUSTOM_URL,
        "default_model": "local-model",
        "description": "Connect LM Studio, llama.cpp server, LocalAI, Cerebras, Mistral, or any OpenAI-compatible API.",
        "setup_hint": "Enter your OpenAI-compatible base URL (e.g. http://127.0.0.1:1234/v1 for LM Studio). API key is optional for local servers.",
        "docs_url": "",
    },
}

CURATED_PROVIDER_MODELS: dict[str, list[dict[str, str]]] = {
    "ollama": [
        {
            "id": "qwen2.5:7b",
            "label": "Qwen 2.5 7B (Recommended)",
            "tier": "Local · Free",
            "description": "Best-in-class open-source tool calling & Linux troubleshooting (~4.7 GB)",
        },
        {
            "id": "qwen3:8b",
            "label": "Qwen 3 8B",
            "tier": "Local · Free",
            "description": "Strong reasoning & tool calling for diagnostics and coding (~5.2 GB)",
        },
        {
            "id": "llama3.1:8b",
            "label": "Llama 3.1 8B",
            "tier": "Local · Free",
            "description": "Fast, reliable Meta model with native function calling (~4.9 GB)",
        },
        {
            "id": "qwen2.5:14b",
            "label": "Qwen 2.5 14B",
            "tier": "Local · Pro",
            "description": "Deeper coding and app building for 16 GB+ RAM/VRAM systems (~9 GB)",
        },
        {
            "id": "mistral-nemo:latest",
            "label": "Mistral Nemo 12B",
            "tier": "Local · Free",
            "description": "Balanced 12B local model with solid tool calling (~7.1 GB)",
        },
    ],
    "groq": [
        {
            "id": "llama-3.3-70b-versatile",
            "label": "Llama 3.3 70B Versatile",
            "tier": "Free · Fast",
            "description": "Fast, smart 70B model with reliable tool calling on Groq's free tier",
        },
        {
            "id": "qwen/qwen3-32b",
            "label": "Qwen 3 32B",
            "tier": "Free · Reasoning",
            "description": "Strong coding, troubleshooting, and structured tool calling",
        },
        {
            "id": "llama-3.1-8b-instant",
            "label": "Llama 3.1 8B Instant",
            "tier": "Free · Ultra-Fast",
            "description": "Sub-second responses with high daily free-tier limits",
        },
        {
            "id": "meta-llama/llama-4-scout-17b-16e-instruct",
            "label": "Llama 4 Scout 17B",
            "tier": "Free · Fast",
            "description": "Fast MoE model with large context window and tool support",
        },
    ],
    "openrouter": [
        {
            "id": "meta-llama/llama-3.3-70b-instruct:free",
            "label": "Llama 3.3 70B (:free)",
            "tier": "Free Cloud",
            "description": "Reliable tool calling and Linux system repairs at $0 cost",
        },
        {
            "id": "qwen/qwen3-coder:free",
            "label": "Qwen 3 Coder (:free)",
            "tier": "Free · Coding",
            "description": "Great for App Builder and complex shell/config debugging",
        },
        {
            "id": "mistralai/mistral-small-3.1-24b-instruct:free",
            "label": "Mistral Small 3.1 24B (:free)",
            "tier": "Free Cloud",
            "description": "Fast 24B instruction & tool-calling model",
        },
        {
            "id": "openrouter/free",
            "label": "OpenRouter Auto Free Router",
            "tier": "Free · Auto",
            "description": "Automatically selects an available free model on OpenRouter",
        },
        {
            "id": "deepseek/deepseek-r1-0528:free",
            "label": "DeepSeek R1 (:free)",
            "tier": "Free · Reasoning",
            "description": "Deep step-by-step analysis for tricky boot & kernel issues",
        },
    ],
    "openai_compat": [
        {
            "id": "local-model",
            "label": "Default Loaded Model",
            "tier": "Custom",
            "description": "Uses the active model served by LM Studio, llama.cpp, or custom API",
        },
    ],
}

_ANSI_ESCAPE_RE = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")
_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>", re.IGNORECASE | re.DOTALL)


class ProviderAPIError(GeminiAPIError):
    """Unified error class for all AI providers (subclasses GeminiAPIError for full compatibility)."""


def sanitize_generic_key(raw: str) -> str:
    """Clean bracketed-paste ANSI escapes, quotes, and whitespace from any provider API key."""
    if not raw:
        return ""
    cleaned = _ANSI_ESCAPE_RE.sub("", raw)
    cleaned = cleaned.replace("[200~", "").replace("[201~", "").replace("200~", "").replace("201~", "")
    cleaned = cleaned.strip().strip('"').strip("'")
    # Allow printable ASCII token characters valid in HTTP Authorization headers
    return re.sub(r"[^A-Za-z0-9._:+/-]", "", cleaned)


def validate_base_url(raw_url: str, fallback: str) -> str:
    """Validate and normalize an http(s) base URL for Ollama or OpenAI-compatible endpoints."""
    cleaned = (raw_url or "").strip().rstrip("/")
    if not cleaned:
        return fallback.rstrip("/")
    parsed = urllib.parse.urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("Endpoint URL must start with http:// or https:// and include a valid host.")
    if any(ch in cleaned for ch in ("\r", "\n", " ", "\t")):
        raise ValueError("Endpoint URL contains invalid whitespace characters.")
    return cleaned


def _parse_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    try:
        for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if not s or s.startswith("#"):
                continue
            if s.startswith("export "):
                s = s[7:].strip()
            if "=" not in s:
                continue
            k, v = s.split("=", 1)
            key_name = k.strip()
            if not re.match(r"^[A-Z0-9_]+$", key_name):
                continue
            val = gemini_client.sanitize_api_key(v) if key_name == "GEMINI_API_KEY" else sanitize_generic_key(v)
            if val:
                values[key_name] = val
    except OSError:
        pass
    return values


def save_env_key(env_var: str, raw_key: str) -> Path:
    """Save or update a single provider key in ~/.config/merlin-assistant/env (0600) preserving other keys."""
    if not re.match(r"^[A-Z0-9_]+$", env_var):
        raise ValueError(f"Invalid environment variable name: {env_var}")
    clean = gemini_client.sanitize_api_key(raw_key) if env_var == "GEMINI_API_KEY" else sanitize_generic_key(raw_key)
    if not clean:
        raise ValueError("API key cannot be empty")

    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    os.chmod(CONFIG_DIR, 0o700)

    existing = _parse_env_file(ENV_FILE)
    # Also migrate any legacy goshawk-assistant key if env doesn't exist yet
    legacy_env = Path.home() / ".config" / "goshawk-assistant" / "env"
    if not existing and legacy_env.is_file():
        existing.update(_parse_env_file(legacy_env))

    existing[env_var] = clean
    lines = [f"{k}={v}" for k, v in sorted(existing.items())]
    ENV_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    os.chmod(ENV_FILE, 0o600)
    return ENV_FILE


def resolve_provider_api_key(provider: str) -> tuple[str, str]:
    """Return (api_key, source_label) for a provider without ever exposing the key to UI."""
    pid = provider if provider in VALID_PROVIDERS else "gemini"
    if pid == "gemini":
        return resolve_gemini_api_key()
    if pid == "ollama":
        return "", "not_required"

    env_var = PROVIDER_META[pid]["env_var"]
    if not env_var:
        return "", "not_required"

    env_val = sanitize_generic_key(os.environ.get(env_var, ""))
    if env_val:
        return env_val, "environment"

    for cfg_name in ("merlin-assistant", "goshawk-assistant"):
        vals = _parse_env_file(Path.home() / ".config" / cfg_name / "env")
        if vals.get(env_var):
            return vals[env_var], "local_config"

    for conf_name in ("merlin-assistant.conf", "goshawk-assistant.conf"):
        vals = _parse_env_file(Path.home() / ".config" / "environment.d" / conf_name)
        if vals.get(env_var):
            return vals[env_var], "environment.d"

    return "", "none"


def load_provider_config() -> dict[str, Any]:
    """Load saved non-secret provider preferences from ~/.config/merlin-assistant/provider.json."""
    default_cfg: dict[str, Any] = {
        "provider": "",
        "ollama_url": os.environ.get("OLLAMA_HOST", DEFAULT_OLLAMA_URL).strip() or DEFAULT_OLLAMA_URL,
        "custom_url": os.environ.get("CUSTOM_AI_BASE_URL", DEFAULT_CUSTOM_URL).strip() or DEFAULT_CUSTOM_URL,
        "custom_model": os.environ.get("CUSTOM_AI_MODEL", "").strip(),
        "default_models": {
            "ollama": PROVIDER_META["ollama"]["default_model"],
            "groq": PROVIDER_META["groq"]["default_model"],
            "openrouter": PROVIDER_META["openrouter"]["default_model"],
            "gemini": PROVIDER_META["gemini"]["default_model"],
            "openai_compat": "",
        },
    }
    if PROVIDER_CONFIG_FILE.is_file():
        try:
            raw = json.loads(PROVIDER_CONFIG_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                if raw.get("provider") in VALID_PROVIDERS:
                    default_cfg["provider"] = raw["provider"]
                if isinstance(raw.get("ollama_url"), str) and raw["ollama_url"].strip():
                    default_cfg["ollama_url"] = raw["ollama_url"].strip()
                if isinstance(raw.get("custom_url"), str) and raw["custom_url"].strip():
                    default_cfg["custom_url"] = raw["custom_url"].strip()
                if isinstance(raw.get("custom_model"), str):
                    default_cfg["custom_model"] = raw["custom_model"].strip()
                if isinstance(raw.get("default_models"), dict):
                    for pid in VALID_PROVIDERS:
                        val = raw["default_models"].get(pid)
                        if isinstance(val, str) and val.strip():
                            default_cfg["default_models"][pid] = val.strip()
        except Exception:
            pass
    return default_cfg


def save_provider_config(
    provider: str | None = None,
    ollama_url: str | None = None,
    custom_url: str | None = None,
    custom_model: str | None = None,
    default_model: str | None = None,
) -> dict[str, Any]:
    """Persist provider preferences locally with 0600 permissions."""
    cfg = load_provider_config()
    if provider is not None:
        if provider not in VALID_PROVIDERS:
            raise ValueError(f"Unsupported provider: {provider}")
        cfg["provider"] = provider
    if ollama_url is not None:
        cfg["ollama_url"] = validate_base_url(ollama_url, DEFAULT_OLLAMA_URL)
    if custom_url is not None:
        cfg["custom_url"] = validate_base_url(custom_url, DEFAULT_CUSTOM_URL)
    if custom_model is not None:
        cfg["custom_model"] = custom_model.strip()[:120]
        if cfg["custom_model"]:
            cfg["default_models"]["openai_compat"] = cfg["custom_model"]
    if default_model is not None and default_model.strip():
        target_p = cfg["provider"] or get_active_provider()
        cfg["default_models"][target_p] = default_model.strip()[:120]

    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    os.chmod(CONFIG_DIR, 0o700)
    PROVIDER_CONFIG_FILE.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
    os.chmod(PROVIDER_CONFIG_FILE, 0o600)
    return cfg


def probe_ollama(base_url: str | None = None, timeout: float = 1.2) -> tuple[bool, list[dict[str, str]], str]:
    """Quickly check if local Ollama is reachable and list installed models via /api/tags."""
    cfg = load_provider_config()
    url = (base_url or cfg.get("ollama_url") or DEFAULT_OLLAMA_URL).rstrip("/")
    tags_url = url[:-3] + "/api/tags" if url.endswith("/v1") else f"{url}/api/tags"
    req = urllib.request.Request(tags_url, method="GET", headers={"User-Agent": "merlin-assistant/1.2"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        installed: list[dict[str, str]] = []
        seen: set[str] = set()
        for item in data.get("models") or []:
            name = str(item.get("name") or item.get("model") or "").strip()
            if not name or name in seen:
                continue
            # Skip pure embedding models
            if "embed" in name.lower():
                continue
            seen.add(name)
            size_bytes = int(item.get("size") or 0)
            size_gb = f"{size_bytes / (1024 ** 3):.1f} GB" if size_bytes > 0 else "Installed"
            installed.append(
                {
                    "id": name,
                    "label": f"{name} (Installed · {size_gb})",
                    "tier": "Local · Ready",
                    "description": f"Installed locally in Ollama ({size_gb})",
                    "installed": "true",
                }
            )
        if installed:
            return True, installed, f"Ollama running ({len(installed)} local model{'s' if len(installed) != 1 else ''} ready)"
        return True, [], "Ollama is running, but no models are pulled yet (run: ollama pull qwen2.5:7b)"
    except Exception:
        return False, [], f"Ollama not detected at {url}"


def get_active_provider() -> str:
    """Return the user's chosen provider, or auto-pick the best ready provider on first run."""
    cfg = load_provider_config()
    if cfg.get("provider") in VALID_PROVIDERS:
        return cfg["provider"]

    # Seamless upgrade: if a cloud key is already configured, prefer that ready provider
    if resolve_gemini_api_key()[0]:
        return "gemini"
    if resolve_provider_api_key("groq")[0]:
        return "groq"
    if resolve_provider_api_key("openrouter")[0]:
        return "openrouter"

    # Otherwise check if Ollama is running locally (100% free & zero setup)
    ollama_ok, ollama_models, _ = probe_ollama(timeout=0.6)
    if ollama_ok and ollama_models:
        return "ollama"

    # Default to Ollama if running, else Gemini (or Ollama so users see free options immediately)
    return "ollama" if ollama_ok else "ollama"


def _fetch_openai_compat_models(base_url: str, api_key: str, provider: str) -> list[dict[str, str]]:
    """Fetch live model list from an OpenAI-compatible /models endpoint."""
    url = f"{base_url.rstrip('/')}/models"
    headers = {"User-Agent": "merlin-assistant/1.2"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    if provider == "openrouter":
        headers["HTTP-Referer"] = "https://goshawk-os.com"
        headers["X-Title"] = "Merlin Assistant"
    req = urllib.request.Request(url, headers=headers, method="GET")
    with urllib.request.urlopen(req, timeout=6.0) as resp:
        payload = json.loads(resp.read().decode("utf-8"))

    raw_items = payload.get("data") or []
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    skip_tokens = ("whisper", "tts", "audio", "embed", "guard", "moderation", "image", "dall-e", "flux", "sora")

    for item in raw_items:
        mid = str(item.get("id") or "").strip()
        if not mid or mid in seen:
            continue
        low = mid.lower()
        if any(tok in low for tok in skip_tokens):
            continue
        if provider == "openrouter":
            # Keep :free models + openrouter/free so the dropdown stays focused on free models
            if not (low.endswith(":free") or low == "openrouter/free"):
                continue
        seen.add(mid)
        label = str(item.get("name") or mid)
        tier = "Free Cloud" if provider in ("groq", "openrouter") else "Available"
        desc = str(item.get("description") or f"{PROVIDER_META[provider]['short_label']} model")[:120]
        out.append({"id": mid, "label": label, "tier": tier, "description": desc})
    return out


def list_models_for_provider(provider: str | None = None) -> tuple[list[dict[str, str]], str]:
    """Return (models_list, recommended_default_model) for the given or active provider."""
    pid = provider if provider in VALID_PROVIDERS else get_active_provider()
    cfg = load_provider_config()
    saved_default = (cfg.get("default_models") or {}).get(pid) or ""

    if pid == "gemini":
        models, rec = gemini_client.list_available_models()
        ids = {m["id"] for m in models}
        return models, (saved_default if saved_default in ids else rec)

    if pid == "ollama":
        reachable, installed, _ = probe_ollama(cfg.get("ollama_url"), timeout=1.2)
        if reachable and installed:
            # Put installed models first, then recommended models that aren't installed yet as suggestions
            installed_ids = {m["id"] for m in installed}
            combined = list(installed)
            for cur in CURATED_PROVIDER_MODELS["ollama"]:
                if cur["id"] not in installed_ids:
                    combined.append(
                        {
                            **cur,
                            "label": f"{cur['label']} (run: ollama pull {cur['id']})",
                            "installed": "false",
                        }
                    )
            # Prefer saved default if installed, else first qwen/llama installed model, else first installed
            if saved_default in installed_ids:
                default_m = saved_default
            else:
                preferred = next(
                    (m["id"] for m in installed if any(k in m["id"].lower() for k in ("qwen3", "qwen2.5", "llama3", "mistral"))),
                    installed[0]["id"],
                )
                default_m = preferred
            return combined, default_m
        curated = [dict(m) for m in CURATED_PROVIDER_MODELS["ollama"]]
        return curated, (saved_default or curated[0]["id"])

    if pid == "groq":
        key, _ = resolve_provider_api_key("groq")
        curated = [dict(m) for m in CURATED_PROVIDER_MODELS["groq"]]
        if key:
            try:
                live = _fetch_openai_compat_models(PROVIDER_META["groq"]["default_base_url"], key, "groq")
                if live:
                    live_ids = {m["id"] for m in live}
                    merged: list[dict[str, str]] = []
                    # Keep curated recommended models at the top if available on the key
                    for cm in curated:
                        if cm["id"] in live_ids:
                            merged.append(cm)
                    merged_ids = {m["id"] for m in merged}
                    for lm in sorted(live, key=lambda x: x["id"]):
                        if lm["id"] not in merged_ids:
                            merged.append(lm)
                    if merged:
                        all_ids = {m["id"] for m in merged}
                        rec = saved_default if saved_default in all_ids else merged[0]["id"]
                        return merged, rec
            except Exception:
                pass
        return curated, (saved_default or curated[0]["id"])

    if pid == "openrouter":
        key, _ = resolve_provider_api_key("openrouter")
        curated = [dict(m) for m in CURATED_PROVIDER_MODELS["openrouter"]]
        try:
            # OpenRouter /models is public even before entering a key, and lists current :free models
            live = _fetch_openai_compat_models(PROVIDER_META["openrouter"]["default_base_url"], key, "openrouter")
            if live:
                live_ids = {m["id"] for m in live}
                merged = [cm for cm in curated if cm["id"] in live_ids or cm["id"] == "openrouter/free"]
                merged_ids = {m["id"] for m in merged}
                for lm in sorted(live, key=lambda x: x["id"])[:35]:
                    if lm["id"] not in merged_ids:
                        merged.append(lm)
                if merged:
                    all_ids = {m["id"] for m in merged}
                    rec = saved_default if saved_default in all_ids else merged[0]["id"]
                    return merged, rec
        except Exception:
            pass
        return curated, (saved_default or curated[0]["id"])

    # openai_compat (LM Studio, llama.cpp, Cerebras, Mistral, etc.)
    base_url = cfg.get("custom_url") or DEFAULT_CUSTOM_URL
    custom_model = (cfg.get("custom_model") or "").strip()
    key, _ = resolve_provider_api_key("openai_compat")
    try:
        live = _fetch_openai_compat_models(base_url, key, "openai_compat")
        if live:
            if custom_model and not any(m["id"] == custom_model for m in live):
                live.insert(
                    0,
                    {
                        "id": custom_model,
                        "label": f"{custom_model} (Custom)",
                        "tier": "Custom",
                        "description": "Custom configured model ID",
                    },
                )
            all_ids = {m["id"] for m in live}
            rec = custom_model if custom_model in all_ids else (saved_default if saved_default in all_ids else live[0]["id"])
            return live, rec
    except Exception:
        pass

    if custom_model:
        return (
            [
                {
                    "id": custom_model,
                    "label": custom_model,
                    "tier": "Custom",
                    "description": f"Custom model at {base_url}",
                }
            ],
            custom_model,
        )
    curated = [dict(m) for m in CURATED_PROVIDER_MODELS["openai_compat"]]
    return curated, curated[0]["id"]


def get_providers_overview() -> dict[str, Any]:
    """Build safe provider overview for UI (never contains API keys)."""
    cfg = load_provider_config()
    active = get_active_provider()
    ollama_ok, ollama_installed, ollama_note = probe_ollama(cfg.get("ollama_url"), timeout=1.0)

    providers_list: list[dict[str, Any]] = []
    for pid in VALID_PROVIDERS:
        meta = PROVIDER_META[pid]
        key, source = resolve_provider_api_key(pid)
        configured = True if not meta["requires_key"] else bool(key)

        if pid == "ollama":
            base_url = cfg.get("ollama_url") or DEFAULT_OLLAMA_URL
            ready = ollama_ok and len(ollama_installed) > 0
            status_note = ollama_note
        elif pid == "openai_compat":
            base_url = cfg.get("custom_url") or DEFAULT_CUSTOM_URL
            ready = bool(base_url)
            status_note = f"Endpoint: {base_url}" + (" · API key saved" if key else " · No API key (local mode)")
        else:
            base_url = meta["default_base_url"]
            ready = bool(key)
            status_note = f"API key configured ({source})" if key else "API key not configured yet"

        providers_list.append(
            {
                "id": pid,
                "label": meta["label"],
                "short_label": meta["short_label"],
                "badge": meta["badge"],
                "requires_key": meta["requires_key"],
                "env_var": meta["env_var"],
                "configured": configured,
                "ready": ready,
                "key_source": source,
                "base_url": base_url,
                "default_model": (cfg.get("default_models") or {}).get(pid) or meta["default_model"],
                "description": meta["description"],
                "setup_hint": meta["setup_hint"],
                "docs_url": meta["docs_url"],
                "status_note": status_note,
            }
        )

    active_info = next((p for p in providers_list if p["id"] == active), providers_list[0])
    return {
        "active_provider": active,
        "active_provider_label": active_info["label"],
        "active_provider_ready": bool(active_info["ready"]),
        "ollama_url": cfg.get("ollama_url") or DEFAULT_OLLAMA_URL,
        "ollama_reachable": ollama_ok,
        "ollama_installed_count": len(ollama_installed),
        "custom_url": cfg.get("custom_url") or DEFAULT_CUSTOM_URL,
        "custom_model": cfg.get("custom_model") or "",
        "providers": providers_list,
    }


# ---------------------------------------------------------------------------
# Gemini <-> OpenAI Chat Completions (with Tools) Translation Layer
# ---------------------------------------------------------------------------

def _lowercase_schema(schema: Any) -> Any:
    """Convert Gemini uppercase JSON Schema types (OBJECT/STRING/INTEGER) to standard lowercase JSON Schema."""
    if isinstance(schema, list):
        return [_lowercase_schema(x) for x in schema]
    if not isinstance(schema, dict):
        return schema
    out: dict[str, Any] = {}
    for k, v in schema.items():
        if k == "type" and isinstance(v, str):
            out[k] = v.lower()
        else:
            out[k] = _lowercase_schema(v)
    return out


def _convert_declarations_to_openai_tools(declarations: list[dict[str, Any]]) -> list[dict[str, Any]]:
    tools: list[dict[str, Any]] = []
    for decl in declarations:
        raw_params = decl.get("parameters")
        params = _lowercase_schema(raw_params) if isinstance(raw_params, dict) else {"type": "object", "properties": {}}
        if "type" not in params:
            params["type"] = "object"
        if "properties" not in params:
            params["properties"] = {}
        tools.append(
            {
                "type": "function",
                "function": {
                    "name": str(decl.get("name") or ""),
                    "description": str(decl.get("description") or ""),
                    "parameters": params,
                },
            }
        )
    return tools


def _convert_contents_to_openai_messages(
    contents: list[dict[str, Any]],
    system_instruction: str,
) -> list[dict[str, Any]]:
    """Translate Merlin's canonical Gemini-format turn history into OpenAI Chat Completions messages."""
    messages: list[dict[str, Any]] = []
    if system_instruction:
        messages.append({"role": "system", "content": system_instruction})

    pending_call_ids: set[str] = set()

    for turn in contents:
        role = str(turn.get("role") or "user")
        parts = turn.get("parts") or []
        if not isinstance(parts, list):
            continue

        if role == "model":
            text_chunks: list[str] = []
            tool_calls: list[dict[str, Any]] = []
            for p in parts:
                if not isinstance(p, dict):
                    continue
                if p.get("text") and not p.get("thought"):
                    text_chunks.append(str(p["text"]))
                if p.get("functionCall"):
                    fc = p["functionCall"]
                    cid = str(fc.get("id") or f"call_{uuid.uuid4().hex[:12]}")
                    fname = str(fc.get("name") or "")
                    fargs = fc.get("args") if isinstance(fc.get("args"), dict) else {}
                    tool_calls.append(
                        {
                            "id": cid,
                            "type": "function",
                            "function": {
                                "name": fname,
                                "arguments": json.dumps(fargs, ensure_ascii=False),
                            },
                        }
                    )
                    pending_call_ids.add(cid)

            msg: dict[str, Any] = {"role": "assistant"}
            joined = "\n".join(text_chunks).strip()
            msg["content"] = joined if joined else (None if tool_calls else "")
            if tool_calls:
                msg["tool_calls"] = tool_calls
            if msg["content"] is not None or tool_calls:
                messages.append(msg)
        else:
            # User turn: may contain user text and/or functionResponse parts
            user_texts: list[str] = []
            tool_msgs: list[dict[str, Any]] = []
            for p in parts:
                if not isinstance(p, dict):
                    continue
                if p.get("text"):
                    user_texts.append(str(p["text"]))
                if p.get("functionResponse"):
                    fr = p["functionResponse"]
                    cid = str(fr.get("id") or "")
                    fname = str(fr.get("name") or "")
                    payload = fr.get("response")
                    content_str = json.dumps(payload, ensure_ascii=False) if not isinstance(payload, str) else payload
                    # Keep tool response only if its call_id matches an assistant tool_call (prevents 400 on strict APIs)
                    if cid and cid in pending_call_ids:
                        pending_call_ids.discard(cid)
                        tool_msgs.append(
                            {
                                "role": "tool",
                                "tool_call_id": cid,
                                "name": fname,
                                "content": content_str[:24000],
                            }
                        )
                    else:
                        user_texts.append(f"[Tool {fname} result]: {content_str[:8000]}")

            messages.extend(tool_msgs)
            if user_texts:
                messages.append({"role": "user", "content": "\n\n".join(user_texts)})

    return messages


def _parse_tool_arguments(raw_args: Any) -> dict[str, Any]:
    if isinstance(raw_args, dict):
        return raw_args
    if isinstance(raw_args, str):
        s = raw_args.strip()
        if not s:
            return {}
        try:
            parsed = json.loads(s)
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            # Attempt recovery if a local model wrapped JSON in markdown fences
            m = re.search(r"\{.*\}", s, re.DOTALL)
            if m:
                try:
                    parsed = json.loads(m.group(0))
                    return parsed if isinstance(parsed, dict) else {}
                except Exception:
                    pass
    return {}


def _clean_model_text(raw_text: str) -> str:
    if not raw_text:
        return ""
    stripped = _THINK_BLOCK_RE.sub("", raw_text).strip()
    return stripped if stripped else raw_text.strip()


def _convert_openai_response_to_gemini(payload: dict[str, Any]) -> dict[str, Any]:
    choices = payload.get("choices") or []
    if not choices:
        return {"candidates": []}
    message = choices[0].get("message") or {}
    parts: list[dict[str, Any]] = []

    raw_content = message.get("content")
    if isinstance(raw_content, str):
        cleaned = _clean_model_text(raw_content)
        if cleaned:
            parts.append({"text": cleaned})
    elif isinstance(raw_content, list):
        # Some providers return content blocks
        chunks = [str(b.get("text") or "") for b in raw_content if isinstance(b, dict) and b.get("text")]
        cleaned = _clean_model_text("\n".join(chunks))
        if cleaned:
            parts.append({"text": cleaned})

    for tc in message.get("tool_calls") or []:
        if not isinstance(tc, dict):
            continue
        fn = tc.get("function") or {}
        fname = str(fn.get("name") or "").strip()
        if not fname:
            continue
        cid = str(tc.get("id") or f"call_{uuid.uuid4().hex[:12]}")
        fargs = _parse_tool_arguments(fn.get("arguments"))
        parts.append(
            {
                "functionCall": {
                    "id": cid,
                    "name": fname,
                    "args": fargs,
                }
            }
        )

    return {
        "candidates": [
            {
                "content": {
                    "role": "model",
                    "parts": parts,
                }
            }
        ]
    }


def _extract_openai_error(raw_err: str) -> str:
    if not raw_err:
        return "Empty error response"
    try:
        parsed = json.loads(raw_err)
        err = parsed.get("error")
        if isinstance(err, dict):
            msg = err.get("message") or err.get("code")
            if msg:
                return str(msg)
        elif isinstance(err, str) and err:
            return err
        if parsed.get("message"):
            return str(parsed["message"])
    except Exception:
        pass
    return raw_err.strip()[:600]


def _post_openai_compatible(
    provider: str,
    base_url: str,
    api_key: str,
    model: str,
    contents: list[dict[str, Any]],
    system_instruction: str,
    function_declarations: list[dict[str, Any]],
) -> dict[str, Any]:
    endpoint = base_url.rstrip("/")
    if provider == "ollama" and not endpoint.endswith("/v1"):
        endpoint = f"{endpoint}/v1"
    url = f"{endpoint}/chat/completions"

    messages = _convert_contents_to_openai_messages(contents, system_instruction)
    tools = _convert_declarations_to_openai_tools(function_declarations)

    body: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "tools": tools,
        "tool_choice": "auto",
        "temperature": 0.2,
    }
    data = json.dumps(body, ensure_ascii=False).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "User-Agent": "merlin-assistant/1.2",
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    if provider == "openrouter":
        headers["HTTP-Referer"] = "https://goshawk-os.com"
        headers["X-Title"] = "Merlin Assistant"

    provider_label = PROVIDER_META[provider]["label"]
    last_err: ProviderAPIError | None = None
    max_attempts = 2 if provider == "ollama" else 3

    for attempt in range(max_attempts):
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=240) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
                return _convert_openai_response_to_gemini(payload)
        except urllib.error.HTTPError as exc:
            raw_err = ""
            try:
                raw_err = exc.read().decode("utf-8", errors="ignore")
            except Exception:
                pass
            detail = _extract_openai_error(raw_err)
            low_detail = detail.lower()

            if exc.code in (429, 500, 502, 503) and attempt < max_attempts - 1:
                time.sleep(1.2 * (2 ** attempt))
                last_err = ProviderAPIError(f"{provider_label} temporary error ({exc.code}): {detail}", status_code=exc.code)
                continue

            if provider == "ollama" and exc.code == 404:
                raise ProviderAPIError(
                    f"Ollama model '{model}' is not downloaded yet. Run 'ollama pull {model}' in Konsole (or pick an installed model from the top bar).",
                    status_code=404,
                ) from exc

            if exc.code == 400 and ("does not support tools" in low_detail or "tool use" in low_detail or "function calling" in low_detail):
                raise ProviderAPIError(
                    f"Model '{model}' on {provider_label} does not support tool calling. Switch to a tool-capable model such as qwen2.5:7b (Ollama) or llama-3.3-70b-versatile (Groq).",
                    status_code=400,
                ) from exc

            if exc.code in (401, 403):
                raise ProviderAPIError(
                    f"{provider_label} authentication error ({exc.code}): {detail}. Check your API key in AI Provider Settings or run 'merlin-assistant --setup --provider {provider}'.",
                    status_code=exc.code,
                ) from exc

            if exc.code == 429:
                raise ProviderAPIError(
                    f"{provider_label} free-tier rate limit reached (429). Wait a few seconds, pick another free model, or switch to Ollama (offline/unlimited). Details: {detail}",
                    status_code=429,
                ) from exc

            raise ProviderAPIError(f"{provider_label} API error ({exc.code}): {detail}", status_code=exc.code) from exc
        except (TimeoutError, socket.timeout) as exc:
            if attempt < max_attempts - 1:
                time.sleep(1.5)
                last_err = ProviderAPIError(f"{provider_label} timed out waiting for a response.", status_code=504)
                continue
            raise ProviderAPIError(
                f"{provider_label} timed out waiting for '{model}'. For local Ollama models, try a lighter model like qwen2.5:7b or llama3.1:8b.",
                status_code=504,
            ) from exc
        except urllib.error.URLError as exc:
            if provider == "ollama":
                raise ProviderAPIError(
                    f"Cannot connect to local Ollama at {base_url}. Start it with 'sudo systemctl enable --now ollama' (or install via 'sudo pacman -S ollama && ollama pull qwen2.5:7b'), or switch to Groq / OpenRouter / Gemini in the top bar.",
                    status_code=503,
                ) from exc
            if attempt < max_attempts - 1:
                time.sleep(1.0)
                last_err = ProviderAPIError(f"Cannot reach {provider_label}: {exc.reason}", status_code=503)
                continue
            raise ProviderAPIError(
                f"Cannot reach {provider_label} ({base_url}): {exc.reason}",
                status_code=503,
            ) from exc

    if last_err:
        raise last_err
    raise ProviderAPIError(f"{provider_label} request failed unexpectedly", status_code=500)


def generate_content(
    provider: str | None,
    model: str,
    contents: list[dict[str, Any]],
    system_instruction: str,
    function_declarations: list[dict[str, Any]],
) -> dict[str, Any]:
    """Unified multi-provider generate_content supporting Ollama, Groq, OpenRouter, Gemini, and Custom OpenAI-compatible."""
    pid = provider if provider in VALID_PROVIDERS else get_active_provider()
    cfg = load_provider_config()

    if pid == "gemini":
        return gemini_client.generate_content(
            model=model or cfg["default_models"].get("gemini") or gemini_client.DEFAULT_MODEL,
            contents=contents,
            system_instruction=system_instruction,
            function_declarations=function_declarations,
        )

    meta = PROVIDER_META[pid]
    api_key, _ = resolve_provider_api_key(pid)
    if meta["requires_key"] and not api_key:
        raise ProviderAPIError(
            f"{meta['label']} API key is not configured yet. Open AI Providers in the top bar (or run 'merlin-assistant --setup --provider {pid}' in Konsole), or switch to Ollama for free local offline AI.",
            status_code=401,
        )

    if pid == "ollama":
        base_url = cfg.get("ollama_url") or DEFAULT_OLLAMA_URL
    elif pid == "openai_compat":
        base_url = cfg.get("custom_url") or DEFAULT_CUSTOM_URL
    else:
        base_url = meta["default_base_url"]

    clean_model = (model or (cfg.get("default_models") or {}).get(pid) or meta["default_model"]).strip()
    if pid == "openai_compat" and not clean_model:
        clean_model = cfg.get("custom_model") or "local-model"

    return _post_openai_compatible(
        provider=pid,
        base_url=base_url,
        api_key=api_key,
        model=clean_model,
        contents=contents,
        system_instruction=system_instruction,
        function_declarations=function_declarations,
    )
