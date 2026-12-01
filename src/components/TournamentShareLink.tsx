import * as React from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LinkIcon from '@mui/icons-material/Link';
import { notify } from './feedback/feedback';
import { copyToClipboard } from '../utils/clipboard';
import { tournamentSharePath } from '../utils/tournamentApplications';

/**
 * Публічне посилання для шерінгу з кнопкою копіювання. Для анонсу веде на афішу з подачею заявки,
 * далі — на публічну сторінку турніру; в кабінет клубу не веде ніколи.
 */
export default function TournamentShareLink({ tournamentId, status }: { tournamentId: string; status: string }) {
  const url = `${window.location.origin}${tournamentSharePath(tournamentId, status)}`;

  const handleCopy = async () => {
    if (await copyToClipboard(url)) {
      notify.success('Посилання скопійовано');
    } else {
      notify.error('Не вдалося скопіювати посилання');
    }
  };

  return (
    <Stack spacing={0.25} sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary">
        {status === 'draft' ? 'Посилання на афішу і подачу заявки' : 'Посилання на сторінку турніру'}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
        <LinkIcon fontSize="small" color="action" />
        <Typography
          component="a"
          href={url}
          variant="body2"
          color="primary"
          noWrap
          sx={{ minWidth: 0, textDecoration: 'underline', textUnderlineOffset: 3 }}
        >
          {url}
        </Typography>
        <Tooltip title="Копіювати посилання">
          <IconButton size="small" aria-label="Копіювати посилання" onClick={() => void handleCopy()}>
            <ContentCopyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Stack>
  );
}
