#!/usr/bin/env bash
# ==============================================================================
# Goshawk OS ISO Builder — Run directly on Arch Linux
# Usage:
#   ./build-iso.sh
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOCAL_REPO_DIR="/tmp/apexos-local-repo"
AUR_BUILD_DIR="/tmp/apexos-aur-build"
WORK_DIR="${SCRIPT_DIR}/work"
OUT_DIR="${SCRIPT_DIR}/out"

echo "================================================================"
echo "  Goshawk OS Builder (Arch x86-64-v3 + NVIDIA + KDE Plasma)"
echo "================================================================"

if [[ $EUID -eq 0 ]]; then
  echo "Please run ./build-iso.sh as your normal user (not root)."
  echo "The script will ask for sudo only when running mkarchiso."
  exit 1
fi

# 1. Verify required tools on host machine
echo "[1/5] Checking host build dependencies..."
for cmd in mkarchiso makepkg repo-add git curl; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Missing required tool: $cmd"
    echo "Install with: sudo pacman -S archiso base-devel git curl"
    exit 1
  fi
done

if [[ ! -f /etc/pacman.d/cachyos-v3-mirrorlist ]]; then
  echo "Warning: x86-64-v3 mirrorlist not found on host."
  echo "Make sure your host has x86-64-v3 repositories configured."
  exit 1
fi

# 2. Verify preinstalled Aegis Browser payload in airootfs
echo "[2/5] Verifying preinstalled Aegis Browser runtime in airootfs..."
if [[ ! -x "${SCRIPT_DIR}/airootfs/usr/local/bin/aegis" ]]; then
  echo "  [WARN] /usr/local/bin/aegis not executable yet — setting permissions."
  chmod +x "${SCRIPT_DIR}/airootfs/usr/local/bin/aegis" 2>/dev/null || true
fi

# 3. Sync host x86-64-v3 & Arch mirrorlists into airootfs
echo "[3/5] Syncing x86-64-v3 & Arch mirrorlists into airootfs..."
mkdir -p "${SCRIPT_DIR}/airootfs/etc/pacman.d"
cp -f /etc/pacman.d/mirrorlist "${SCRIPT_DIR}/airootfs/etc/pacman.d/mirrorlist"
cp -f /etc/pacman.d/cachyos-mirrorlist "${SCRIPT_DIR}/airootfs/etc/pacman.d/cachyos-mirrorlist"
cp -f /etc/pacman.d/cachyos-v3-mirrorlist "${SCRIPT_DIR}/airootfs/etc/pacman.d/cachyos-v3-mirrorlist"

# Pre-flight filter: verify every package exists in the configured repos so typos/renames never abort mid-build
echo "[3.5/5] Verifying package manifest against configured repos..."
sudo pacman -Syy --config "${SCRIPT_DIR}/pacman.conf" --noconfirm >/dev/null
TMP_PKG_FILE="${SCRIPT_DIR}/.packages.x86_64.active"
KNOWN_PKGS_FILE="/tmp/apexos-known-pkgs.txt"
KNOWN_GROUPS_FILE="/tmp/apexos-known-groups.txt"
pacman --config "${SCRIPT_DIR}/pacman.conf" -Slq 2>/dev/null | sort -u > "${KNOWN_PKGS_FILE}" || true
pacman --config "${SCRIPT_DIR}/pacman.conf" -Sg 2>/dev/null | sort -u > "${KNOWN_GROUPS_FILE}" || true
: > "${TMP_PKG_FILE}"
while IFS= read -r line; do
  trimmed="$(echo "$line" | sed 's/#.*//' | xargs || true)"
  if [[ -z "${trimmed}" ]]; then
    continue
  fi
  if grep -Fxq "${trimmed}" "${KNOWN_PKGS_FILE}" || grep -Fxq "${trimmed}" "${KNOWN_GROUPS_FILE}" || pacman --config "${SCRIPT_DIR}/pacman.conf" -Si "${trimmed}" >/dev/null 2>&1; then
    echo "${trimmed}" >> "${TMP_PKG_FILE}"
  else
    echo "  [WARN] Package '${trimmed}' not found in configured repos — skipping."
  fi
