import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  base: './',
  // Pre-bundling the SDK breaks the URL of its encryption worker in `vite dev`, which freezes the page.
  optimizeDeps: { exclude: ['@zama-fhe/sdk'] },
});
