import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, readFile, readdir, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packageJson = JSON.parse(await readFile(resolve(repoRoot, 'package.json'), 'utf8'))
const [manifestArgument, apkArgument] = process.argv.slice(2)
const manifestPath = resolve(repoRoot, manifestArgument || 'release/latest.json')
const apkPath = resolve(
  repoRoot,
  apkArgument || `release/lunyu-battle-v${packageJson.version}.apk`,
)

const APP_ID = 'net.bdfz.lunyu'
const MIN_ANDROID_API = 23
const TARGET_ANDROID_API = 35
const SIGNER_SHA256 = 'af5dc4ce993b86581953f26cb5d1dd395a74d891c02ed7b99ddff8ac639e81a2'

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const apk = await readFile(apkPath)
const apkStat = await stat(apkPath)
const sha256 = createHash('sha256').update(apk).digest('hex')
const updateSource = await readFile(resolve(repoRoot, 'src/native/update.ts'), 'utf8')
const gradleSource = await readFile(resolve(repoRoot, 'android/app/build.gradle'), 'utf8')

const sourceVersion = requiredMatch(
  updateSource,
  /export const CURRENT_VERSION = "([^"]+)"/,
  'CURRENT_VERSION',
)
const sourceVersionCode = Number(
  requiredMatch(
    updateSource,
    /export const CURRENT_VERSION_CODE = (\d+)/,
    'CURRENT_VERSION_CODE',
  ),
)
const gradleVersion = requiredMatch(
  gradleSource,
  /versionName "([^"]+)"/,
  'Gradle versionName',
)
const gradleVersionCode = Number(
  requiredMatch(gradleSource, /versionCode (\d+)/, 'Gradle versionCode'),
)

const expected = {
  schema: 'bdfz-android-update-v1',
  appId: APP_ID,
  version: packageJson.version,
  versionCode: sourceVersionCode,
  minAndroidApi: MIN_ANDROID_API,
  sha256,
  size: apkStat.size,
}

for (const [field, value] of Object.entries(expected)) {
  if (manifest[field] !== value) {
    throw new Error(`${field} mismatch: expected ${value}, received ${manifest[field]}`)
  }
}
if (
  sourceVersion !== packageJson.version ||
  gradleVersion !== packageJson.version ||
  gradleVersionCode !== sourceVersionCode
) {
  throw new Error(
    `source version mismatch: package=${packageJson.version} update=${sourceVersion}/${sourceVersionCode} gradle=${gradleVersion}/${gradleVersionCode}`,
  )
}

const url = new URL(manifest.apkUrl)
const pathMatch = url.pathname.match(
  new RegExp(
    `^/apps/lunyu-battle/releases/v${escapeRegex(packageJson.version)}/([a-f0-9]{8,64})/lunyu-battle-v${escapeRegex(packageJson.version)}\\.apk$`,
  ),
)
if (
  url.protocol !== 'https:' ||
  url.hostname !== 'img.bdfz.net' ||
  url.port !== '' ||
  url.username !== '' ||
  url.password !== '' ||
  url.search !== '' ||
  url.hash !== '' ||
  !pathMatch ||
  !sha256.startsWith(pathMatch[1])
) {
  throw new Error(`apkUrl is outside the immutable content-addressed release path: ${manifest.apkUrl}`)
}

if (
  Number.isNaN(Date.parse(manifest.publishedAt)) ||
  !Array.isArray(manifest.releaseNotes) ||
  manifest.releaseNotes.length === 0 ||
  manifest.releaseNotes.length > 8 ||
  manifest.releaseNotes.some((note) => typeof note !== 'string' || note.length > 120) ||
  typeof manifest.mandatory !== 'boolean'
) {
  throw new Error('Release metadata is incomplete')
}