done < "${SCRIPT_DIR}/packages.x86_64"
rm -f "${KNOWN_PKGS_FILE}" "${KNOWN_GROUPS_FILE}"

# Auto-verify NVIDIA kernel module & companion packages match nvidia-utils across repos
NV_VER=$(pacman --config "${SCRIPT_DIR}/pacman.conf" -Si nvidia-utils 2>/dev/null | awk '/^Version/ {print $3; exit}' | cut -d'-' -f1 | sed 's/^[0-9]*://')
NV_KMOD_REQ=$(pacman --config "${SCRIPT_DIR}/pacman.conf" -Si linux-cachyos-nvidia-open 2>/dev/null | grep -oE 'nvidia-utils=[0-9.:]+' | head -n1 | cut -d'=' -f2 | sed 's/^[0-9]*://' || true)
if [[ -n "${NV_KMOD_REQ}" && "${NV_KMOD_REQ}" != "${NV_VER}" ]]; then
  for repo in cachyos-v3 cachyos-extra-v3 cachyos extra; do
    REPO_NV=$(pacman --config "${SCRIPT_DIR}/pacman.conf" -Si "${repo}/nvidia-utils" 2>/dev/null | awk '/^Version/ {print $3; exit}' | cut -d'-' -f1 | sed 's/^[0-9]*://' || true)
    if [[ "${REPO_NV}" == "${NV_KMOD_REQ}" ]]; then
      echo "  [INFO] Pinning ${repo}/nvidia-utils (${REPO_NV}) to match NVIDIA kernel module."
      sed -i "s|^nvidia-utils$|${repo}/nvidia-utils|" "${TMP_PKG_FILE}"
      NV_VER="${REPO_NV}"
      break
    fi
  done
fi

if [[ -n "${NV_VER}" ]]; then
  for nvpkg in lib32-nvidia-utils opencl-nvidia nvidia-settings; do
    if grep -qx "${nvpkg}" "${TMP_PKG_FILE}"; then
      REQ_VER=$(pacman --config "${SCRIPT_DIR}/pacman.conf" -Si "${nvpkg}" 2>/dev/null | grep -oE 'nvidia-utils=[0-9.:]+' | head -n1 | cut -d'=' -f2 | sed 's/^[0-9]*://' || true)
      if [[ -n "${REQ_VER}" && "${REQ_VER}" != "${NV_VER}" ]]; then
        echo "  [WARN] Version skew: ${nvpkg} requires nvidia-utils=${REQ_VER}, but resolved nvidia-utils is ${NV_VER}."
        MATCHED=0
        for repo in cachyos-v3 cachyos-extra-v3 cachyos extra multilib; do
          if pacman --config "${SCRIPT_DIR}/pacman.conf" -Si "${repo}/${nvpkg}" 2>/dev/null | grep -q "nvidia-utils=${NV_VER}"; then
            echo "  [INFO] Pinning ${repo}/${nvpkg} to match nvidia-utils=${NV_VER}."
            sed -i "s|^${nvpkg}$|${repo}/${nvpkg}|" "${TMP_PKG_FILE}"
            MATCHED=1
            break
          fi
        done
        if [[ "${MATCHED}" == "0" ]]; then
          echo "  [WARN] No repo has ${nvpkg} matching nvidia-utils=${NV_VER} yet — skipping ${nvpkg} for this build."
          sed -i "/^${nvpkg}$/d" "${TMP_PKG_FILE}"
        fi
      fi
    fi
  done
fi

