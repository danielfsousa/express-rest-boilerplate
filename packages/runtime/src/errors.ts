export function toErrorMessage(error: unknown, fallback = 'An unexpected error occurred'): string {
  if (typeof error === 'string' && error.trim().length > 0) {
    return error;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.trim().length > 0
  ) {
    return error.message;
  }
  return fallback;
}
