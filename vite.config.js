import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import apiLocal from './vite-api-local.js'

export default defineConfig({
  plugins: [react(), tailwindcss(), apiLocal()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
})