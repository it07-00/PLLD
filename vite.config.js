import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({mode}) => mode === 'laravel' ? {
  plugins:[react()],
  base:'/build/',
  publicDir:false,
  build:{
    manifest:'manifest.json',
    outDir:'public/build',
    rollupOptions:{input:['src/main.jsx','resources/css/projects.css']},
  },
} : {
  plugins:[react(), viteSingleFile()],
  publicDir:false,
  base:'./',
  build:{outDir:'dist',assetsInlineLimit:100000000},
})
