import { defineConfig } from 'vite';
export default defineConfig({base:'./',build:{outDir:'dist',emptyOutDir:true,rollupOptions:{input:{popup:'popup.html',options:'options.html',worker:'src/worker.ts'},output:{entryFileNames:'[name].js',chunkFileNames:'chunks/[name]-[hash].js'}}}});
