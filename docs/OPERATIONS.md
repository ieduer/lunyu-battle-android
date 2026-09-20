# 義戰論語 Android 運維手冊

## Git source reconciliation — 2026-09-19

The reviewed documentation-only source snapshot is `codex/source-preservation-20260919`. No APK build, release upload, default-branch merge or production change is part of this Git repair.

[Exact source, verification and recovery receipt](/Users/ylsuen/CF/reports/operations/fleet-git-repair-20260919/REPORT.md).


Last verified: 2026-07-29
Package: `net.bdfz.lunyu`
Current public release: `1.1.1` (`versionCode 3`)
Acceptance candidate: `1.1.3` (`versionCode 5`)
Minimum / target Android: API 23 / API 35

## 1. Source of truth and ownership

- Android source: `/Users/ylsuen/CF/lunyu-battle-android`
- Web learning source: `/Users/ylsuen/CF/lunyu-battle`
- GitHub: `ieduer/lunyu-battle-android`
- R2 bucket: `blog-images`
- R2 prefix: `apps/lunyu-battle/`
- Public download entries:
  - `/Users/ylsuen/CF/allinone-pages` → `https://i.rdfzer.com/`
  - `/Users/ylsuen/CF/rdfz-net-entry` → `https://rdfz.net/`
- Update manifest:
  `https://img.bdfz.net/apps/lunyu-battle/latest.json`

The Android repository owns its shell, native lifecycle, persistence, build and
release metadata. It must not change User Center, shared navigation, D1 or the
web learning manifest as an incidental Android fix.

## 2. Required release invariants

Every Android release must:

1. increase `versionCode`; never reuse or decrease it;
2. keep the existing signing certificate unless a documented key migration is
   deliberately performed;
3. pass the corpus, bank, learning-manifest, type and release-metadata checks;
4. install over the previous release without losing local progress;
5. ship an R2 self-update manifest before any portal points to the APK;
6. use a content-addressed immutable APK URL;
7. expose a user-initiated update flow and never silently install;
8. verify the downloaded APK's package, exact version, complete signer set,
   byte size and SHA-256 before installer handoff;
9. leave exactly one canonical installed package, `net.bdfz.lunyu`, with no
   `.debug` or legacy sibling;
10. pass the exact final signed bytes on one selected registered physical phone
    and pass a reversible expanded-layout run on that same phone;
11. record exact rollback anchors and unresolved device/auth coverage.

Current signing certificate SHA-256:

```text
AF:5D:C4:CE:99:3B:86:58:19:53:F2:6C:B5:D1:DD:39:
5A:74:D8:91:C0:2E:D7:B9:9D:DF:F8:AC:63:9E:81:A2
```

## 3. Protected local signing handoff

Names and paths only:

- keystore: `/Users/ylsuen/.android/lunyu-battle-release.keystore`
- environment handoff:
  `/Users/ylsuen/.android/lunyu-battle-release.env`
- variables:
  `LUNYU_KEYSTORE`, `LUNYU_KEYSTORE_PASSWORD`, `LUNYU_KEY_ALIAS`,
  `LUNYU_KEY_PASSWORD`

The environment file must remain mode `0600`. Never print, copy into the
repository, commit, chat, report or R2-upload any secret value.

## 4. Build and static verification

```bash
cd /Users/ylsuen/CF/lunyu-battle-android
set -a
source /Users/ylsuen/.android/lunyu-battle-release.env
set +a
JAVA_HOME=/opt/homebrew/opt/openjdk@21 npm run android:release
```

Copy the candidate and calculate its immutable identity:

```bash
cp android/app/build/outputs/apk/release/app-release.apk \
  release/lunyu-battle-v<VERSION>.apk
shasum -a 256 release/lunyu-battle-v<VERSION>.apk
stat -f '%z' release/lunyu-battle-v<VERSION>.apk
```

Update `release/latest.json`, then run:

```bash
npm run verify:release
/opt/homebrew/share/android-commandlinetools/build-tools/35.0.0/apksigner \
  verify --verbose --print-certs release/lunyu-battle-v<VERSION>.apk
/opt/homebrew/share/android-commandlinetools/build-tools/35.0.0/aapt \
  dump badging release/lunyu-battle-v<VERSION>.apk
```

Required results:

- v1, v2 and v3 signatures verify;
- package, version name/code and API levels are exact;
- signing certificate matches the previous release;
- manifest SHA-256 and byte size equal the APK;
- `apkUrl` contains a fresh content-address segment.

## 5. Emulator/device acceptance

Install the previous version, create a minimal non-scoring local record, then:

```bash
adb install -r release/lunyu-battle-v<VERSION>.apk
adb shell dumpsys package net.bdfz.lunyu \
  | rg 'versionCode|versionName|firstInstallTime|lastUpdateTime'
```

