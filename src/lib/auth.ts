export function sameSite(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = request.headers.get('origin');
  if (!origin || origin === new URL(request.url).origin) return true;
  const configuredOrigin = process.env.APP_URL;
  if (!configuredOrigin) return false;
  try {
    return origin === new URL(configuredOrigin).origin;
  } catch {
    return false;
  }
}
