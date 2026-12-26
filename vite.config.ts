import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  // The preview hostname of this VM changes after a restore, so allow the
  // platform domain instead of one fixed host.
  server: { host: '0.0.0.0', port: 3000, allowedHosts: ['.agent37.app', '.freebuff.site'] },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts: ['.agent37.app', '.freebuff.site'] },
})
