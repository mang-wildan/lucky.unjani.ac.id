function envInt(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isInteger(value) ? value : fallback;
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  host: process.env.HOST || '127.0.0.1',
  port: envInt('PORT', 3000),
  trustProxy: ['1', 'true'].includes(String(process.env.TRUST_PROXY).toLowerCase()),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: envInt('DB_PORT', 3306),
    user: process.env.DB_USER || 'undian_app',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'unjani_undian',
    connectionLimit: envInt('DB_POOL_SIZE', 10)
  },
  session: {
    secret: process.env.SESSION_SECRET || '',
    name: process.env.SESSION_NAME || 'unjani.sid',
    hours: envInt('SESSION_HOURS', 8)
  }
};
