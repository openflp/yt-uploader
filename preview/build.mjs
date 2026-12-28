import { build } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const at = (p) => new URL(p, import.meta.url).pathname
await build({ configFile: false, root: at('.'), plugins: [react(), tailwindcss()], publicDir: false,
  resolve: { alias: { '@shared': at('../shared'), '@': at('../src/renderer/src') } },
  build: { outDir: '/tmp/pv', emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false,
    rollupOptions: { input: at('entry.ts'), output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'app.js' } } } })
const dir = '/tmp/pv/', files = readdirSync(dir, { recursive: true })
const read = (e) => files.filter((f) => f.endsWith(e)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
writeFileSync('/mnt/user-data/outputs/video-studio.html', `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Video Studio — макет</title><meta name="claude:search" content="Mockup of a video, audio and Shorts downloader with a library sidebar, download settings, plugins and a queue panel, filled with demo data."><style>${read('.css')}
html,body{height:100%;margin:0}.cet-titlebar{width:100%}body{display:flex;flex-direction:column}@media(min-width:761px){body{min-width:900px}}#root{flex:1;min-height:0}</style></head><body><div id="root"></div><script>${read('.js').replace(/<\/script/g, '<\\/script')}</script></body></html>`)
