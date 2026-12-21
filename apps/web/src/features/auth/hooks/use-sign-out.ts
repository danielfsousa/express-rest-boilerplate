import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { authClient } from '#/lib/auth-client.ts';
import { captureWebException } from '#/lib/sentry.ts';

export interface UseSignOutResult {
  signingOut: boolean;
  signOut: () => Promise<void>;
}

/**
 * Signs the current user out via Better Auth, capturing transport or response
 * errors and only clearing cached queries and redirecting on success.
 */
export function useSignOut(source: string): UseSignOutResult {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut(): Promise<void> {
    setSigningOut(true);
    try {
      const result = await authClient.signOut();
      if (hasClientError(result)) {
        captureWebException(result.error, { source, action: 'signOut' });
        return;
      }
      queryClient.clear();
      await navigate({ to: '/' });
    } catch (error: unknown) {
      captureWebException(error, { source, action: 'signOut' });
    } finally {
      setSigningOut(false);
    }
  }

  return { signingOut, signOut };
}

function hasClientError(value: unknown): value is { error: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    value.error !== null &&
    value.error !== undefined
  );
}
