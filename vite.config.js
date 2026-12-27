import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
// base './': o app funciona em qualquer endereço (GitHub Pages em /PYSK_gestao/, Netlify na raiz ou outro)
// Duas entradas: o app (index.html) e o protótipo de UI/UX isolado (prototipo/index.html), que não usa banco nem login
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), prototipo: resolve(__dirname, 'prototipo/index.html') } },
  },
})
