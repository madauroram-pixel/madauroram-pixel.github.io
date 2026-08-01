import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative base -> works on any GitHub Pages URL
  // (user.github.io/repo-name) without hardcoding the repo name.
  base: './',
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        // Kaynak dosya adlarında boşluk / parantez / emoji var.
        // Çıktıyı sade ASCII isimlere çevir ki her sunucuda sorunsuz açılsın.
        assetFileNames: (info) =>
          /\.(jpe?g|png|webp|gif|avif)$/i.test(info.name || '')
            ? 'assets/img-[hash][extname]'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
})
