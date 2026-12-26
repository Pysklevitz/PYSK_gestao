import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// base './': o app funciona em qualquer endereço (GitHub Pages em /PYSK_gestao/, Netlify na raiz ou outro)
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 1500 } })
