import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // GitHub Pages hosts this project below the repository path. Keep root
  // paths for the existing preview host and local development.
  base: process.env.GITHUB_PAGES === 'true' ? '/sayad-mohammedia/' : '/',
  // The preview hostname of this VM changes after a restore, so allow the
  // platform domain instead of one fixed host.
  server: { host: '0.0.0.0', port: 3000, allowedHosts: ['.agent37.app', '.freebuff.site'] },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts: ['.agent37.app', '.freebuff.site'] },
})
