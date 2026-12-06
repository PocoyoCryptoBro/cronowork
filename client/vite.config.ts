import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Rutas relativas: funciona igual servido por el backend que dentro del APK
  base: './',
  server: {
    host: true,
    port: 5173,
    // En desarrollo, /api se redirige al backend local
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
