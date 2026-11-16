import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// The dev server proxies /api to the annet-oil backend so the browser is
// same-origin with the frontend (matches the nginx setup used in production).
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:8080',
        changeOrigin: true,
      },
      // orion-netvars ("nethub") service — strip the /netvars prefix.
      '/netvars': {
        target: process.env.VITE_NETVARS_TARGET || 'http://10.8.0.30:8184',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/netvars/, ''),
      },
    },
  },
})
