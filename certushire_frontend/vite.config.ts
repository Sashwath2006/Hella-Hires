import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // 0.0.0.0 is required for Docker
    host: '0.0.0.0', 
    port: 5173,
    watch: {
      // Use polling for hot-reloading in Docker
      usePolling: true, 
    },
    proxy: {
      '/api': {
        target: process.env.VITE_API_BASE_URL,
        changeOrigin: true,
      },
    },
  },
})