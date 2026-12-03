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
import { tournamentPagePath } from '../utils/tournamentApplications';

function ShareLinkRow({ label, url }: { label: string; url: string }) {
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
        {label}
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
          <IconButton size="small" aria-label={`Копіювати: ${label}`} onClick={() => void handleCopy()}>
            <ContentCopyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Stack>
  );
}

/**
 * Публічне посилання для шерінгу: сторінка турніру (склад, розсадка, ігри і подача заявки).
 * В кабінет клубу воно не веде. Показується в налаштуваннях турніру.
 */
export default function TournamentShareLink({ tournamentId }: { tournamentId: string }) {
  return <ShareLinkRow label="Сторінка турніру" url={`${window.location.origin}${tournamentPagePath(tournamentId)}`} />;
}