# Register cleanup trap early so temporary DBs, package manifest backup, and staged overlays are always restored
TMP_CHECK_DB=""
CALAMARES_STAGED=0
cleanup() {
  if [[ -n "${TMP_CHECK_DB:-}" && -d "${TMP_CHECK_DB}" ]]; then
    rm -rf "${TMP_CHECK_DB}"
  fi
  if [[ -f "${SCRIPT_DIR}/.packages.x86_64.bak" ]]; then
    mv -f "${SCRIPT_DIR}/.packages.x86_64.bak" "${SCRIPT_DIR}/packages.x86_64"
  fi
  if [[ "${CALAMARES_STAGED:-0}" == "1" && -d "${SCRIPT_DIR}/airootfs/usr/share/apexos-calamares" ]]; then
    mv "${SCRIPT_DIR}/airootfs/usr/share/apexos-calamares" "${SCRIPT_DIR}/airootfs/etc/calamares"
  fi
  rm -f "${SCRIPT_DIR}/airootfs/usr/local/bin/apexos-post-pacstrap.sh" "${SCRIPT_DIR}/airootfs/etc/pacman.d/hooks/99-apexos-customize.hook"
}
trap cleanup EXIT

# Pre-flight dependency skew resolver:
# When a higher-priority repo (e.g. cachyos-v3) shadows a package with a different
# version than an exact Arch multilib/extra dependency (e.g. cachyos-v3/pcre2 10.49
# shadowing cachyos-core-v3/pcre2 10.50 required by multilib/lib32-pcre2), pacman
# refuses to fall back to the lower-priority repo unless that repo/pkg is pinned.
# Dry-run alpm resolution against an empty root DB and pin any skewed package to the
# highest-priority repo whose version satisfies the constraint.
echo "[3.6/5] Verifying full dependency graph across x86-64-v3 & Arch multilib repos..."
TMP_CHECK_DB="$(mktemp -d /tmp/apexos-depcheck.XXXXXX)"
mkdir -p "${TMP_CHECK_DB}/local"
cp -r /var/lib/pacman/sync "${TMP_CHECK_DB}/sync"

mapfile -t CONFIGURED_REPOS < <(grep -E '^\[[^]]+\]' "${SCRIPT_DIR}/pacman.conf" | tr -d '[]' | grep -vx 'options')

ver_satisfies() {
  local cand="$1" op="$2" req="$3"
  local cmp_cand="${cand}"
  if [[ "${req}" != *-* && "${cmp_cand}" == *-* ]]; then
    cmp_cand="${cmp_cand%-*}"
  fi
  local cmp
  cmp="$(vercmp "${cmp_cand}" "${req}")"
  case "${op}" in
    '=')  [[ "${cmp}" -eq 0 ]] ;;
    '>=') [[ "${cmp}" -ge 0 ]] ;;
    '<=') [[ "${cmp}" -le 0 ]] ;;
    '>')  [[ "${cmp}" -gt 0 ]] ;;
    '<')  [[ "${cmp}" -lt 0 ]] ;;
    *)    return 1 ;;
  esac
}

pin_pkg_in_manifest() {
  local pkg="$1" repo="$2" manifest="$3"
  local pin="${repo}/${pkg}"
  if grep -Fxq "${pin}" "${manifest}"; then
    return 1
  fi
  awk -v pkg="${pkg}" -v pin="${pin}" '
    BEGIN { replaced = 0 }
    {
      slash = index($0, "/")
      base = (slash > 0) ? substr($0, slash + 1) : $0
      if (base == pkg) {
        if (!replaced) { print pin; replaced = 1 }
      } else {
        print $0
      }
    }
    END { if (!replaced) print pin }
  ' "${manifest}" > "${manifest}.tmp" && mv "${manifest}.tmp" "${manifest}"
  return 0
}

