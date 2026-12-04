import * as React from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ApplicationsPausedNotice from './ApplicationsPausedNotice';
import TournamentApplicationsTable from './TournamentApplicationsTable';
import axios from '../axios';
import { notify } from './feedback/feedback';
import {
  APPLICATION_ACTION_UA,
  applicationActions,
  applicationDecisionUrl,
  applicationErrorMessage,
  applicationRowKey,
  type ApplicationRow,
  type ApplicationStatus,
} from '../utils/tournamentApplications';

type ApplicationsPayload = { items: ApplicationRow[]; capacity: number; approvedCount: number };

/**
 * Вкладка «Заявки» для клубу-власника: той самий список, що був окремою сторінкою,
 * зі схваленням і відхиленням. Гравці бачать короткий список на вкладці «Заявка».
 */
export default function TournamentApplicationsPanel({
  tournamentId,
  applicationsOpen = true,
}: {
  tournamentId: string;
  /** Призупинений прийом клуб бачить над списком. */
  applicationsOpen?: boolean;
}) {
  const [list, setList] = React.useState<ApplicationsPayload | null>(null);
  const [error, setError] = React.useState(false);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const loadList = React.useCallback(async () => {
    try {
      const { data } = await axios.get<ApplicationsPayload>(`/club/tournament/${tournamentId}/applications`);
      setList(data);
      setError(false);
    } catch {
      setError(true);
    }
  }, [tournamentId]);

  React.useEffect(() => {
    void loadList();
  }, [loadList]);

  const changeStatus = async (row: ApplicationRow, status: ApplicationStatus) => {
    setBusyKey(applicationRowKey(row));
    try {
      await axios.put(applicationDecisionUrl(tournamentId, row), { status });
      notify.success('Заявку оновлено');
      await loadList();
    } catch (e: any) {
      notify.error(applicationErrorMessage(e?.response?.data?.error));
    } finally {
      setBusyKey(null);
    }
  };

  if (error) return <Typography color="error">Не вдалося завантажити заявки.</Typography>;
  if (!list) return <Typography variant="body2">Завантаження…</Typography>;

  return (
    <Stack spacing={1.5}>
      {applicationsOpen ? null : <ApplicationsPausedNotice />}
      <Typography variant="body2" fontWeight={700}>
        Схвалено {list.approvedCount} з {list.capacity}
      </Typography>
      <TournamentApplicationsTable
        rows={list.items}
        showContact
        actions={(row) => (
          <Stack direction="row" gap={1} flexWrap="wrap">
            {applicationActions(row.status).map((status) => (
              <Button
                key={status}
                size="small"
                variant="outlined"
                color={status === 'rejected' ? 'error' : 'primary'}
                disabled={busyKey === applicationRowKey(row)}
                onClick={() => void changeStatus(row, status)}
              >
                {APPLICATION_ACTION_UA[status]}
              </Button>
            ))}
          </Stack>
        )}
      />
    </Stack>
  );
}
