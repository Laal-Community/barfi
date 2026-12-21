# Releasing Barfi for Android

The web app deploys itself (Vercel, from `main`). The Android app bundles its own copy of the web code, so a change
reaches phones only through a new APK. This is the whole path from `main` to learners' phones.

Tools used below: `gh` (GitHub CLI), JDK 17+ and Android build-tools (for `apksigner`), Python 3 with
`pip install androguard`. Release tooling lives in [`scripts/release/`](../scripts/release/).

| File | What it does |
| --- | --- |
| `scripts/release/check.sh` | Pre-merge checks: vitest (streak repair suite on its own), production build, optional lint and smoke test. |
| `scripts/release/sign-apk.sh` | Signs the unsigned CI APK with the release key (all secrets from env vars) and verifies signer and alignment. |
| `scripts/release/zipalign_check.py` | `zipalign -c` equivalent in pure Python (works where the SDK's x86 `zipalign` can't run). |
| `scripts/release/verify-apk.py` | Checks package, versionName/versionCode, not debuggable, signer and alignment before publishing. |

**Never commit** the keystore (`barfi-release.jks`), `keystore.properties`, any password, or any token.
`.gitignore` already keeps `*.jks` / `*.keystore` / `keystore.properties` out; check `git status` anyway.

## 1. Version bump (release PR)

1. Bump the version in `package.json` and both root fields of `package-lock.json` (`"version"` at the top and
   `packages[""].version`). `android/app/build.gradle` derives the rest: `versionName` is the version and
   `versionCode = major * 10000 + minor * 100 + patch` (0.17.3 → 1703). The code must go up for every APK learners
   install over an older one.
2. In `CHANGELOG.md`, move the `## [Unreleased]` entries under `## [X.Y.Z] - YYYY-MM-DD`, keeping an empty
   `## [Unreleased]` above it. Open the section with one Persian line and one English line
   (`نسخهٔ اندروید 1703. …` / `Android versionCode 1703. …`); every entry stays Persian first, then English.
3. Run `scripts/release/check.sh`, open a PR titled `chore: release vX.Y.Z`, wait for CI (`Typecheck and tests`,
   and `apk` from the Android debug workflow) to go green, then squash-merge and delete the branch.

## 2. Build the APK in CI

The **Android debug APK** workflow (`.github/workflows/android-debug.yml`) builds a debug APK and, with
`release=true`, an unsigned release APK:

```sh
MERGE=$(git rev-parse origin/main)            # the release merge commit
gh workflow run android-debug.yml --repo Laal-Community/barfi --ref main -f release=true
gh run list --repo Laal-Community/barfi --workflow android-debug.yml --limit 3   # find the run for $MERGE
gh run watch <run-id> --repo Laal-Community/barfi
gh run download <run-id> --repo Laal-Community/barfi -n barfi-release-unsigned-apk -D out/
# -> out/app-release-unsigned.apk
```

Check the run's `headSha` equals the merge commit (`gh run view <run-id> --json headSha`).

## 3. Sign

### Locally (current setup)

Release key: alias `barfi`, certificate `CN=Barfi, O=Laal Community, C=AF`, SHA-256
`68:77:0A:27:42:DA:DE:61:BD:8C:E4:51:C0:7C:BF:57:16:DD:0B:B5:D0:72:09:61:CD:E3:9C:F2:F6:3A:80:E5`.
Every Barfi APK must be signed with this key or it will not install over the previous version.

```sh
export BARFI_KEYSTORE=/path/to/barfi-release.jks      # kept outside the repo
export BARFI_KEYSTORE_PASSWORD='…'                     # never on the command line history in shared machines
export BARFI_KEY_PASSWORD='…'                          # defaults to the keystore password
export BARFI_KEY_ALIAS=barfi                           # default
export APKSIGNER=$ANDROID_HOME/build-tools/35.0.0/apksigner   # or apksigner on PATH
scripts/release/sign-apk.sh out/app-release-unsigned.apk out/barfi-vX.Y.Z-release.apk
```

The script checks alignment of the input, signs (v1 + v2 + v3, passwords passed as `env:` so they never appear in
`ps`), verifies the signature, refuses a different signer, re-checks alignment, and prints size and SHA-256.

### In CI (once the owner adds the secrets)

