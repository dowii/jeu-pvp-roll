import { defineConfig } from 'vite';

// Configuration Vite : sert le client en dev sur localhost:5173
export default defineConfig({
  server: {
    port: 5173,
    host: true, // utile pour tester depuis un autre device sur le LAN
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});
