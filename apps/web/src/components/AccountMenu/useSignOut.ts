import { useLogoutMutation } from '@salonhub/shared/queries';
import { useRouter } from '@/i18n/navigation';
import { clearTokens } from '@/lib/api';
import { signingOut } from '@/lib/session';

/** Signs out and opens the home page. */
export function useSignOut() {
  const logout = useLogoutMutation();
  const router = useRouter();
  return (onDone?: () => void) =>
    logout.mutate(undefined, {
      // Also when the server cannot be reached: this browser forgets the session anyway.
      onSettled: () => {
        signingOut.current = true;
        clearTokens();
        router.replace('/');
        onDone?.();
      },
    });
}
