const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

/**
 * Shared by the browser, server and edge setup. Errors only: customer phone
 * numbers, names and addresses must not reach Sentry, so everything that could
 * carry them is off.
 */
export const sentryOptions = {
  dsn,
  enabled: Boolean(dsn),
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
  },
};
