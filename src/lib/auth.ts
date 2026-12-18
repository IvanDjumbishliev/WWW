export function sameSite(request: Request) {
  const origin = request.headers.get('origin');
  const configuredOrigin = process.env.APP_URL;
  return request.headers.get('sec-fetch-site') !== 'cross-site' &&
    (!origin || origin === new URL(request.url).origin || origin === configuredOrigin);
}
