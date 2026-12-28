import { defineConfig } from 'vite';
import { resolve } from 'path';

// Config for the content script only. No React here: this bundle runs in every
// page the user opens, so the card is plain DOM.
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, './src')
    }
  },
  // Static assets are copied by the page build; this pass emits only the script.
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, 'src/content/content-script.ts'),
      output: {
        format: 'iife',
        entryFileNames: 'content-script.js',
        inlineDynamicImports: true // Inline all imports for IIFE
      }
    }
  }
});
