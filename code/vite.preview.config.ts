import { defineConfig, mergeConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { cpSync } from 'node:fs'
import base from './vite.config.ts'

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const targets = new Set(['@/lib/db','@/lib/payments','@/features/auth/AuthProvider','@/features/auth/LoginSheet','@/features/reports/ReportButton'])

export default defineConfig(mergeConfig(base, {
  build: {outDir:'dist-preview'},
  plugins:[{
    name:'window-local-preview',
    enforce:'pre',
    transform(code: string, id: string) {
      const path = id.replaceAll('\\\\','/')
      if (!/\/src\/.*\.tsx?$/.test(path)) return
      if (path.endsWith('/src/main.tsx')) return code.replace("from './App'", "from './preview/Preview'")
      if (path.endsWith('/preview/state.ts')) return
      return code.replace(/from '(@\/[^']+)'/g, (line, dep) =>
        targets.has(dep) ? "from '@/preview/state'" : line)
    },
    generateBundle(_:unknown, files: Record<string,{code?:string; modules?:object}>) {
      for (const entry of Object.values(files)) {
        if (entry.code && /firestore\.googleapis|identitytoolkit|checkout\.razorpay|firebaseapp\.com/.test(entry.code)) {
          throw new Error('Preview must not include hosted backend clients ' + Object.keys(entry.modules ?? {}).filter((id) => id.includes('/src/') && !id.includes('node_modules')).join(','))
        }
      }
    },
    closeBundle() { cpSync(file('./src/preview/art'),file('./dist-preview'),{recursive:true}) },
  }],
}))
