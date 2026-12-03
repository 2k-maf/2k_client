import * as React from 'react';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import RemoteAvatar from './brand/RemoteAvatar';
import axios from '../axios';
import Chip from '@mui/material/Chip';
import {
  APPLICATION_STATUS_UA,
  applicationRowKey,
  applicationStatusChipColor,
  formatRating,
  type ApplicationRow,
} from '../utils/tournamentApplications';

type ApplicationsPayload = { items: ApplicationRow[]; capacity: number; approvedCount: number };

/**
 * Короткий список заявок прямо на вкладці: нік, статус, рейтинг, місце і кількість ігор.
 * Схвалена заявка лишається в списку зі статусом «Схвалено»: зміна рішення клубу не прибирає рядка.
 * Окремої сторінки списку немає. `reloadKey` змінюється, коли заявку подали або відкликали, і список оновлюється.
 */
export default function TournamentApplicationsSummary({
  tournamentId,
  reloadKey,
}: {
  tournamentId: string;
  reloadKey?: string;
}) {
  const [items, setItems] = React.useState<ApplicationRow[] | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setItems(null);
    axios
      .get<ApplicationsPayload>(`/public/tournament/${tournamentId}/applications`)
      .then(({ data }) => {
        if (!cancelled) setItems(data.items);
      })
      .catch(() => {
        // Зведення допоміжне: подача заявки працює і без нього.
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId, reloadKey]);

  if (!items) return null;

  return (
    <Stack spacing={0.75}>
      <Typography variant="body2" color="text.secondary">
        Подані заявки: {items.length}
      </Typography>
      {items.length === 0 ? null : (
        items.map((row) => (
          <Stack key={applicationRowKey(row)} direction="row" alignItems="center" gap={1} sx={{ minWidth: 0 }}>
            <RemoteAvatar avatarUrl={row.avatarUrl} nickname={row.nickname} sx={{ width: 28, height: 28, fontSize: 14 }} />
            <Typography variant="body2" noWrap sx={{ fontWeight: 600, minWidth: 0, maxWidth: 180 }}>
              {row.nickname}
            </Typography>
            {row.isGuest ? (
              <Typography variant="caption" color="text.secondary">
                гість
              </Typography>
            ) : null}
            <Chip
              size="small"
              label={APPLICATION_STATUS_UA[row.status]}
              color={applicationStatusChipColor(row.status)}
              sx={{ height: 20, fontSize: 11 }}
            />
            <Typography variant="caption" color="text.secondary" noWrap sx={{ ml: 'auto', whiteSpace: 'nowrap' }}>
              Рейтинг {formatRating(row.rating)} · Місце {row.rank ?? '—'} · Ігор {row.totalGames}
            </Typography>
          </Stack>
        ))
      )}
    </Stack>
  );
}
