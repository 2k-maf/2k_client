import * as React from 'react';
import Box from '@mui/material/Box';
import { resolveMediaUrl } from '../utils/mediaUrl';

/** Афіша невелика: інакше велика картинка відсуває вміст сторінки далеко вниз. */
const POSTER_WIDTH = 240;
const POSTER_MAX_HEIGHT = { xs: 300, md: 340 };

type TournamentAnnouncementProps = {
  posterUrl: string | null;
  /** Усе решта: опис, вкладки, їхній вміст. Стоїть праворуч від афіші, на вузькому екрані під нею. */
  children: React.ReactNode;
};

/**
 * Афіша зліва, вміст поруч (на вузьких екранах афіша зверху по центру). Без афіші
 * вміст займає всю ширину.
 */
export default function TournamentAnnouncement({ posterUrl, children }: TournamentAnnouncementProps) {
  const posterSrc = resolveMediaUrl(posterUrl);

  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 1.5, md: 3 },
        alignItems: 'start',
        gridTemplateColumns: posterSrc
          ? { xs: 'minmax(0, 1fr)', md: `${POSTER_WIDTH}px minmax(0, 1fr)` }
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
            maxWidth: { xs: '100%', md: POSTER_WIDTH },
            maxHeight: POSTER_MAX_HEIGHT,
            justifySelf: { xs: 'center', md: 'start' },
            borderRadius: 1,
          }}
        />
      )}
      <Box sx={{ minWidth: 0 }}>{children}</Box>
    </Box>
  );
}
