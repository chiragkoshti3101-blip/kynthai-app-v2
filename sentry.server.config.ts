import * as Sentry from "@sentry/nextjs";
import { errorOptions } from './src/lib/error-privacy';

const sentryDsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

// With no DSN, the Next.js request error hook still reports to runtime logs.
Sentry.init({
  dsn: sentryDsn,
  environment: process.env.NODE_ENV || 'production',
  release: process.env.npm_package_version || '0.0.0',
  enabled: !!sentryDsn && process.env.NODE_ENV === 'production',
  ...errorOptions('server'),
});
