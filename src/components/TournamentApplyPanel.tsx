import * as React from 'react';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import UndoOutlinedIcon from '@mui/icons-material/UndoOutlined';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import AvatarCropDialog from './AvatarCropDialog';
import GuestApplyForm, { type GuestApplyInput } from './GuestApplyForm';
import TournamentApplicationsSummary from './TournamentApplicationsSummary';
import axios from '../axios';
import { useAuth } from '../AuthProvider';
import { useAvatarUpload } from '../hooks/useAvatarUpload';
import { notify } from './feedback/feedback';
import { clearApplyIntent, consumeApplyIntent, rememberApplyIntent } from '../utils/applyIntent';
import { copyToClipboard } from '../utils/clipboard';
import {
  adoptGuestToken,
  clearGuestToken,
  guestApplicationLink,
  guestApplicationUrl,
  guestTokenHeaders,
  guestApplyErrorMessage,
  saveGuestToken,
} from '../utils/guestApplication';
import {
  APPLICATION_STATUS_UA,
  applicationStatusChipColor,
  createLatestGuard,
  isAuthSettled,
  resolveApplyView,
  type ApplicationStatus,
} from '../utils/tournamentApplications';

type LoadState = 'loading' | 'ready' | 'error';


type TournamentApplyPanelProps = {
  tournamentId: string;
  /** Статус турніру зі сторінки: подача можлива лише в чернетці. */
  tournamentStatus: string;
  /** Клуб приймає нові заявки. Призупинений прийом не чіпає вже подані заявки. */
  applicationsOpen: boolean;
  /** Статус власної заявки змінився (подали, відкликали, завантажили): сторінка вирішує, чи лишати вкладку. */
  onStatusChange: (status: ApplicationStatus | null) => void;
};

/**
 * Вкладка «Заявка» сторінки турніру: вхід або гостьова форма, статус власної заявки,
 * відкликання і короткий список учасників. Заголовок, афіша й опис — на самій сторінці.
 */
