export function logError(event: string, error: unknown) {
  console.error(JSON.stringify({
    level: 'error', event, at: new Date().toISOString(),
    kind: error instanceof Error ? error.name : 'UnknownError',
    code: typeof error === 'object' && error && 'code' in error ? String(error.code) : undefined,
  }));
}
