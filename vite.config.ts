import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // The preview hostname of this VM changes after a restore, so allow the
  // platform domain instead of one fixed host.
  server: { host: '0.0.0.0', port: 3000, allowedHosts: ['.agent37.app', '.freebuff.site'] },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts: ['.agent37.app', '.freebuff.site'] },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/maplibre-gl')) return 'maplibre';
          if (id.includes('node_modules/@supabase')) return 'supabase';
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react-vendor';
          if (id.includes('/src/data/fishDatabase')) return 'fish-data';
          return undefined;
        },
      },
    },
  },
})
