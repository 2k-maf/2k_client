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
import { tournamentLinks } from '../utils/tournamentApplications';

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

export type ShareLinkKind = 'page' | 'apply';

/**
 * Публічні посилання для шерінгу: сторінка турніру (склад, розсадка, ігри) і афіша з подачею заявки.
 * За замовчуванням показуються обидва (так у налаштуваннях турніру).
 * На афіші `hide="apply"`, на сторінці турніру `hide="page"`: посилання на поточну сторінку не показуємо.
 * В кабінет клубу вони не ведуть.
 */
export default function TournamentShareLink({
  tournamentId,
  hide,
}: {
  tournamentId: string;
  hide?: ShareLinkKind;
}) {
  const links = tournamentLinks(tournamentId);
  return (
    <Stack spacing={1}>
      {hide !== 'page' ? (
        <ShareLinkRow label="Сторінка турніру" url={`${window.location.origin}${links.page}`} />
      ) : null}
      {hide !== 'apply' ? (
        <ShareLinkRow label="Афіша і подача заявки" url={`${window.location.origin}${links.apply}`} />
      ) : null}
    </Stack>
  );
}
