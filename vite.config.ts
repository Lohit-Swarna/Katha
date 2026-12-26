import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { kathaContent } from './scripts/content-plugin.ts'

// All of the owner's Pages sites share one address, so this one lives under /katha/.
const base = process.env.BASE_PATH ?? '/katha/'
// All Pages sites of one owner share a browser origin, so everything stored is named katha… (staging: katha:staging:…).
const prefix = process.env.DEPLOY_ENV === 'staging' ? 'katha:staging:' : 'katha:'

export default defineConfig({
  base,
  // Inlined fonts or images would need `data:` in the content security policy.
  build: { assetsInlineLimit: 0 },
  define: { __STORAGE_PREFIX__: JSON.stringify(prefix) },
  plugins: [
    react(),
    tailwindcss(),
    kathaContent(),
    { name: 'katha-html', transformIndexHtml: (html) => html.replaceAll('%KATHA_PREFIX%', prefix) },
  ],
})
