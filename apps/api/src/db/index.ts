import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { config } from '../config';
import * as schema from './schema';

/** Pool de connexions : quelques connexions TCP ouvertes vers Postgres, réutilisées. */
export const pool = new pg.Pool({ connectionString: config.databaseUrl });

export const db = drizzle({ client: pool, schema });
export type Db = typeof db;
