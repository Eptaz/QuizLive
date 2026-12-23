import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Adresse de l'API Node en développement.
const API_URL = 'http://localhost:3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true, // écoute sur le réseau local : les téléphones peuvent rejoindre en Wi-Fi
    // Le navigateur ne parle qu'au serveur Vite (même origine, donc pas de CORS).
    // Vite relaie /api et /socket.io vers l'API Node, comme le fera un reverse proxy en prod.
    proxy: {
      '/api': API_URL,
      '/socket.io': { target: API_URL, ws: true },
    },
  },
});
