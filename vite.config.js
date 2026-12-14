import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  plugins: [react()],
  optimizeDeps: { include: ['three', 'gsap', 'lucide-react'] },

  build: { target: 'es2022', rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
})
