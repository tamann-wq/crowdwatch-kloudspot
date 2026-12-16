import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, open: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    // Unit tests never touch the network: fixed placeholder config, independent of .env.local.
    env: {
      VITE_API_BASE_URL: 'http://api.test.invalid',
      VITE_SOCKET_URL: 'http://api.test.invalid',
    },
    setupFiles: ['src/test/setup.js'],
    restoreMocks: true,
  },
});
