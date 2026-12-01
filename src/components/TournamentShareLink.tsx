import * as React from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LinkIcon from '@mui/icons-material/Link';
import { notify } from './feedback/feedback';
import { copyToClipboard } from '../utils/clipboard';

/** Посилання на публічну сторінку турніру з кнопкою копіювання для шерінгу. */
export default function TournamentShareLink({ tournamentId }: { tournamentId: string }) {
  const url = `${window.location.origin}/tournaments/${tournamentId}`;

  const handleCopy = async () => {
    if (await copyToClipboard(url)) {
      notify.success('Посилання скопійовано');
    } else {
      notify.error('Не вдалося скопіювати посилання');
    }
  };

  return (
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
        <IconButton size="small" aria-label="Копіювати посилання на турнір" onClick={() => void handleCopy()}>
          <ContentCopyIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
