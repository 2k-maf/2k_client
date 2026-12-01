import * as React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Avatar from '@mui/material/Avatar';
import IconButton from '@mui/material/IconButton';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import axios from '../axios';
import { useAuth } from '../AuthProvider';
import { guestApplicationUrl, guestTokenHeaders, readGuestToken } from '../utils/guestApplication';
import { announcementTarget, tournamentIdFromPath } from '../utils/tournamentApplications';
import { resolveMediaUrl } from '../utils/mediaUrl';
import { brandColors, fg, withAlpha } from '../theme/brand';

type UpcomingItem = {
  id: string;
  name: string;
  status?: string;
};

type RecentCompletedBanner = {
  id: string;
  name: string;
  winnerNickname: string;
  winnerAvatarUrl: string | null;
};

/**
 * Плашка: brand-кольори.
 *
 * Плашка завжди плаває під хедером, на кожній сторінці з шапкою. Поки вона є,
 * сторінка додає верхній відступ через клас `has-tournament-banner` на body.
 *
 * Центрування через
 * left + right + margin auto, а не через left: 50% і translateX: блок з
 * left: 50% і width: fit-content отримує лише праву половину екрана.
 */
const bannerShellSx = {
  position: 'fixed' as const,
  zIndex: (t: { zIndex: { appBar: number } }) => t.zIndex.appBar + 1,
  top: { xs: 56, md: 80 },
  left: 12,
  right: 12,
  mx: 'auto',
  width: 'fit-content',
  maxWidth: { xs: 'calc(100vw - 24px)', md: 720 },
  borderRadius: { xs: '16px', md: 999 },
  border: `1px solid ${withAlpha(brandColors.accent, 0.45)}`,
  background: `linear-gradient(125deg, ${withAlpha(brandColors.accent, 0.28)} 0%, ${brandColors.panel} 42%, ${brandColors.panelAlt} 100%)`,
  backdropFilter: 'blur(10px)',
  boxShadow: `0 8px 28px ${withAlpha(brandColors.shadow, 0.45)}, 0 0 0 1px ${withAlpha(brandColors.accent, 0.12)} inset`,
  color: brandColors.text,
};

/** Текст переноситься всередині своєї колонки, а «Перейти» і хрестик лишаються праворуч. */
const stackPaddingSx = {
  flexWrap: 'nowrap' as const,
  px: { xs: 1.25, sm: 1.5 },
  py: { xs: 0.65, sm: 0.6 },
};

const linkSx = {
  flexShrink: 0,
  fontWeight: 700,
  whiteSpace: 'nowrap' as const,
  textDecoration: 'underline',
  textUnderlineOffset: 3,
  textDecorationColor: withAlpha(brandColors.accentHover, 0.85),
  color: brandColors.accentHover,
  '&:hover': {
    color: brandColors.text,
    textDecorationColor: brandColors.text,
  },
};

const DISMISSED_KEY = 'dismissedTournamentBanner';

