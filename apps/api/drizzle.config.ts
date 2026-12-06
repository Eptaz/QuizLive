import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// Le .env est à la racine du dépôt (partagé avec docker-compose).
const envPath = new URL('../../.env', import.meta.url);
if (existsSync(envPath)) process.loadEnvFile(envPath);

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
});
