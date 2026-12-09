import { existsSync } from 'node:fs';

// En local, les variables viennent du .env à la racine du dépôt.
// En production, elles seront injectées par l'environnement (Docker, etc.).
const envPath = new URL('../../../.env', import.meta.url);
if (existsSync(envPath)) process.loadEnvFile(envPath);

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name} (voir le README)`);
  }
  return value;
}

export const config = {
  port: Number(process.env.API_PORT ?? 3000),
  databaseUrl: required('DATABASE_URL'),
};
