import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({mode}) => mode === 'laravel' ? {
  resolve: { alias: { '@plld/session': fileURLToPath(new URL('./src/store/portal.mjs', import.meta.url)) } },
  plugins:[react()],
  base:'/build/',
  publicDir:false,
  build:{
    manifest:'manifest.json',
    outDir:'public/build',
    chunkSizeWarningLimit:1600,
    rollupOptions:{
      input:['src/main.jsx','resources/css/projects.css'],
      output:{
        manualChunks(id){
          if(!id.includes('node_modules'))return undefined
          if(id.includes('pdfmake'))return 'export-pdf'
          if(id.includes('exceljs'))return 'export-excel'
          if(id.includes('jszip')||id.includes('file-saver'))return 'export-doc'
          if(id.includes('react')||id.includes('lucide-react'))return 'vendor-ui'
          return undefined
        },
      },
    },
  },
} : {
  resolve: { alias: { '@plld/session': fileURLToPath(new URL('./src/store/api.mjs', import.meta.url)) } },
  plugins:[react(), viteSingleFile()],
  publicDir:false,
  base:'./',
  build:{outDir:'dist',assetsInlineLimit:100000000},
})