const buildTools = await findBuildTools()
const [{ stdout: badging }, { stdout: permissions }, { stdout: signing }] = await Promise.all([
  execFileAsync(buildTools.aapt, ['dump', 'badging', apkPath], { maxBuffer: 2 * 1024 * 1024 }),
  execFileAsync(buildTools.aapt, ['dump', 'permissions', apkPath], { maxBuffer: 2 * 1024 * 1024 }),
  execFileAsync(buildTools.apksigner, ['verify', '--verbose', '--print-certs', apkPath], {
    maxBuffer: 2 * 1024 * 1024,
  }),
])

const packageLine = requiredMatch(
  badging,
  /package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/,
  'APK package line',
)
const packageFields = badging.match(
  /package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/,
)
if (
  !packageFields ||
  packageFields[1] !== APP_ID ||
  Number(packageFields[2]) !== sourceVersionCode ||
  packageFields[3] !== packageJson.version
) {
  throw new Error(`APK identity mismatch: ${packageLine}`)
}
if (
  Number(requiredMatch(badging, /sdkVersion:'(\d+)'/, 'APK minSdk')) !== MIN_ANDROID_API ||
  Number(requiredMatch(badging, /targetSdkVersion:'(\d+)'/, 'APK targetSdk')) !== TARGET_ANDROID_API
) {
  throw new Error('APK SDK range mismatch')
}
for (const permission of [
  'android.permission.INTERNET',
  'android.permission.REQUEST_INSTALL_PACKAGES',
]) {
  if (!permissions.includes(`name='${permission}'`)) {
    throw new Error(`APK is missing required permission ${permission}`)
  }
}
for (const scheme of ['v1', 'v2', 'v3']) {
  const line = signing
    .split('\n')
    .find((value) => value.startsWith(`Verified using ${scheme} scheme`))
  if (!line?.endsWith(': true')) throw new Error(`APK ${scheme} signing verification failed`)
}
if (!signing.includes('Number of signers: 1')) {
  throw new Error('APK must have exactly one signer')
}
const signer = requiredMatch(
  signing,
  /^[^\n]*Signer[^\n]*certificate SHA-256 digest: ([a-fA-F0-9]{64})$/m,
  'APK signer SHA-256',
).toLowerCase()
if (signer !== SIGNER_SHA256) {
  throw new Error(`APK signer mismatch: expected ${SIGNER_SHA256}, received ${signer}`)
}

console.log(
  JSON.stringify({
    valid: true,
    version: manifest.version,
    versionCode: manifest.versionCode,
    packageName: APP_ID,
    signerSha256: signer,
    minAndroidApi: MIN_ANDROID_API,
    targetAndroidApi: TARGET_ANDROID_API,
    size: manifest.size,
    sha256: manifest.sha256,
    apkUrl: manifest.apkUrl,
  }),
)

function requiredMatch(value, pattern, label) {
  const match = value.match(pattern)
  if (!match) throw new Error(`${label} not found`)
  return match[1]
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function findBuildTools() {
  const explicitAapt = process.env.AAPT_BIN
  const explicitApksigner = process.env.APKSIGNER_BIN
  if (explicitAapt && explicitApksigner) {
    await Promise.all([access(explicitAapt), access(explicitApksigner)])
    return { aapt: explicitAapt, apksigner: explicitApksigner }
  }

  const androidHome =
    process.env.ANDROID_HOME ||
    process.env.ANDROID_SDK_ROOT ||
    '/opt/homebrew/share/android-commandlinetools'
  const buildToolsRoot = resolve(androidHome, 'build-tools')
  const versions = (await readdir(buildToolsRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => right.localeCompare(left, undefined, { numeric: true }))

  for (const version of versions) {
    const aapt = resolve(buildToolsRoot, version, 'aapt')
    const apksigner = resolve(buildToolsRoot, version, 'apksigner')
    try {
      await Promise.all([access(aapt), access(apksigner)])
      return { aapt, apksigner }
    } catch {
      // Try the next installed build-tools version.
    }
  }
  throw new Error(`Android build tools not found under ${buildToolsRoot}`)
}
