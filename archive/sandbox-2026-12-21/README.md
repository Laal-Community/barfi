# Sandbox archive, 2026-12-21

The owner asked that nothing Barfi-related live only in the maintainer's sandbox (`/workspace/work`). This folder
records what was there on 2026-12-21 and where each piece now lives on GitHub. **This branch is an archive, not for
merging.**

## Already on GitHub (nothing to do)

- Every local git branch in the sandbox clones (`barfi`, `barfi-0172`, `barfi-0173`, `barfi-audit`,
  `barfi-fix1221`, `barfi-navfix`, `barfi-next`, and the worktrees `barfi-haptics`, `barfi-mascot`,
  `barfi-winter`) is either identical to its `origin` branch or was squash-merged (`release/v0.17.2` → #77).
  No uncommitted changes besides `node_modules`. No stashes.
- `art3d/handoff`: GitHub is ahead of the sandbox copy (the 3D work continued from another account).
- Release tooling: `scripts/release/` and `docs/RELEASING.md` (#80). `/workspace/work/barfi-check.sh` became
  `scripts/release/check.sh`; its lint config and Playwright smoke script lived in `/tmp` and no longer exist, so
  they are optional there (`ESLINT_CONFIG`, `SMOKE_SCRIPT`).
- Signed APKs: v0.17.2 and v0.17.3 on their GitHub Releases. v0.15.2 and v0.15.3 releases already carry
  release-signed APKs.

## Archived in this branch (small text files)

From `/workspace/work/3d` (they differ from the versions on `art3d/handoff`):
`3d/gen.py` (image generation helper), `3d/blender/{README.md,build_character.sh,clips.py}` (earlier Blender
pipeline), `3d/out/barfi-faces.json`, `3d/out/reel*.txt`, `3d/out/barfi-rigged.threejs.log`,
`3d/work_barfi/landmarks.json`.

## Archived as assets on a draft release (binaries, too big for git)

Draft release "Sandbox archive 2026-12-21 (not a release)" (visible to repo collaborators under Releases; never
published, so it creates no tag and triggers no workflow). Full file list: [archive-contents.txt](archive-contents.txt).

| Asset | SHA-256 | Contents |
| --- | --- | --- |
| `barfi-3d-sandbox-2026-12-21.tar.gz` | `87b72a08db5908471087d31607892ff641db687af9f72a9a95c05722c14a7fcf` | 3D files not on `art3d/handoff`: A-pose inputs, Blender `.blend` scenes, intermediate GLBs, render reels/MP4s, contact sheets, face UV data (`face/uvpos.npz`, 105 MB, over git's 100 MB file limit). |
| `barfi-misc-sandbox-2026-12-21.tar.gz` | `ddc06dd472fd19547aa3ecd560c25eedef2592326c52d1f3d771000cab1aca0d` | `previews/` (combo drop and streak flame videos), `barfi_vid/` (video reference frames), `apk/barfi-v0.15.1.apk` (release-signed; there is no v0.15.1 tag or release), `apk/barfi-v0.15.2.apk` (local signing of 0.15.2), `apk/certificate-preview.png`. |

## Left out on purpose

- Third-party code that can be fetched again: the mesh2motion clone (`3d/m2m`, `3d/m2m-run`, `3d/m2m-mcp`),
  vendored numpy (`3d/blender/pylib`), `node_modules`, three.js (`3d/out/three`), Android build-tools and JDK.
- Build outputs that GitHub already has (unsigned CI APKs, `rel.zip` = a CI artifact).
- The release keystore and `keystore.properties` (`/workspace/work/barfi-signing`): secrets, never committed.
  The owner keeps the keystore; CI signing needs the `ANDROID_KEYSTORE_*` secrets (docs/RELEASING.md).
