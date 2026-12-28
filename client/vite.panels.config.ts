import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: resolve(__dirname, '../angular/dist'),
    emptyOutDir: true,
    lib: { entry: resolve(__dirname, 'src/panels.tsx'), formats: ['es'], fileName: () => 'panels.js' },
    rollupOptions: { output: { chunkFileNames: 'pages/[name]-[hash].js' } },
  },
});
