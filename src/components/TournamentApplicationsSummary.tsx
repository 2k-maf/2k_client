import * as React from 'react';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import RemoteAvatar from './brand/RemoteAvatar';
import ApplicationsPausedNotice from './ApplicationsPausedNotice';
import axios from '../axios';
import {
  APPLICATION_STATUS_UA,
  applicationRowKey,
  applicationStatusChipColor,
  formatRating,
  type ApplicationRow,
  type ApplicationStatus,
} from '../utils/tournamentApplications';

/** Статус на вузькому екрані: кольорова іконка замість тексту. Сірий — ще на розгляді. */
const STATUS_ICON: Record<ApplicationStatus, { Icon: typeof CheckCircleIcon; color: string }> = {
  approved: { Icon: CheckCircleIcon, color: 'success.main' },
  pending: { Icon: HourglassEmptyIcon, color: 'text.secondary' },
  rejected: { Icon: CancelIcon, color: 'error.main' },
};

/** Статус заявки: на мобільному кольорова іконка з підказкою, на ширшому екрані — бейдж текстом. */
function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'));
  const label = APPLICATION_STATUS_UA[status];
  if (!compact) {
    return <Chip size="small" label={label} color={applicationStatusChipColor(status)} sx={{ height: 20, fontSize: 11 }} />;
  }
  const { Icon, color } = STATUS_ICON[status];
  return (
    <Tooltip title={label}>
      <Icon aria-label={label} data-status={status} sx={{ fontSize: 18, color, flexShrink: 0 }} />
    </Tooltip>
  );
}

type ApplicationsPayload = { items: ApplicationRow[]; capacity: number; approvedCount: number };

/**
 * Короткий список заявок прямо на вкладці: нік, статус, рейтинг, місце і кількість ігор.
 * Схвалена заявка лишається в списку зі статусом «Схвалено»: зміна рішення клубу не прибирає рядка.
 * Окремої сторінки списку немає. `reloadKey` змінюється, коли заявку подали або відкликали, і список оновлюється.
 */
export default function TournamentApplicationsSummary({
  tournamentId,
  reloadKey,
  applicationsOpen = true,
}: {
  tournamentId: string;
  reloadKey?: string;
  /** Призупинений прийом показуємо над списком. */
  applicationsOpen?: boolean;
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
      {applicationsOpen ? null : <ApplicationsPausedNotice />}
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
            <ApplicationStatusBadge status={row.status} />
            <Typography variant="caption" color="text.secondary" noWrap sx={{ ml: 'auto', whiteSpace: 'nowrap' }}>
              Рейтинг {formatRating(row.rating)} · Місце {row.rank ?? '—'} · Ігор {row.totalGames}
            </Typography>
          </Stack>
        ))
      )}
    </Stack>
  );
}