/** Читає id закритої плашки. Приватний режим браузера може заборонити localStorage. */
function readDismissedBannerId(): string | null {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

function writeDismissedBannerId(id: string) {
  try {
    localStorage.setItem(DISMISSED_KEY, id);
  } catch {
    /* storage is unavailable: the banner comes back on the next load */
  }
}

function DismissButton({ onClick }: { onClick: () => void }) {
  return (
    <IconButton
      size="small"
      aria-label="Закрити"
      onClick={onClick}
      sx={{
        flexShrink: 0,
        p: 0.25,
        color: fg(0.6),
        '&:hover': {
          color: brandColors.text,
          backgroundColor: fg(0.08),
        },
      }}
    >
      <CloseRoundedIcon sx={{ fontSize: 16 }} />
    </IconButton>
  );
}

/** Чи подав поточний відвідувач заявку: гравець — за акаунтом, гість — за токеном у цьому браузері. */
function useHasApplied(tournamentId: string | undefined): boolean {
  const authType = useAuth().user?.authType;
  const [applied, setApplied] = React.useState(false);

  React.useEffect(() => {
    setApplied(false);
    if (!tournamentId) return;
    const guestToken = authType ? null : readGuestToken(tournamentId);
    const request =
      authType === 'Учасник'
        ? axios.get<{ status: string | null }>(`/tournament/${tournamentId}/my-application`)
        : guestToken
          ? axios.get<{ status: string | null }>(guestApplicationUrl(tournamentId), {
              headers: guestTokenHeaders(guestToken),
            })
          : null;
    if (!request) return;
    let cancelled = false;
    request
      .then(({ data }) => {
        if (!cancelled) setApplied(Boolean(data.status));
      })
      .catch(() => {
        // Без відповіді плашка веде на афішу з подачею, як для нового відвідувача.
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId, authType]);

  return applied;
}

/**
 * Плашка під шапкою на кожній сторінці сайту.
 * Відкрита реєстрація (чернетка) важливіша за плашку переможця: її бачить кожен відвідувач.
 * Переможець лишається, коли набору немає або плашку реєстрації закрили.
 */
export default function UpcomingTournamentBanner() {
  const [recentCompleted, setRecentCompleted] = React.useState<RecentCompletedBanner | null>(null);
  const [tournament, setTournament] = React.useState<UpcomingItem | null>(null);
  const [dismissedId, setDismissedId] = React.useState<string | null>(() => readDismissedBannerId());
  const applied = useHasApplied(tournament?.id);
  const isClub = useAuth().user?.authType === 'Клуб';
  const currentTournamentId = tournamentIdFromPath(useLocation().pathname);

  const dismiss = React.useCallback((bannerId: string) => {
    writeDismissedBannerId(bannerId);
    setDismissedId(bannerId);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await axios.get<{
          items: UpcomingItem[];
          recentCompleted?: RecentCompletedBanner | null;
        }>('/public/upcoming-tournaments');
        if (cancelled) return;
        const rc = data.recentCompleted;
        setRecentCompleted(rc && rc.id && rc.name ? rc : null);
        const list = (data.items || []).filter(
          (x) => x.status !== 'in_progress' && x.status !== 'completed'
        );
        setTournament(list.length > 0 ? list[0] : null);
      } catch {
        if (!cancelled) {
          setRecentCompleted(null);
          setTournament(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const completedBannerId = recentCompleted ? `completed:${recentCompleted.id}` : null;
  const upcomingBannerId = tournament ? `upcoming:${tournament.id}` : null;
  // На сторінці самого турніру плашка про нього не потрібна: там уже все видно.
  const showUpcoming =
    tournament != null && upcomingBannerId !== dismissedId && tournament.id !== currentTournamentId;
  const showCompleted =
    recentCompleted != null && completedBannerId !== dismissedId && recentCompleted.id !== currentTournamentId;
  const visible = showUpcoming || showCompleted;

  React.useEffect(() => {
    if (!visible) return;
    document.body.classList.add('has-tournament-banner');
    return () => document.body.classList.remove('has-tournament-banner');
  }, [visible]);

  if (tournament && showUpcoming) {
    const target = announcementTarget({ tournamentId: tournament.id, applied, isClub });
    return (
      <Box role="status" aria-live="polite" data-tournament-banner sx={bannerShellSx}>
        <Stack direction="row" alignItems="center" spacing={1} sx={stackPaddingSx}>
          <EmojiEventsOutlinedIcon sx={{ fontSize: 18, flexShrink: 0, color: brandColors.accentHover }} />
          <Typography
            component="span"
            variant="body2"
            sx={{
              lineHeight: 1.35,
              minWidth: 0,
              color: brandColors.text,
              fontWeight: 600,
            }}
          >
            <Box component="span" sx={{ fontWeight: 800 }}>
              {tournament.name}
            </Box>{' '}
            <Box component="span" sx={{ fontWeight: 500, color: fg(0.72) }}>
              {target.text}
            </Box>
          </Typography>
          <Link
            component={RouterLink}
            to={target.to}
            underline="always"
            variant="body2"
            sx={linkSx}
          >
            {target.linkLabel}
          </Link>
          <DismissButton onClick={() => dismiss(`upcoming:${tournament.id}`)} />
        </Stack>
      </Box>
    );
  }

  if (recentCompleted && showCompleted) {
    const initial =
      recentCompleted.winnerNickname.trim().charAt(0).toUpperCase() || '?';
    const avatarSrc = resolveMediaUrl(recentCompleted.winnerAvatarUrl ?? null);
    return (
      <Box role="status" aria-live="polite" data-tournament-banner sx={bannerShellSx}>
        <Stack direction="row" alignItems="center" spacing={1} sx={stackPaddingSx}>
          <EmojiEventsOutlinedIcon sx={{ fontSize: 18, flexShrink: 0, color: brandColors.accentHover }} />
          <Typography
            component="div"
            variant="body2"
            sx={{
              lineHeight: 1.35,
              minWidth: 0,
              flex: 1,
              color: brandColors.text,
              fontWeight: 600,
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              columnGap: 0.5,
              rowGap: 0.35,
            }}
          >
            <Box component="span" sx={{ fontWeight: 800 }}>
              {recentCompleted.name}
            </Box>
            <Box component="span" sx={{ fontWeight: 500, color: fg(0.72) }}>
              закінчено! Вітаємо переможця
            </Box>
            {/* Аватар, нік і знак оклику переносяться разом, а не по одному. */}
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, whiteSpace: 'nowrap' }}>
              <Avatar
                src={avatarSrc || undefined}
                alt=""
                sx={{
                  width: 22,
                  height: 22,
                  fontSize: '0.7rem',
                  flexShrink: 0,
                  border: `1px solid ${withAlpha(brandColors.accent, 0.5)}`,
                  bgcolor: brandColors.border,
                }}
              >
                {initial}
              </Avatar>
              <Box component="span" sx={{ fontWeight: 700 }}>
                {recentCompleted.winnerNickname}!
              </Box>
            </Box>
          </Typography>
          <Link
            component={RouterLink}
            to={`/tournaments/${recentCompleted.id}`}
            underline="always"
            variant="body2"
            sx={linkSx}
          >
            Перейти
          </Link>
          <DismissButton onClick={() => dismiss(`completed:${recentCompleted.id}`)} />
        </Stack>
      </Box>
    );
  }

  return null;
}
