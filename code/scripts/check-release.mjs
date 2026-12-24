import { readFileSync } from 'node:fs'
import { loadEnv } from 'vite'

const env = loadEnv('production', process.cwd(), 'VITE_')
const operator = JSON.parse(readFileSync(new URL('../src/legal/operator.json', import.meta.url), 'utf8'))
const issues = []
for (const key of [
  'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID', 'VITE_CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_UPLOAD_PRESET',
]) {
  const value = env[key]?.trim()
  if (!value || /^(demo(-|$)|window-dev$|localhost|127\.0\.0\.1|example\.|your[-_])/i.test(value)) issues.push(key)
}
if (env.VITE_USE_EMULATOR && env.VITE_USE_EMULATOR !== 'false') issues.push('VITE_USE_EMULATOR must be false')
if (env.VITE_APK_URL && !/^https:\/\/[^\s]+$/.test(env.VITE_APK_URL)) issues.push('VITE_APK_URL must use HTTPS')
for (const key of ['legalName','officeAddress','customerCarePhone','grievanceOfficer','grievanceDesignation','grievanceEmail']) {
  if (!operator[key]?.trim()) issues.push('src/legal/operator.json → ' + key)
}
if (operator.grievanceEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(operator.grievanceEmail)) issues.push('Invalid grievance email')
if (issues.length) {
  console.error('Release configuration incomplete. See agent/user/fixnow.md.\n' + issues.map((s) => '  - ' + s).join('\n'))
  process.exitCode = 1
} else console.log('Release configuration present. Verify services in staging before publication.')
