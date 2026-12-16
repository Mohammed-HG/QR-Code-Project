import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:3200', '/qr': 'http://127.0.0.1:3200', '/r': 'http://127.0.0.1:3200' } },
  build: { sourcemap: false },
  test: { environment: 'jsdom', setupFiles: './src/test-setup.js', restoreMocks: true },
});
