import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL || '');

export { sql };

// Helper function to run queries
export async function query<T>(queryText: string, params?: any[]): Promise<T[]> {
  try {
    const result = await sql(queryText, params);
    return result as T[];
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

// Helper for single row queries
export async function queryOne<T>(queryText: string, params?: any[]): Promise<T | null> {
  const results = await query<T>(queryText, params);
  return results[0] || null;
}
