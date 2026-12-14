import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Admin runs on its own port so it can run next to Portfolio (5173).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Fixed port: the website and the Server .env point to this address.
  server: { port: 5174, strictPort: true },
})