for _pass in $(seq 1 15); do
  mapfile -t ACTIVE_PKGS < "${TMP_PKG_FILE}"
  set +e
  DEP_ERR="$(pacman --config "${SCRIPT_DIR}/pacman.conf" --dbpath "${TMP_CHECK_DB}" -S --print --noconfirm "${ACTIVE_PKGS[@]}" 2>&1 >/dev/null)"
  DEP_RC=$?
  set -e
  if [[ "${DEP_RC}" -eq 0 ]]; then
    echo "  [OK] All package dependencies resolved cleanly (pass ${_pass})."
    break
  fi

  FIXED_ANY=0
  mapfile -t MISSING_LINES < <(printf '%s\n' "${DEP_ERR}" | grep -E "unable to satisfy dependency '[^']+' required by " | sort -u || true)
  if [[ "${#MISSING_LINES[@]}" -eq 0 ]]; then
    echo "  [WARN] Dry-run pacman check returned exit ${DEP_RC} without parseable dependency lines:"
    printf '%s\n' "${DEP_ERR}" | tail -n 30
    break
  fi

  DEP_LINE_RE="unable to satisfy dependency '([^']+)' required by ([^[:space:]]+)"
  DEP_SPEC_RE='^([a-zA-Z0-9@._+-]+)(>=|<=|=|>|<)(.+)$'

  for mline in "${MISSING_LINES[@]}"; do
    if [[ ! "${mline}" =~ ${DEP_LINE_RE} ]]; then
      continue
    fi
    dep_spec="${BASH_REMATCH[1]}"
    req_pkg="${BASH_REMATCH[2]}"
    if [[ ! "${dep_spec}" =~ ${DEP_SPEC_RE} ]]; then
      continue
    fi
    dep_pkg="${BASH_REMATCH[1]}"
    dep_op="${BASH_REMATCH[2]}"
    dep_ver="${BASH_REMATCH[3]}"
    # Skip shared library soname provides (always secondary casualties of a base package mismatch)
    if [[ "${dep_pkg}" == *.so || "${dep_pkg}" == *.so.* ]]; then
      continue
    fi

    default_repo=""
    default_ver=""
    match_repo=""
    match_ver=""
    for repo in "${CONFIGURED_REPOS[@]}"; do
      cand_ver="$(pacman --config "${SCRIPT_DIR}/pacman.conf" --dbpath "${TMP_CHECK_DB}" -Si "${repo}/${dep_pkg}" 2>/dev/null | awk '/^Version/ {print $3; exit}' || true)"
      if [[ -z "${cand_ver}" ]]; then
        continue
      fi
      if [[ -z "${default_repo}" ]]; then
        default_repo="${repo}"
        default_ver="${cand_ver}"
        if ver_satisfies "${cand_ver}" "${dep_op}" "${dep_ver}"; then
          # Default repo already satisfies this constraint; failure is only a downstream cascade
          match_repo="${repo}"
          match_ver="${cand_ver}"
          break
        fi
      else
        if ver_satisfies "${cand_ver}" "${dep_op}" "${dep_ver}"; then
          match_repo="${repo}"
          match_ver="${cand_ver}"
          break
        fi
      fi
    done

    if [[ -n "${match_repo}" && "${match_repo}" != "${default_repo}" ]]; then
      if pin_pkg_in_manifest "${dep_pkg}" "${match_repo}" "${TMP_PKG_FILE}"; then
        echo "  [INFO] Cross-repo skew: ${req_pkg} requires ${dep_spec}, but ${default_repo}/${dep_pkg} is ${default_ver} — pinning ${match_repo}/${dep_pkg} (${match_ver})."
        FIXED_ANY=1
      fi
    elif [[ -n "${default_repo}" && -z "${match_repo}" ]]; then
      # Reverse skew: requiring package itself may be shadowed by a higher-priority repo
      req_default_repo=""
      req_default_ver=""
      for repo in "${CONFIGURED_REPOS[@]}"; do
        req_cand_ver="$(pacman --config "${SCRIPT_DIR}/pacman.conf" --dbpath "${TMP_CHECK_DB}" -Si "${repo}/${req_pkg}" 2>/dev/null | awk '/^Version/ {print $3; exit}' || true)"
        if [[ -z "${req_cand_ver}" ]]; then
          continue
        fi
        if [[ -z "${req_default_repo}" ]]; then
          req_default_repo="${repo}"
          req_default_ver="${req_cand_ver}"
        elif [[ "${req_cand_ver}" != "${req_default_ver}" ]]; then
          if pin_pkg_in_manifest "${req_pkg}" "${repo}" "${TMP_PKG_FILE}"; then
            echo "  [INFO] Cross-repo skew: ${req_default_repo}/${req_pkg} (${req_default_ver}) requires unavailable ${dep_spec} — pinning ${repo}/${req_pkg} (${req_cand_ver})."
            FIXED_ANY=1
          fi
          break
        fi
      done
    fi
  done

  if [[ "${FIXED_ANY}" -eq 0 ]]; then
    echo "  [WARN] Could not auto-resolve remaining dependency issues:"
    printf '%s\n' "${DEP_ERR}" | tail -n 30
    break
  fi
