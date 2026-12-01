import * as React from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { resolveMediaUrl } from '../utils/mediaUrl';

/** Афіша не розтягується на всю ширину: інакше велика картинка витісняє опис і учасників. */
const POSTER_MAX_WIDTH = 360;
const POSTER_MAX_HEIGHT = { xs: 420, md: 520 };

type TournamentAnnouncementProps = {
  posterUrl: string | null;
  description: string;
  /** Додатково поруч з афішею під описом: учасники, посилання. */
  children?: React.ReactNode;
};

/**
 * Афіша зліва, опис і додаткові блоки поруч (на вузьких екранах — під афішею).
 * Афіша й опис необов'язкові: без обох і без children нічого не рендериться.
 */
export default function TournamentAnnouncement({ posterUrl, description, children }: TournamentAnnouncementProps) {
  const posterSrc = resolveMediaUrl(posterUrl);
  const text = description.trim();
  if (!posterSrc && !text && !children) return null;

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 3,
        alignItems: 'start',
        gridTemplateColumns: posterSrc
          ? { xs: 'minmax(0, 1fr)', md: `minmax(0, ${POSTER_MAX_WIDTH}px) minmax(0, 1fr)` }
          : 'minmax(0, 1fr)',
      }}
    >
      {posterSrc && (
        <Box
          component="img"
          src={posterSrc}
          alt="Афіша турніру"
          loading="lazy"
          sx={{
            width: 'auto',
            height: 'auto',
            maxWidth: '100%',
            maxHeight: POSTER_MAX_HEIGHT,
            justifySelf: 'start',
            borderRadius: 1,
          }}
        />
      )}
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        {text && (
          <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
            {text}
          </Typography>
        )}
        {children}
      </Stack>
    </Box>
  );
}
