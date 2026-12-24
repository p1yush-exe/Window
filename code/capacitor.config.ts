import type { CapacitorConfig } from '@capacitor/cli'

const preview = process.env.WINDOW_PREVIEW === '1'
const config: CapacitorConfig = {
  ...(preview ? { includePlugins: ['@capacitor/app','@capacitor/haptics','@capacitor/status-bar'] } : {}),
  appId: preview ? 'app.window.shop.preview' : 'app.window.shop',
  appName: preview ? 'Window Preview' : 'Window',
  webDir: preview ? 'dist-preview' : 'dist',
  overrideUserAgent:
    'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    overrideUserAgent:
      'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  },
  plugins: {
    StatusBar: { style: 'LIGHT', backgroundColor: '#f2f3f1' },
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
}

export default config
