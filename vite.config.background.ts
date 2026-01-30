import { defineConfig } from 'vite';
import { resolve } from 'path';

// Config for background script only
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, './src')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, 'src/background/service-worker.ts'),
      output: {
        format: 'iife',
        entryFileNames: 'background.js',
        inlineDynamicImports: true // Inline all imports for IIFE
      }
    }
  }
});

