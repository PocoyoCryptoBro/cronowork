import { api } from '../../lib/api';
import { useAsync, useRealtime } from '../../lib/hooks';

/** Lista de usuarios de la plantilla, actualizada en tiempo real */
export function useTeam() {
  const res = useAsync(async () => (await api.users()).users, []);
  useRealtime(['users', 'resume'], () => void res.reload(true));
  const users = res.data ?? [];
  return {
    ...res,
    users,
    active: users.filter((u) => u.active),
  };
}
