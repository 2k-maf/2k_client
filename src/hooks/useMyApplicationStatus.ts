import * as React from 'react';
import axios from '../axios';
import { useAuth } from '../AuthProvider';
import { guestApplicationUrl, guestTokenHeaders, readGuestToken } from '../utils/guestApplication';
import { isAuthSettled, type ApplicationStatus } from '../utils/tournamentApplications';

type State = { status: ApplicationStatus | null; loaded: boolean };

/**
 * Статус заявки поточного відвідувача на турнір: гравець — за акаунтом, гість — за токеном у цьому
 * браузері. `loaded` стає true, коли відповідь відома (або заявки в цього відвідувача не може бути).
 * `setStatus` оновлює стан, коли заявку подали чи відкликали вже після завантаження.
 */
export function useMyApplicationStatus(tournamentId: string | undefined) {
  const { user } = useAuth();
  const authType = user?.authType;
  const settled = isAuthSettled(Boolean(user), localStorage.getItem('jwt_token'));
  const [state, setState] = React.useState<State>({ status: null, loaded: false });

  React.useEffect(() => {
    setState({ status: null, loaded: false });
    if (!tournamentId || !settled) return;
    const guestToken = authType ? null : readGuestToken(tournamentId);
    const request =
      authType === 'Учасник'
        ? axios.get<{ status: ApplicationStatus | null }>(`/tournament/${tournamentId}/my-application`)
        : guestToken
          ? axios.get<{ status: ApplicationStatus | null }>(guestApplicationUrl(tournamentId), {
              headers: guestTokenHeaders(guestToken),
            })
          : null;
    if (!request) {
      setState({ status: null, loaded: true });
      return;
    }
    let cancelled = false;
    request
      .then(({ data }) => {
        if (!cancelled) setState({ status: data.status ?? null, loaded: true });
      })
      .catch(() => {
        // Без відповіді поводимось як для нового відвідувача.
        if (!cancelled) setState({ status: null, loaded: true });
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId, authType, settled]);

  const setStatus = React.useCallback((status: ApplicationStatus | null) => setState({ status, loaded: true }), []);
  return { ...state, setStatus };
}