Pin every command to the intended device. Select and record one mandatory phone
gate by hardware serial:

- OnePlus LE2120, hardware serial `c5467d2b`; or
- OnePlus IN2020, hardware serial `6393cccf`.

The final signed APK must pass on the selected phone from a prior production
installation. If that phone is unavailable or fails, publication is blocked.
The second phone and emulators are supplemental. On the same selected phone,
capture size/density/rotation/font/global and per-network proxy/keep-awake,
apply a reversible expanded layout with App-observed maxWidth at least 840dp,
test 200% font, portrait, landscape and multi-window, then restore and read back
every captured setting.

Verify:

- first-install time is unchanged;
- streak, missed-item queue and progress survive;
- 今日 → challenge → 返回 works;
- four tabs render and never overflow;
- both 墨黑 and 紙白 remain readable;
- force-stop/relaunch persists progress;
- airplane-mode cold start keeps the learning flow usable;
- the update panel reports current or a valid higher release;
- the App's own update flow downloads and verifies the candidate, Android says
  **Update**, and the installed base APK matches public R2 bytes;
- `firstInstallTime`, app-data inode, canonical account session, progress,
  outbox and content version survive on the selected phone;
- `pm list packages` contains exactly `net.bdfz.lunyu`, never
  `net.bdfz.lunyu.debug` or another legacy sibling;
- no `FATAL EXCEPTION`, `AndroidRuntime` or ANR is present in the scoped
  `logcat` run.

Authenticated acceptance must use the canonical real account from
`/Users/ylsuen/.secrets.env` by default:

- require `SEIUE_USERNAME` and `SEIUE_PASSWORD`; fail closed if either is
  missing or rejected instead of falling back to a fake account;
- load the values only into the controlled browser/WebView login form; never
  place them in command arguments, stdout, screenshots, recordings, reports or
  repository files;
- use the smallest non-scoring or idempotent learning canary, then read back the
  browser/App state, source record and User Center projection;
- retain the append-only evidence and report only aggregate status, never the
  account identity or raw student content;
- do not retry a rejected login repeatedly or trigger avoidable account
  lockouts.

Anonymous/offline checks and unit/static tests stay credential-free. “Use the
env account” applies whenever a gate claims login, authenticated sync, account
return, sign-out or cross-restart server persistence.

Current 2026-07-28 v1.1.1 result:

- the canonical env account passed login, automatic App return, authenticated
  UI, progress/event writes, server readback and immediate cold-restart
  persistence on a physical OnePlus IN2020 (Android 11 / API 30);
- the same authenticated chain passed on a Pixel Tablet API 35 AVD, including
  both 1280×800 and 800×1280 CSS viewports with no horizontal overflow;
- User Center cancellation returns directly to the bundled App, and the App
  back sequence is secondary view → 今日 → exit; scoped logs contained no ANR,
  input-dispatch timeout or fatal exception;
- the signed v1.1.1 APK upgraded over v1.1.0 with the first-install timestamp
  unchanged and a paper-theme non-scoring canary preserved;
- the real-account checks ran on the v1.1.1 debug acceptance build so WebView
  state could be read without exposing credentials. The signed production APK
  separately passed upgrade, launch and User Center cancellation/back checks
  with WebView debugging disabled.

The historical Pixel Tablet API 35 AVD is supplemental compatibility evidence
only. Promotion requires the selected physical phone to pass the reversible
expanded-layout and settings-restore gate above.

Current 2026-07-29 v1.1.3 emulator checkpoint:

- the exact public candidate is `12,574,288` bytes, SHA-256
  `df1dd331a742cfbe1bafaa8803599c47edaadab6201430d1002f653ff959530e`;
- the native verifier accepted only the same package, signer and higher code;
- Android displayed an **Update** action, not a new install;
- the in-App code 4 → code 5 replacement preserved `firstInstallTime`, app-data
  inode and the paper-theme canary, with one canonical package and no debug
  sibling;
- cold start and system Back completed with no scoped fatal or ANR rows;
- one selected physical phone, real env-account return/sync, and the same-phone
  reversible expanded-layout/settings-restore gate remain release blockers.

## 6. R2 self-update publication

The bucket CORS policy is intentionally narrow:

- origin: `https://ly.bdfz.net`
- methods: `GET`, `HEAD`
- exposed: `Content-Length`, `ETag`, `Last-Modified`

Review before applying:

```bash
wrangler r2 bucket cors list blog-images
wrangler r2 bucket cors set blog-images \
  --file release/r2-cors.json
```

Publish in fail-closed order:

1. new content-addressed APK;
2. matching immutable `release.json`;
3. optional `latest.apk` convenience alias;
4. `latest.json` last.

Example:

