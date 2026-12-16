import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
   base: '/crowdwatch-kloudspot/',
  plugins: [react(), tailwindcss()],
  server: { port: 5173, open: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    env: {
      VITE_API_BASE_URL: 'http://api.test.invalid',
      VITE_SOCKET_URL: 'http://api.test.invalid',
    },
    setupFiles: ['src/test/setup.js'],
    restoreMocks: true,
  },
});
