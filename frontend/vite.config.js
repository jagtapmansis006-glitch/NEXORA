import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
    allowedHosts: [
      'royal-region-partially-rate.trycloudflare.com',
      'africa-construction-accomplish-skin.trycloudflare.com',
    ],
  },
})
