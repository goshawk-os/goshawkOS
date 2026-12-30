```yaml
# .github/workflows/build-iso.yml
name: Build Nexora ISO

on:
  push:
    tags:
      - "*"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest
    container:
      image: archlinux:base

    steps:
      - name: Install build tools
        run: |
          pacman -Sy --noconfirm archiso git

      - name: Check out repository
        uses: actions/checkout@v4

      - name: Build ISO
        run: |
          test -f profiledef.sh
          test -f packages.x86_64
          test -d airootfs
          test -f pacman.conf
          test -d efiboot
          test -d grub

          mkdir -p /work/profile
          cp -a profiledef.sh packages.x86_64 airootfs pacman.conf efiboot grub /work/profile/
          mkarchiso -v -w /work/build -o /work/out /work/profile

      - name: Upload ISO as workflow artifact
        uses: actions/upload-artifact@v4
        with:
          name: nexora-iso
          path: /work/out/*.iso
          if-no-files-found: error
          retention-days: 14

      - name: Publish ISO to GitHub Release
        if: startsWith(github.ref, 'refs/tags/')
        env:
          GH_TOKEN: ${{ github.token }}
          GH_REPO: ${{ github.repository }}
          TAG_NAME: ${{ github.ref_name }}
        run: |
          gh release upload "$TAG_NAME" /work/out/*.iso --clobber
```

```markdown
<!-- README.md -->
# Nexora

Nexora is an Arch Linux-based distribution profile built with `archiso`. This repository contains the profile and GitHub Actions workflow for building a bootable ISO.

## Repository contents

The profile files are expected at the repository root:

- `profiledef.sh`
- `packages.x86_64`
- `pacman.conf`
- `airootfs/`
- `efiboot/`
- `grub/`

The workflow copies these files into a build directory, runs `mkarchiso`, and uploads the resulting ISO.

## Set up the repository

1. Create a new GitHub repository.
2. Upload this repository's files, preserving the paths shown in the repository.
3. In the repository, open **Settings → Actions → General** and ensure Actions are enabled.
4. For a release build, create and push a tag, for example:

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

   Alternatively, open **Actions → Build Nexora ISO → Run workflow** to start a manual build. A manual build uploads the ISO as a workflow artifact.

5. For a tag build, open **Releases** and download the ISO attached to that release. For a manual build, download `nexora-iso` from the completed workflow run's artifacts.

## Create a bootable USB

Use a USB drive with enough capacity for the ISO. Writing the image erases the drive, so back up any files on it first.

- **Rufus (Windows):** Select the downloaded ISO and USB drive, then start the write process. If prompted, choose the recommended ISO image mode.
- **balenaEtcher (Windows, macOS, or Linux):** Select the ISO, select the USB drive, and choose **Flash**.

Boot the target computer from the USB drive. You may need to select the USB device in the firmware boot menu or change the boot order in UEFI/BIOS settings.

## GPU notes

- **NVIDIA:** The live environment may use basic display support. Proprietary NVIDIA drivers are not included by this scaffold; add and configure them in the profile if needed. Secure Boot may need to be disabled for unsigned modules and drivers.
- **AMD:** AMD GPUs are generally supported by the Linux kernel's `amdgpu` driver and Mesa userspace. Ensure the required packages are included in `packages.x86_64` for your intended desktop or graphics stack.

## Build details

The GitHub Actions workflow runs on `ubuntu-latest` inside the `archlinux:base` container. It installs `archiso`, builds the profile with `mkarchiso`, and publishes the ISO as an artifact. When the workflow is triggered by a tag, it also uploads the ISO to that tag's GitHub Release.

This scaffold expects a complete, valid archiso profile. Add the profile files listed above before running the workflow.
```

```gitignore
# .gitignore
*.iso
*.img
*.tar
*.tar.gz
*.pkg.tar*
*.sig

work/
out/
build/
*.log

.DS_Store
Thumbs.db
```

```text
# LICENSE
Nexora License Placeholder

Copyright (c) [YEAR] [COPYRIGHT HOLDER]

Permission is hereby granted to use, copy, modify, and distribute this software,
subject to the terms of a license selected by the copyright holder.

This file is a placeholder and is not a complete legal license. Replace it with
the full text of the license you choose before distributing Nexora.
```