import * as React from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import RemoteAvatar from './brand/RemoteAvatar';
import axios from '../axios';
import { applicationRowKey, type ApplicationRow } from '../utils/tournamentApplications';

type ApplicationsPayload = { items: ApplicationRow[]; capacity: number; approvedCount: number };

function PeopleGroup({ title, rows, emptyText }: { title: string; rows: ApplicationRow[]; emptyText?: string }) {
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2" fontWeight={700}>
        {title}
      </Typography>
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {emptyText}
        </Typography>
      ) : (
        <Stack direction="row" flexWrap="wrap" gap={1.5}>
          {rows.map((row) => (
            <Stack key={applicationRowKey(row)} direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}>
              <RemoteAvatar avatarUrl={row.avatarUrl} nickname={row.nickname} sx={{ width: 28, height: 28, fontSize: 14 }} />
              <Typography variant="body2" noWrap sx={{ maxWidth: 160 }}>
                {row.nickname}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

/**
 * Коротко для афіші: схвалені учасники й подані заявки з аватарками, лічильник і посилання на всі заявки.
 * `reloadKey` змінюється, коли поточний користувач подав або відкликав заявку, і список оновлюється.
 */
export default function TournamentParticipantsPreview({
  tournamentId,
  reloadKey,
}: {
  tournamentId: string;
  reloadKey?: string;
}) {
  const [payload, setPayload] = React.useState<ApplicationsPayload | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setPayload(null);
    axios
      .get<ApplicationsPayload>(`/public/tournament/${tournamentId}/applications`)
      .then(({ data }) => {
        if (!cancelled) setPayload(data);
      })
      .catch(() => {
        // Блок допоміжний: без списку афіша і подача заявки працюють як є.
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId, reloadKey]);

  if (!payload) return null;

  const approved = payload.items.filter((row) => row.status === 'approved');
  const pending = payload.items.filter((row) => row.status === 'pending');

  return (
    <Stack spacing={1.5}>
      <PeopleGroup
        title={`Учасники: ${payload.approvedCount} з ${payload.capacity}`}
        rows={approved}
        emptyText="Поки немає схвалених учасників."
      />
      {pending.length > 0 ? <PeopleGroup title={`Подані заявки: ${pending.length}`} rows={pending} /> : null}
      <Button
        component={RouterLink}
        to={`/tournaments/${tournamentId}/applications`}
        size="small"
        sx={{ alignSelf: 'flex-start' }}
      >
        Усі заявки
      </Button>
    </Stack>
  );
}
