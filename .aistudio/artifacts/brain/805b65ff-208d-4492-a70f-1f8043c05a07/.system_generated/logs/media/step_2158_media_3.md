# Nexora: From zero to ISO in 30 minutes

This walkthrough builds a bootable Nexora ISO with Archiso and GitHub Actions. It assumes you already have the Nexora Archiso profile files; add those files where shown below. **GitHub Actions is not a substitute for reviewing the profile:** use trusted package sources and inspect build scripts before running them.

## 1. Create the GitHub repository

1. On GitHub, create a repository named `nexora`.
2. Make it public, or confirm your plan includes enough Actions storage for private-repository artifacts.
3. Clone it and create the workflow directory:

```bash
git clone https://github.com/YOUR-USERNAME/nexora.git
cd nexora
mkdir -p .github/workflows
```

## 2. Add the profile and workflow files

Place the Archiso profile files at the repository root. The tree should look like this:

```text
nexora/
├── .github/
│   └── workflows/
│       └── build-iso.yml
├── airootfs/                 # Include if your profile uses it
├── efiboot/                  # Include if your profile uses it
├── grub/                     # Include if your profile uses it
├── packages.x86_64
├── pacman.conf               # Include if your profile provides one
├── profiledef.sh
└── ...                       # Other files required by your profile
```

Copy the contents of your Nexora Archiso profile into the repository root, preserving its directories and filenames. At minimum, an Archiso profile normally needs `profiledef.sh` and `packages.x86_64`; include any files referenced by the profile.

Create `.github/workflows/build-iso.yml`:

```yaml
name: Build Nexora ISO

on:
  workflow_dispatch:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Check out profile
        uses: actions/checkout@v4

      - name: Install Archiso
        uses: docker://archlinux:latest
        with:
          entrypoint: /bin/bash
          args: -lc "pacman -Syu --noconfirm archiso"

      - name: Build ISO
        uses: docker://archlinux:latest
        with:
          entrypoint: /bin/bash
          args: -lc "pacman -Syu --noconfirm archiso && mkarchiso -v -w /tmp/archiso-work -o /tmp/archiso-out ."

      - name: Upload ISO
        uses: actions/upload-artifact@v4
        with:
          name: nexora-iso
          path: /tmp/archiso-out/*.iso
          if-no-files-found: error
          compression-level: 0
          retention-days: 7
```

> **Note:** GitHub’s Docker container action runs a container for each step. For a reliable build, use a single Arch Linux container job or a maintained Archiso build action if your profile requires build output to persist between steps. If the workflow above does not preserve `/tmp/archiso-out`, use the single-container version below instead.

Use this single-container workflow in place of the one above when you want the build and artifact upload to share the same runner filesystem:

```yaml
name: Build Nexora ISO

on:
  workflow_dispatch:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    container:
      image: archlinux:latest
    steps:
      - name: Install tools and build ISO
        run: |
          pacman -Syu --noconfirm archiso
          mkarchiso -v -w /tmp/archiso-work -o /tmp/archiso-out .

      - name: Upload ISO
        uses: actions/upload-artifact@v4
        with:
          name: nexora-iso
          path: /tmp/archiso-out/*.iso
          if-no-files-found: error
          compression-level: 0
          retention-days: 7
```

## 3. Commit and push

```bash
git add .
git commit -m "Add Nexora Archiso profile and build workflow"
git branch -M main
git push -u origin main
```

## 4. Trigger the build

1. Open the repository on GitHub and select **Actions**.
2. Choose **Build Nexora ISO**.
3. Select **Run workflow**, choose `main`, and start the run. A push to `main` also starts a build.
4. Open the run and wait for it to finish. Check the logs if a step fails.

## 5. Download the ISO

1. On the completed run page, find **Artifacts**.
2. Download `nexora-iso` and extract the ZIP file.
3. Verify the extracted file ends in `.iso`. Keep the ISO and any checksum file together if the build produced one.

## 6. Flash the ISO to USB

**Flashing erases the selected USB drive. Verify the device carefully before writing.**

### Linux

Identify the USB device:

```bash
lsblk -o NAME,SIZE,MODEL,TRAN,MOUNTPOINTS
```

Unmount its mounted partitions, replacing `/dev/sdX` with the whole USB device—not a partition such as `/dev/sdX1`:

```bash
sudo umount /dev/sdX?* 2>/dev/null || true
sudo dd if=nexora.iso of=/dev/sdX bs=4M status=progress conv=fsync
```

### Windows or macOS

Use **balenaEtcher**: select the Nexora ISO, select the USB drive, and choose **Flash**.

## Troubleshooting: common Actions failures

1. **Archiso version mismatch**  
   The profile may target a different Archiso version or an outdated profile format. Check the failing `mkarchiso` message, update the profile to match the Archiso version installed in the build container, and pin a known-good Arch Linux image if reproducibility matters. Don’t “fix” this by mixing arbitrary Arch package versions.

2. **Invalid or unavailable package name**  
   A package listed in `packages.x86_64` may be misspelled, renamed, removed, or from a repository not enabled in `pacman.conf`. Check the exact package name against the enabled repositories, correct or replace it, and rerun the workflow.

3. **Artifact too large or upload fails**  
   Remove unnecessary packages, caches, or extra files from the ISO profile. Keep `compression-level: 0` for an already-compressed ISO, and check the artifact-size and retention limits for your GitHub plan. If the ISO exceeds the applicable limit, publish it through suitable external storage rather than splitting it into misleading artifacts.