done
rm -rf "${TMP_CHECK_DB}"
TMP_CHECK_DB=""

# 4. Stage active package list, unpack custom theme bundle if present, relocate Calamares overlay, and build ISO
echo "[4/5] Building bootable Goshawk OS ISO (this takes ~5-10 minutes)..."
cp "${SCRIPT_DIR}/packages.x86_64" "${SCRIPT_DIR}/.packages.x86_64.bak"
mv "${TMP_PKG_FILE}" "${SCRIPT_DIR}/packages.x86_64"

# All four Goshawk OS Global Themes (Dark, Light, Coast Dark, Coast Light), App Launcher,
# Goshawk System Menu, Goshawk App Grid, uniform Goshawk OS icons, Aurorae decorations,
# Konsole profiles, and 4K wallpapers are built directly into airootfs/usr/share.

if [[ -d "${SCRIPT_DIR}/airootfs/etc/calamares" ]]; then
  echo "  -> Staging custom Goshawk OS Calamares config outside /etc/calamares to avoid package conflicts..."
  rm -rf "${SCRIPT_DIR}/airootfs/usr/share/apexos-calamares"
  mkdir -p "${SCRIPT_DIR}/airootfs/usr/share"
  mv "${SCRIPT_DIR}/airootfs/etc/calamares" "${SCRIPT_DIR}/airootfs/usr/share/apexos-calamares"
  CALAMARES_STAGED=1
fi

# Create one-shot ALPM hook so pacman applies our Calamares branding + live desktop setup right after pacstrap
mkdir -p "${SCRIPT_DIR}/airootfs/etc/pacman.d/hooks" "${SCRIPT_DIR}/airootfs/usr/local/bin"
cat > "${SCRIPT_DIR}/airootfs/usr/local/bin/apexos-post-pacstrap.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

# Overwrite default Calamares files with custom Goshawk OS branding & module configs
if [[ -d /usr/share/apexos-calamares ]]; then
  mkdir -p /etc/calamares
  cp -af /usr/share/apexos-calamares/. /etc/calamares/
  rm -rf /usr/share/apexos-calamares
fi

# Run live environment customization (locale, live user 'apex', SDDM, services, KDE theme)
if [[ -f /root/customize_airootfs.sh ]]; then
  for grp in wheel video audio input storage optical network gamemode; do
    groupadd -f "$grp" || true
  done
  bash /root/customize_airootfs.sh || true
fi

# Remove one-shot build hook and helper script
rm -f /etc/pacman.d/hooks/99-apexos-customize.hook /usr/local/bin/apexos-post-pacstrap.sh
EOF
chmod +x "${SCRIPT_DIR}/airootfs/usr/local/bin/apexos-post-pacstrap.sh"

cat > "${SCRIPT_DIR}/airootfs/etc/pacman.d/hooks/99-apexos-customize.hook" <<'EOF'
[Trigger]
Operation = Install
Type = Package
Target = cachyos-calamares
Target = sddm

[Action]
Description = Applying Goshawk OS Calamares branding and live desktop configuration...
When = PostTransaction
Exec = /bin/bash /usr/local/bin/apexos-post-pacstrap.sh
EOF

sudo rm -rf "${WORK_DIR}"
mkdir -p "${OUT_DIR}"
sudo mkarchiso -v -w "${WORK_DIR}" -o "${OUT_DIR}" "${SCRIPT_DIR}"

# 5. Summary
echo "[5/5] Build Complete!"
echo "================================================================"
ls -lh "${OUT_DIR}"/*.iso
echo ""
echo "Test in QEMU/KVM or flash to USB with Ventoy / BalenaEtcher."
echo "================================================================"