export default function TournamentApplyPanel({
  tournamentId: id,
  tournamentStatus,
  applicationsOpen,
  onStatusChange,
}: TournamentApplyPanelProps) {
  const location = useLocation();
  const { user } = useAuth();
  // Основний шлях — вхід в акаунт; гостьова форма відкривається лише за посиланням-винятком.
  const [guestFormOpen, setGuestFormOpen] = React.useState(false);
  const authType = user?.authType;
  const [myStatus, setMyStatus] = React.useState<ApplicationStatus | null>(null);
  const [loadState, setLoadState] = React.useState<LoadState>('loading');
  const [avatarMissing, setAvatarMissing] = React.useState(false);
  const [avatarDialogOpen, setAvatarDialogOpen] = React.useState(false);
  const uploadAvatar = useAvatarUpload(false);
  const [busy, setBusy] = React.useState(false);
  // Клуб міг призупинити прийом, поки сторінка була відкрита: сервер скаже про це відмовою.
  const [pausedByServer, setPausedByServer] = React.useState(false);
  // Токен гостя живе в стані: `adoptGuestToken` прибирає `#g=` з URL, навіть якщо localStorage недоступний.
  const [guestToken, setGuestToken] = React.useState<string | null>(null);
  const [guestStatus, setGuestStatus] = React.useState<ApplicationStatus | null>(null);
  const guestSession = React.useRef<{ id: string; token: string | null } | null>(null);

  const authSettled = isAuthSettled(Boolean(user), localStorage.getItem('jwt_token'));
  const loadGuard = React.useRef(createLatestGuard()).current;
  // Окремий захист для гостьових POST/DELETE: скасовується разом зі зміною id або user.
  const guestMutationGuard = React.useRef(createLatestGuard()).current;

  /** Токен більше не діє (заявку відкликано або її не знайдено): прибираємо зі сховища й із сесії сторінки. */
  const forgetGuestToken = React.useCallback((tournamentId: string) => {
    clearGuestToken(tournamentId);
    if (guestSession.current?.id === tournamentId) guestSession.current = { id: tournamentId, token: null };
  }, []);

  /** Токен гостя для `id`: фрагмент URL забираємо один раз на `id`, далі беремо із сесії сторінки. */
  const resolveGuestToken = React.useCallback(
    (tournamentId: string): string | null => {
      if (authType) {
        guestSession.current = null;
        return null;
      }
      if (guestSession.current?.id !== tournamentId) {
        guestSession.current = { id: tournamentId, token: adoptGuestToken(tournamentId) };
      }
      return guestSession.current.token;
    },
    [authType],
  );

  /** Єдиний завантажувач: власна заявка (гравець) або статус за токеном (гість). Стан пише лише останній запуск. */
  const load = React.useCallback(async () => {
    if (!authSettled) return;
    const requestId = loadGuard.next();
    const token = resolveGuestToken(id);
    try {
      const [myRes, guestRes] = await Promise.all([
        authType === 'Учасник'
          ? axios.get<{ status: ApplicationStatus | null }>(`/tournament/${id}/my-application`)
          : Promise.resolve(null),
        token
          ? axios.get<{ status: ApplicationStatus | null }>(guestApplicationUrl(id), {
              headers: guestTokenHeaders(token),
            })
          : Promise.resolve(null),
      ]);
      if (!loadGuard.isLatest(requestId)) return;
      const nextGuestStatus = guestRes?.data.status ?? null;
      if (token && !nextGuestStatus) forgetGuestToken(id);
      setMyStatus(myRes?.data.status ?? null);
      setGuestToken(nextGuestStatus ? token : null);
      setGuestStatus(nextGuestStatus);
      setLoadState('ready');
    } catch {
      if (!loadGuard.isLatest(requestId)) return;
      setLoadState('error');
    }
  }, [id, authType, authSettled, loadGuard, resolveGuestToken, forgetGuestToken]);

  React.useEffect(() => {
    // Змінилися id або auth: скидаємо стан, щоб не показувати чужий вид, і скасовуємо запити в польоті.
    setLoadState('loading');
    setPausedByServer(false);
    setMyStatus(null);
    setGuestToken(null);
    setGuestStatus(null);
    void load();
    return () => {
      loadGuard.invalidate();
      guestMutationGuard.invalidate();
    };
  }, [load, loadGuard, guestMutationGuard]);

  const currentStatus = myStatus ?? guestStatus;
  React.useEffect(() => {
    if (loadState === 'ready') onStatusChange(currentStatus);
    // onStatusChange стабільний на сторінці; реагуємо лише на зміну статусу.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadState, currentStatus]);

  /** Виконує запит заявки, а помилку віддає в `onError` за кодом сервера. */
  const runAction = async (
    request: () => Promise<unknown>,
    onSuccess: () => Promise<void> | void,
    onError: (code: unknown) => Promise<void> | void,
  ) => {
    setBusy(true);
    try {
      await request();
      await onSuccess();
    } catch (e: any) {
      await onError(e?.response?.data?.error);
    } finally {
      setBusy(false);
    }
  };

  const apply = () =>
    runAction(
      () => axios.post(`/tournament/${id}/apply`),
      () => setMyStatus('pending'),
      async (code) => {
        if (code === 'AVATAR_REQUIRED') {
          notify.error('Спершу додайте аватарку');
          setAvatarMissing(true);
          setAvatarDialogOpen(true);
        } else if (code === 'Already applied') {
          await load();
        } else if (code === 'APPLICATIONS_CLOSED') {
          notify.error(guestApplyErrorMessage(code));
          setPausedByServer(true);
        } else if (code === 'TOURNAMENT_NOT_OPEN') {
          notify.error('Набір закрито: турнір вже почався');
          await load();
        } else {
          notify.error('Не вдалося подати заявку');
        }
      },
    );

  const hasAvatar = Boolean(user?.avatarUrl) && !avatarMissing;
  const acceptingApplications = applicationsOpen && !pausedByServer;
  const view = resolveApplyView({
    authType,
    hasAvatar,
    tournamentStatus,
    myStatus,
    guestStatus,
    applicationsOpen: acceptingApplications,
  });

  /** Є аватарка: подаємо заявку. Немає: спершу відкриваємо діалог аватарки. */
  const startApply = () => {
    if (hasAvatar) return apply();
    setAvatarDialogOpen(true);
    return undefined;
  };

  /** Зберігає аватарку з діалогу і одразу подає заявку; діалог чекає на обидва кроки. */
  const saveAvatarAndApply = async (image: string) => {
    if (!(await uploadAvatar(image))) return false;
    setAvatarMissing(false);
    await apply();
    return true;
  };

  // Гравець натиснув «Увійти і прийняти участь» і повернувся залогіненим: подаємо заявку сами
  // або спершу відкриваємо діалог аватарки. Коли подати вже не можна, намір просто скидаємо.
  const startApplyRef = React.useRef(startApply);
  startApplyRef.current = startApply;
  React.useEffect(() => {
    if (loadState !== 'ready' || !authType) return;
    if (view === 'form' || view === 'avatar') {
      if (consumeApplyIntent(id)) void startApplyRef.current();
    } else {
      clearApplyIntent(id);
    }
  }, [loadState, authType, view, id]);

  const withdraw = () =>
    runAction(
      () => axios.delete(`/tournament/${id}/apply`),
      () => load(),
      async (code) => {
        if (code === 'TOURNAMENT_NOT_OPEN') {
          notify.error('Набір закрито: турнір вже почався');
          await load();
        } else {
          notify.error('Не вдалося відкликати заявку');
        }
      },
    );

  /** Починає гостьову дію; повертає перевірку, що id і user не змінилися, поки запит був у польоті. */
  const startGuestMutation = () => {
    const requestId = guestMutationGuard.next();
    return () => guestMutationGuard.isLatest(requestId);
  };

  const guestApply = (input: GuestApplyInput) => {
    const tournamentId = id;
    const isCurrent = startGuestMutation();
    return runAction(
      async () => {
        const { data } = await axios.post<{ token: string }>(
          `/public/tournament/${tournamentId}/guest-apply`,
          input,
        );
        // Заявку подано: токен зберігаємо завжди, а стан сторінки пишемо лише якщо вона та сама.
        saveGuestToken(tournamentId, data.token);
        if (!isCurrent()) return;
        guestSession.current = { id: tournamentId, token: data.token };
        setGuestToken(data.token);
        setGuestStatus('pending');
      },
      () => undefined,
      async (code) => {
        if (!isCurrent()) return;
        notify.error(guestApplyErrorMessage(code));
        if (code === 'APPLICATIONS_CLOSED') setPausedByServer(true);
        if (code === 'TOURNAMENT_NOT_OPEN') await load();
      },
    );
  };

  const guestWithdraw = (token: string) => {
    const tournamentId = id;
    const isCurrent = startGuestMutation();
    return runAction(
      () => axios.delete(guestApplicationUrl(tournamentId), { headers: guestTokenHeaders(token) }),
      async () => {
        forgetGuestToken(tournamentId);
        if (isCurrent()) await load();
      },
      async (code) => {
        if (!isCurrent()) return;
        notify.error(code === 'TOURNAMENT_NOT_OPEN' ? guestApplyErrorMessage(code) : 'Не вдалося відкликати заявку');
        if (code === 'TOURNAMENT_NOT_OPEN') await load();
      },
    );
  };

  const copyGuestLink = async (link: string) => {
    if (await copyToClipboard(link)) {
      notify.success('Посилання скопійовано');
    } else {
      notify.error('Не вдалося скопіювати посилання');
    }
  };

  /** Статус заявки одним рядком. Відкликання — іконкою, склад відкривається своєю вкладкою. */
  const submittedRow = (status: ApplicationStatus | null, onWithdraw: (() => void) | null) => (
    <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
      <Typography variant="body2">Заявку подано</Typography>
      {status ? (
        <Chip
          size="small"
          label={APPLICATION_STATUS_UA[status]}
          color={applicationStatusChipColor(status)}
        />
      ) : null}
      {onWithdraw ? (
        <Tooltip title="Відкликати заявку">
          <span>
            <IconButton size="small" color="error" disabled={busy} aria-label="Відкликати заявку" onClick={onWithdraw}>
              <UndoOutlinedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      ) : null}
    </Stack>
  );

  const renderBody = () => {
    if (loadState === 'loading') return <Typography variant="body2">Завантаження…</Typography>;
    if (loadState === 'error') return <Typography color="error">Не вдалося завантажити.</Typography>;
    switch (view) {
      case 'guest':
        return guestFormOpen ? (
          <GuestApplyForm busy={busy} onSubmit={guestApply} onBack={() => setGuestFormOpen(false)} />
        ) : (
          <Stack spacing={1.5} alignItems="flex-start">
            <Typography>Щоб податись на участь, увійдіть у свій акаунт.</Typography>
            <Button
              component={RouterLink}
              to="/login"
              state={{ from: location.pathname + location.search }}
              onClick={() => rememberApplyIntent(id)}
              variant="contained"
              size="large"
            >
              Увійти і прийняти участь
            </Button>
            <Typography variant="caption" color="text.secondary">
              Я не учасник клубу —{' '}
              <Link component="button" type="button" onClick={() => setGuestFormOpen(true)} sx={{ verticalAlign: 'baseline' }}>
                податись без акаунта
              </Link>
            </Typography>
          </Stack>
        );
      case 'guestSubmitted': {
        const link = guestToken ? guestApplicationLink(window.location.origin, id, guestToken) : null;
        return (
          <Stack spacing={1.5}>
            {submittedRow(
              guestStatus,
              guestToken && tournamentStatus === 'draft' && guestStatus !== 'rejected'
                ? () => void guestWithdraw(guestToken)
                : null,
            )}
            {link ? (
              <Stack spacing={1}>
                <Typography variant="body2">
                  Збережіть це приватне посилання: за ним можна переглянути статус заявки або відкликати її.
                </Typography>
                <Stack direction="row" gap={1} alignItems="center">
                  <TextField
                    value={link}
                    size="small"
                    fullWidth
                    slotProps={{ htmlInput: { readOnly: true, 'aria-label': 'Приватне посилання на заявку' } }}
                  />
                  <Button variant="outlined" onClick={() => void copyGuestLink(link)}>
                    Скопіювати
                  </Button>
                </Stack>
              </Stack>
            ) : null}
          </Stack>
        );
      }
      case 'club':
        return <Typography>Заявки подають гравці. Клуб керує ними на вкладці «Заявки».</Typography>;
      case 'closed':
        return (
          <Typography>Набір закрито.</Typography>
        );
      case 'paused':
        return <Typography>Прийом заявок тимчасово призупинено. Зазирніть пізніше.</Typography>;
      case 'avatar':
      case 'form':
        return (
          <Stack spacing={2} alignItems="flex-start">
            {view === 'avatar' ? (
              <Typography>
                Для заявки потрібна аватарка. Натисніть «Прийняти участь», додайте її, і заявку буде подано одразу.
              </Typography>
            ) : null}
            <Button variant="contained" size="large" disabled={busy} onClick={() => void startApply()}>
              Прийняти участь
            </Button>
          </Stack>
        );
      case 'submitted':
        return submittedRow(myStatus, tournamentStatus === 'draft' ? () => void withdraw() : null);
    }
  };

  return (
    <Stack spacing={2}>
      {renderBody()}
      <TournamentApplicationsSummary
        tournamentId={id}
        reloadKey={`${myStatus}|${guestStatus}`}
        applicationsOpen={acceptingApplications}
      />
      <AvatarCropDialog
        open={avatarDialogOpen}
        onClose={() => setAvatarDialogOpen(false)}
        onSave={saveAvatarAndApply}
        title="Аватарка для заявки"
        saveLabel="Зберегти і податись"
      />
    </Stack>
  );
}
