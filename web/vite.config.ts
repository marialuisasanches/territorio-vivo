import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// base './' deixa o build funcionar em qualquer pasta da hospedagem
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
