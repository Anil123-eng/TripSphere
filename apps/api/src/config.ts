import { z } from 'zod';

const isTest = process.env.NODE_ENV === 'test';

const jwtSecretSchema = (() => {
  const base = z.string().min(32);
  if (isTest) return base.default('test-access-secret-do-not-use-in-production-32bytes-dev');
  return base;
})();

const jwtRefreshSecretSchema = (() => {
  const base = z.string().min(32);
  if (isTest) return base.default('test-refresh-secret-do-not-use-in-production-32bytes-dev');
  return base;
})();

// Allowed browser origins for CORS. Accepts a comma-separated list and
// normalizes each entry by trimming whitespace and removing trailing slashes,
// because browsers send the Origin header without a trailing slash.
const webOriginsSchema = z
  .string()
  .default('http://localhost:3008')
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  )
  .refine(
    (origins) => origins.length > 0 && origins.every((origin) => z.string().url().safeParse(origin).success),
    { message: 'WEB_URL must be a valid URL or a comma-separated list of valid URLs' }
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4008),
  API_BASE_URL: z.string().url().default('http://localhost:4008'),
  WEB_URL: webOriginsSchema,
  PRICING_SERVICE_URL: z.string().url().default('http://localhost:8001'),
  SEARCH_SERVICE_URL: z.string().url().default('http://localhost:8002'),
  DATABASE_URL: z.string().min(1),
  PG_TEST_DATABASE: z.string().optional(),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: jwtSecretSchema,
  JWT_REFRESH_SECRET: jwtRefreshSecretSchema,
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().default(12),
  SESSION_COOKIE_NAME: z.string().default('trip_sess'),
  SESSION_COOKIE_SECURE: z.coerce.boolean().default(false),
  SESSION_COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  PAYMENT_SANDBOX_BASE_URL: z.string().url().default('http://localhost:4008/api/v1/sandbox'),
  PAYMENT_SANDBOX_API_KEY: z.string().min(1).default('test_sk_replace_me'),
  PAYMENT_WEBHOOK_SECRET: z.string().min(1).default('whsec_replace_me'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().email().default('no-reply@tripsphere.local'),
  ENABLE_EMAIL_NOTIFICATIONS: z.coerce.boolean().default(true),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  LOG_FORMAT: z.enum(['json', 'pretty']).default('json')
});

type Env = z.infer<typeof envSchema>;

let env: Env;

export function getConfig(): Env {
  if (env) return env;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  env = parsed.data;
  return env;
}

export const config = getConfig();
