export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch('/api' + path, {
    ...options,
    credentials: 'same-origin',
    signal: options.signal
      ? AbortSignal.any([options.signal, timeout])
      : timeout,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'FounderMatch',
      ...options.headers,
    },
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    if (response.status === 401)
      window.dispatchEvent(new Event('session-expired'));
    throw new ApiError(
      data.error || 'Request failed. Please try again.',
      response.status,
    );
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}
export const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.name === 'TimeoutError'
      ? 'The request timed out. Please try again.'
      : error.message
    : 'Something went wrong. Please try again.';