`.github/workflows/android-release.yml` runs when a GitHub Release is **published** (or by hand with a `tag` input).
It signs with the release key when these repository secrets exist (Settings → Secrets and variables → Actions →
New repository secret; only a repo admin can add them), named exactly:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | the keystore, base64 on one line (command below) |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | `barfi` (the workflow falls back to `barfi` when empty) |
| `ANDROID_KEY_PASSWORD` | key password |

```sh
base64 -w0 barfi-release.jks > barfi-release.jks.b64     # Linux
base64 -i barfi-release.jks | tr -d '\n' > barfi-release.jks.b64   # macOS
gh secret set ANDROID_KEYSTORE_BASE64 --repo Laal-Community/barfi < barfi-release.jks.b64
gh secret set ANDROID_KEYSTORE_PASSWORD --repo Laal-Community/barfi   # prompts, nothing in shell history
gh secret set ANDROID_KEY_ALIAS --repo Laal-Community/barfi --body barfi
gh secret set ANDROID_KEY_PASSWORD --repo Laal-Community/barfi
rm barfi-release.jks.b64
```

With the secrets, the workflow attaches the release-signed APK as `barfi-vX.Y.Z.apk` and `barfi.apk`. Without them
it attaches nothing (it used to attach a debug-signed APK, which cannot update a release-signed install). The
`release` event runs the workflow file **as it was at the tagged commit**, so a tag on a commit older than this change
can still get debug-signed `barfi-vX.Y.Z.apk` / `barfi.apk` assets: replace or delete them (step 5).

`barfi.apk` matters: `https://github.com/Laal-Community/barfi/releases/latest/download/barfi.apk` is the download
link in the app's install prompt (`src/lib/installPrompt.ts`), the invite page (`public/i/`) and the auth page
(`public/auth/app/`). The latest release must always carry a release-signed `barfi.apk`.

## 4. Verify

```sh
pip install androguard
python3 scripts/release/verify-apk.py out/barfi-vX.Y.Z-release.apk        # versionName defaults to package.json
```

Every line must say `PASS`: package `af.barfi.app`, versionName, versionCode, not debuggable, signer SHA-256 above,
alignment. Install it over the previous release on a real phone (e.g. `adb install -r`) and open a lesson before
publishing when the change touches the app shell.

## 5. Publish on GitHub Releases

Tag the release merge commit and attach the signed APK twice: under its versioned name and as `barfi.apk` (the
stable download link above). Put the CHANGELOG section in the body plus the signer and file SHA-256:

```sh
cp out/barfi-vX.Y.Z-release.apk out/barfi.apk
gh release create vX.Y.Z out/barfi-vX.Y.Z-release.apk out/barfi.apk --repo Laal-Community/barfi \
  --target <merge-sha> --title "Barfi vX.Y.Z" --notes-file notes.md
# a few minutes later: make sure the release workflow did not add debug-signed assets
gh release view vX.Y.Z --repo Laal-Community/barfi --json assets --jq '.assets[].name'
```

If a debug-signed `barfi-vX.Y.Z.apk` appears, delete it (`gh release delete-asset vX.Y.Z barfi-vX.Y.Z.apk`); if
`barfi.apk` was overwritten, upload the signed copy again with `gh release upload vX.Y.Z out/barfi.apk --clobber`.
Check with `apksigner verify --print-certs` on a downloaded copy.

## 6. Publish on AppKhana

Barfi is listed on [MyAppKhana](https://myappkhana.com) as "Barfi | Learn English and Coding" (`af.barfi.app`).

1. Sign in to the developer panel (https://myappkhana.com/en/developer).
2. Open the app → **Releases → New release**, upload the signed APK (same file as the GitHub release).
3. Release notes in English, Dari (fa) and Pashto (ps). Pashto wording should get a native-speaker check.
4. Submit. Review usually takes 1–24 hours.

## 7. After AppKhana approves: tell installed apps

The app compares its `versionCode` with `public.app_release` (see [ANDROID.md](ANDROID.md#ask-learners-to-update)).
Only after the release is **published** (not just submitted), run in the Supabase SQL editor:

```sql
update public.app_release
   set latest_version = 'X.Y.Z',
       latest_code    = 1703,          -- the new versionCode
       notes_fa = '…', notes_ps = '…', notes_en = '…',
       updated_at = now()
 where platform = 'android';
```

Raise `min_code` only to force an update (no **Later** button) for a build that must not stay in use.