```bash
wrangler r2 object put \
  blog-images/apps/lunyu-battle/releases/v<VERSION>/<HASH8>/lunyu-battle-v<VERSION>.apk \
  --file=release/lunyu-battle-v<VERSION>.apk \
  --content-type=application/vnd.android.package-archive \
  --content-disposition='attachment; filename="lunyu-battle-v<VERSION>.apk"' \
  --cache-control='public, max-age=31536000, immutable' \
  --remote --force

wrangler r2 object put \
  blog-images/apps/lunyu-battle/releases/v<VERSION>/<HASH8>/release.json \
  --file=release/latest.json \
  --content-type='application/json; charset=utf-8' \
  --cache-control='public, max-age=31536000, immutable' \
  --remote --force

wrangler r2 object put blog-images/apps/lunyu-battle/latest.json \
  --file=release/latest.json \
  --content-type='application/json; charset=utf-8' \
  --cache-control='no-cache, max-age=60' \
  --remote --force
```

Never overwrite a content-addressed URL after a portal or client can see it.
If a pre-release candidate was fetched before its bytes were final, create a
new hash path and update the manifest.

Public readback must download the APK again and compare byte count and SHA-256;
an R2 upload success message alone is not acceptance.

## 7. Portal publication

Use the exact immutable APK URL in both portal sources.

For `i.rdfzer.com`:

```bash
cd /Users/ylsuen/CF/allinone-pages
npm test
wrangler pages deploy public --project-name allinone \
  --branch <PREVIEW_BRANCH> --commit-dirty=true
VERIFY_BASE_URL=<PREVIEW_URL> npm run verify:live
wrangler pages deploy public --project-name allinone \
  --branch main --commit-dirty=true
VERIFY_BASE_URL=https://i.rdfzer.com npm run verify:live
```

For `rdfz.net`:

```bash
cd /Users/ylsuen/CF/rdfz-net-entry
npm test
wrangler deploy --dry-run --outdir /private/tmp/rdfz-net-entry-dry-run
wrangler deploy
```

Verify both sites in a real browser at desktop and 390×844. Check exact href,
visibility, at least 44px mobile touch height, no horizontal overflow and no
console errors. Preserve the RDFZ tree at 54 leaf nodes; the APK control is not
a canopy node.

## 8. GitHub release

Only after the R2 readback is exact:

1. commit the Android source, release JSON and signed APK;
2. push the current branch;
3. create tag/release `v<VERSION>`;
4. attach the same APK;
5. put SHA-256, size, signing fingerprint, Android API range, R2 immutable URL
   and known limitations in the release notes;
6. download the GitHub asset once and compare its SHA-256.

## 9. Health probes

```bash
curl -fsS https://img.bdfz.net/apps/lunyu-battle/latest.json | jq .
curl -fsSI \
  https://img.bdfz.net/apps/lunyu-battle/releases/v<VERSION>/<HASH8>/lunyu-battle-v<VERSION>.apk
curl -fsS https://i.rdfzer.com/ | rg '義戰論語安卓版'
curl -fsS https://rdfz.net/ | rg '論語 APK'
```

The app is healthy when the metadata validates, the immutable APK matches,
both portals expose the same URL, and the installed app reports the expected
current/higher status without blocking offline study.

## 10. Rollback

R2 objects are append-only release evidence. Do not delete or overwrite a
content-addressed APK to roll back.

- Bad `latest.json`: repoint it to a known-good compatible release. Never
  advertise a lower `versionCode` as an update.
- Bad installed APK: rebuild the last-good source as a new higher version code
  and sign with the same key. Android will not replace a higher installed code
  with a lower one.
- Bad portal link: restore the prior Pages/Worker deployment or remove only the
  new link and redeploy.
- Bad CORS policy: restore the reviewed prior CORS document. Do not delete the
  bucket policy until all Android update consumers are rescanned.
- Signing-key loss: stop. Do not publish a differently signed APK under the
  same package id.

Current rollback anchors are recorded in the canonical operations report and
must be refreshed after every deployment.

## 11. Resource location and restore

- Canonical Android source: `/Users/ylsuen/CF/lunyu-battle-android`.
- The accepted source commit, signed APK, signing fingerprint, immutable R2
  object, `latest.json`, GitHub release, and portal links form one release
  receipt; none alone is a complete restore authority.
- Signing material remains in the approved secret/signing location and must
  never be copied into this manual, reports, chat, or Git.
- Before deleting any local release artifact, record its exact byte count and
  SHA-256, prove R2 and GitHub download equality, perform an isolated source
  checkout/build or accepted artifact restore, and update `PROJECT_STATE.md`.
- No path-preserving archive receipt is asserted by this section. Until an
  accepted receipt and tested hydrate command are recorded, local source and
  unique signing/release evidence must remain in place.
- Restore verification repeats static checks, signer/package/version checks,
  immutable download equality, install/in-place-upgrade acceptance, and both
  portal readbacks before the restored release can be used.
