import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { kathaContent } from './scripts/content-plugin.ts'

// All of the owner's Pages sites share one address, so this one lives under /katha/.
const base = process.env.BASE_PATH ?? '/katha/'

export default defineConfig({
  base,
  // Inlined fonts or images would need `data:` in the content security policy.
  build: { assetsInlineLimit: 0 },
  plugins: [react(), tailwindcss(), kathaContent()],
})
