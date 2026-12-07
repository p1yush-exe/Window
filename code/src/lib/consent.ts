import { POLICY_VERSION } from '@/legal/policy'

/**
 * Device-storage consent. Window uses no cookies or trackers; everything it keeps on the
 * device is strictly necessary except the optional on-device metrics, which stay off
 * until the person opts in.
 */
export interface StorageChoice {
  metrics: boolean
  decidedAt: number
  version: string
}

const KEY = 'window.consent.v1'
const listeners = new Set<() => void>()

export function getStorageChoice(): StorageChoice | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as Partial<StorageChoice>
    if (typeof c.metrics !== 'boolean' || typeof c.decidedAt !== 'number') return null
    return { metrics: c.metrics, decidedAt: c.decidedAt, version: c.version ?? POLICY_VERSION }
  } catch {
    return null
  }
}

export function setStorageChoice(metrics: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ metrics, decidedAt: Date.now(), version: POLICY_VERSION }))
    if (!metrics) localStorage.removeItem('window.telemetry.v1')
  } catch {
    /* storage unavailable: nothing is kept anyway */
  }
  for (const l of listeners) l()
}

export function onStorageChoiceChange(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export const metricsAllowed = () => getStorageChoice()?.metrics === true

/** Consent record stored on the profile: which policy version was agreed to, and when. */
export function consentRecord() {
  return { termsVersion: POLICY_VERSION, privacyVersion: POLICY_VERSION, agreedAt: Date.now() }
}
