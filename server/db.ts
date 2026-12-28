import pg from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import * as schema from '@shared/schema';
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if(!connectionString) throw new Error('Configure DATABASE_URL ou POSTGRES_URL');
export const pool = new pg.Pool({connectionString, max:3, idleTimeoutMillis:10000, connectionTimeoutMillis:12000});
pool.on('error', err=>console.error('PostgreSQL',err.name));
export const db = drizzle(pool,{schema});
