import { Capacitor } from '@capacitor/core'

export const isApp = () => Capacitor.isNativePlatform()
export const isWeb = () => !Capacitor.isNativePlatform()

/** Only advertise a signed release explicitly approved for distribution. */
const download = import.meta.env.VITE_APK_URL as string | undefined
export const APK_URL = download?.startsWith('https://') ? download : ''
