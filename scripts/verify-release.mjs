import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'

const [manifestPath, apkPath] = process.argv.slice(2)

if (!manifestPath || !apkPath) {
  throw new Error('Usage: node scripts/verify-release.mjs <manifest.json> <apk>')
}

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const apk = await readFile(apkPath)
const apkStat = await stat(apkPath)
const sha256 = createHash('sha256').update(apk).digest('hex')

const expected = {
  schema: 'bdfz-android-update-v1',
  appId: 'net.bdfz.lunyu',
  version: '1.1.0',
  versionCode: 2,
  minAndroidApi: 23,
  sha256,
  size: apkStat.size,
}

for (const [field, value] of Object.entries(expected)) {
  if (manifest[field] !== value) {
    throw new Error(`${field} mismatch: expected ${value}, received ${manifest[field]}`)
  }
}

const expectedName = basename(apkPath)
const url = new URL(manifest.apkUrl)
if (
  url.protocol !== 'https:' ||
  url.hostname !== 'img.bdfz.net' ||
  !url.pathname.startsWith('/apps/lunyu-battle/releases/v1.1.0/') ||
  !url.pathname.endsWith(`/${expectedName}`)
) {
  throw new Error(`apkUrl is outside the immutable release path: ${manifest.apkUrl}`)
}

if (
  Number.isNaN(Date.parse(manifest.publishedAt)) ||
  !Array.isArray(manifest.releaseNotes) ||
  manifest.releaseNotes.length === 0 ||
  typeof manifest.mandatory !== 'boolean'
) {
  throw new Error('Release metadata is incomplete')
}

console.log(
  JSON.stringify({
    valid: true,
    version: manifest.version,
    versionCode: manifest.versionCode,
    size: manifest.size,
    sha256: manifest.sha256,
    apkUrl: manifest.apkUrl,
  }),
)
