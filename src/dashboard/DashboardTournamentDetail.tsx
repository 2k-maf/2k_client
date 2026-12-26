import * as React from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import AppTheme from '../theme/AppTheme';
import ProfilePage from '../components/brand/ProfilePage';
import BrandTable, { BrandColumn } from '../components/brand/BrandTable';
import { monoSx } from '../theme/brand';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import { useNavigate, useParams, Link } from 'react-router-dom';
import axios from '../axios';
import { useAuth } from '../AuthProvider';
import Paper from '@mui/material/Paper';
import TournamentSeatingTiles from '../components/TournamentSeatingTiles';
import DeleteIcon from '@mui/icons-material/Delete';
import { OutlinedActionIconButton } from '../components/OutlinedActionIconButton';
import AddIcon from '@mui/icons-material/Add';
import Autocomplete from '@mui/material/Autocomplete';
import { dateInputValueFromApi } from '../utils/vancouverDate';
import { downloadSeatingAsPng } from '../utils/seatingPngExport';
import { DEFAULT_TOURNAMENT_YOUTUBE_URL } from '../constants/youtube';
import { confirmAction, notify } from '../components/feedback/feedback';
import TournamentVenueFields from '../components/TournamentVenueFields';
import { entryFeeFromApi, entryFeeToPayload } from '../utils/tournamentVenue';
import TournamentPosterField from '../components/TournamentPosterField';
import TournamentShareLink from '../components/TournamentShareLink';
import { mergeParticipantUsers } from '../utils/participantUsers';
import { createLatestGuard } from '../utils/tournamentApplications';
import { useAutosave } from '../hooks/useAutosave';

/** Число в моно-шрифті — колонки рейтингу мають вирівнюватись по розряду. */
const num = (value: any) => (
  <Box component="span" sx={monoSx(13)}>
    {value ?? 0}
  </Box>
);

const STANDINGS_COLUMNS: BrandColumn<any>[] = [
  { key: 'rank', header: '№', width: '56px', render: (r) => num(r.rank) },
  { key: 'nickname', header: 'НІК', width: 'minmax(0,1fr)' },
  { key: 'pointsSum', header: 'БАЛИ ГРИ', width: '104px', align: 'right', render: (r) => num(r.pointsSum) },
  { key: 'supportFiveSum', header: 'ОП5', width: '84px', align: 'right', render: (r) => num(r.supportFiveSum) },
  { key: 'bonusSum', header: 'ДБ', width: '78px', align: 'right', render: (r) => num(r.bonusSum) },
  { key: 'total', header: 'ВСЬОГО', width: '90px', align: 'right', render: (r) => num(r.total) },
  { key: 'gamesPlayed', header: 'ІГОР', width: '78px', align: 'right', render: (r) => num(r.gamesPlayed) },
  { key: 'foulCount', header: 'ФОЛ', width: '72px', align: 'right', render: (r) => num(r.foulCount) },
];

const statusUa: Record<string, string> = {
  draft: 'Чернетка',
  in_progress: 'Йде',
  completed: 'Завершено',
};

type ClubUser = { _id: string; nickname?: string; name?: string; email?: string };

type ParticipantRow = { u1: ClubUser | null; u2: ClubUser | null };

/** Рядки форми «Учасники» зі слотів турніру; нікнейми беруться з `participantUsers` відповіді. */
function participantRowsFromTournament(t: any): ParticipantRow[] {
  const known = mergeParticipantUsers<ClubUser>([], t.participantUsers);
  const userOf = (id: string): ClubUser => known.find((u) => String(u._id) === id) || { _id: id, nickname: id };
  return (t.participants || []).map((slot: any) => {
    const ids = (slot.userIds || []).map(String);
    return { u1: ids[0] ? userOf(ids[0]) : null, u2: ids[1] ? userOf(ids[1]) : null };
  });
}

function tournamentToSettingsSnapshot(t: any) {
  return JSON.stringify({
    name: t.name || '',
    numGames: Number(t.numGames) || 1,
    scheduledDate: dateInputValueFromApi(t.scheduledDate) || null,
    publicDescription: (t.publicDescription != null ? String(t.publicDescription) : '').trim(),
    youtubeUrl: (t.youtubeUrl != null ? String(t.youtubeUrl) : '').trim(),
    address: (t.address != null ? String(t.address) : '').trim(),
    startTime: t.startTime != null ? String(t.startTime) : '',
    entryFee: entryFeeToPayload(entryFeeFromApi(t.entryFee)),
    arrivalNotes: (t.arrivalNotes != null ? String(t.arrivalNotes) : '').trim(),
    hideResultsAfterHalf: Boolean(t.hideResultsAfterHalf),
    applicationsOpen: t.applicationsOpen !== false,
    participants: (t.participants || []).map((p: any) => ({
      userIds: (p.userIds || []).map(String),
    })),
  });
}

export default function DashboardTournamentDetail(props: { disableCustomTheme?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const seatingRef = React.useRef<HTMLDivElement>(null);

  const [tournament, setTournament] = React.useState<any>(null);
  const [games, setGames] = React.useState<any[]>([]);
  const [standings, setStandings] = React.useState<any[]>([]);
  const [clubUsers, setClubUsers] = React.useState<ClubUser[]>([]);

  const [name, setName] = React.useState('');
  const [numGames, setNumGames] = React.useState(1);
  const [scheduledDate, setScheduledDate] = React.useState('');
  const [publicDescription, setPublicDescription] = React.useState('');
  const [youtubeUrl, setYoutubeUrl] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [startTime, setStartTime] = React.useState('');
  const [entryFee, setEntryFee] = React.useState('');
  const [arrivalNotes, setArrivalNotes] = React.useState('');
  const [hideHalf, setHideHalf] = React.useState(false);
  const [applicationsOpen, setApplicationsOpen] = React.useState(true);
  const [posterBusy, setPosterBusy] = React.useState(false);
  const [participantRows, setParticipantRows] = React.useState<ParticipantRow[]>([]);

  // Лічильники запитів: застарілу відповідь не застосовуємо поверх новішої.
  const [hydrateGuard] = React.useState(createLatestGuard);
  const [loadGuard] = React.useState(createLatestGuard);

  const isClub = user?.authType === 'Клуб';
  const isParticipantViewer = user?.authType === 'Учасник';
  const clubIdStr = user?._id != null ? String((user as any)._id) : '';
  const myUserIdStr = user?._id != null ? String((user as any)._id) : '';

  React.useEffect(() => {
    if (!isClub) return;
    (async () => {
      try {
        const { data } = await axios.get('/club/users');
        setClubUsers(data.items || []);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [isClub]);

  const knownUsers = React.useMemo(
    () => mergeParticipantUsers(clubUsers, tournament?.participantUsers),
    [clubUsers, tournament]
  );

  const canEdit = isClub && tournament?.clubId === clubIdStr && tournament?.status !== 'completed';

  const settingsPayload = React.useMemo(() => {
    const participants = participantRows
      .filter((r) => r.u1)
      .map((r) => ({
        userIds: [String(r.u1!._id), ...(r.u2 ? [String(r.u2._id)] : [])],
      }));
    return {
      name,
      numGames: Number(numGames) || 1,
      scheduledDate: scheduledDate || null,
      publicDescription: publicDescription.trim(),
      youtubeUrl: youtubeUrl.trim(),
      address: address.trim(),
      startTime,
      entryFee: entryFeeToPayload(entryFee),
      arrivalNotes: arrivalNotes.trim(),
      hideResultsAfterHalf: hideHalf,
      applicationsOpen,
      participants,
    };
  }, [name, numGames, scheduledDate, publicDescription, youtubeUrl, address, startTime, entryFee, arrivalNotes, hideHalf, applicationsOpen, participantRows]);

  /**
   * Тихо оновлює дані турніру, що лише читаються (склад, розсадка, нікнейми). Поля форми не чіпає:
   * відповідь на автозбереження не має затирати те, що користувач уже набрав далі.
   */
  const refreshTournament = React.useCallback(async () => {
    if (!id) return;
    const ticket = loadGuard.next();
    const { data } = await axios.get(`/tournament/${id}`);
    if (loadGuard.isLatest(ticket)) setTournament(data);
  }, [id, loadGuard]);

  const saveSettings = React.useCallback(
    async (body: typeof settingsPayload) => {
      await axios.put(`/club/tournament/${id}`, body);
      // Оновлення читаних даних не блокує наступне збереження; його помилка не псує вже збережене.
      refreshTournament().catch((e) => console.error(e));
    },
    [id, refreshTournament],
  );

  const maxSavedGameIndex = React.useMemo(
    () => games.reduce((max, g) => Math.max(max, Number(g.gameIndex) || 0), Number(tournament?.gamesSaved) || 0),
    [games, tournament?.gamesSaved],
  );
  const minNumGames = Math.max(1, maxSavedGameIndex);
  const isNumGamesValid = Number.isInteger(numGames) && numGames >= minNumGames;

  const autosave = useAutosave({
    enabled: Boolean(id) && canEdit && isNumGamesValid,
    value: settingsPayload,
    save: saveSettings,
    onError: (e: any) => {
      console.error(e);
      notify.error(e?.response?.data?.error || 'Не вдалося зберегти зміни');
    },
  });

  /**
   * Завантажує турнір повністю й заповнює форму з сервера. Лише початкове завантаження і дії,
   * що міняють турнір на сервері (старт, афіша, розсадка): автозбереження форму не перезаписує.
   */
  const refresh = React.useCallback(async () => {
    if (!id) return;
    const ticket = hydrateGuard.next();
    loadGuard.next();
    const [{ data: t }, { data: g }, { data: s }] = await Promise.all([
      axios.get(`/tournament/${id}`),
      axios.get(`/tournament/${id}/games`),
      axios.get(`/tournament/${id}/standings`),
    ]);
    if (!hydrateGuard.isLatest(ticket)) return;
    autosave.markSaved(tournamentToSettingsSnapshot(t));
    setTournament(t);
    setGames(g.items || []);
    setStandings((s.items || []).map((row: any, i: number) => ({ ...row, id: row.userId || i })));
    setName(t.name || '');
    setNumGames(t.numGames || 1);
    setScheduledDate(dateInputValueFromApi(t.scheduledDate));
    setPublicDescription(t.publicDescription != null ? String(t.publicDescription) : '');
    setYoutubeUrl(t.youtubeUrl != null ? String(t.youtubeUrl) : '');
    setAddress(t.address != null ? String(t.address) : '');
    setStartTime(t.startTime != null ? String(t.startTime) : '');
    setEntryFee(entryFeeFromApi(t.entryFee));
    setArrivalNotes(t.arrivalNotes != null ? String(t.arrivalNotes) : '');
    setHideHalf(Boolean(t.hideResultsAfterHalf));
    setApplicationsOpen(t.applicationsOpen !== false);
    setParticipantRows(participantRowsFromTournament(t));
  }, [id, hydrateGuard, loadGuard, autosave.markSaved]);

  /**
   * Дія, після якої форма перезавантажується з сервера: спершу зберігаємо незбережені правки,
   * інакше вони б загубилися. Якщо зберегти не вдалося, дію не виконуємо.
   */
  const runAndReload = async (action: () => Promise<unknown>): Promise<boolean> => {
    if (!(await autosave.flush())) return false;
    await action();
    await refresh();
    return true;
  };

  React.useEffect(() => {
    if (!id) return;
    refresh().catch((e) => {
      console.error(e);
      navigate('/profile/tournaments');
    });
  }, [id, refresh, navigate]);

  const savePoster = async (request: () => Promise<unknown>) => {
    setPosterBusy(true);
    try {
      await runAndReload(request);
    } catch (e: any) {
      notify.error(e?.response?.data?.error || 'Не вдалося зберегти афішу');
    } finally {
      setPosterBusy(false);
    }
  };

  const nick = (u: ClubUser | null) => u?.nickname || u?.name || u?.email || '';

  const seatingLabel = (cell: { userIds: string[] } | undefined) => {
    if (!cell?.userIds?.length) return '—';
    return cell.userIds
      .map((uid) => nick(knownUsers.find((u) => u._id === uid) || { _id: uid, nickname: uid }))
      .join(' / ');
  };

  const startTournament = async () => {
    if (!id || !isClub) return;
    try {
      await runAndReload(() => axios.post(`/club/tournament/${id}/start`));
    } catch (e: any) {
      notify.error(e?.response?.data?.error || 'Помилка');
    }
  };

  const completeTournament = async () => {
    if (!id || !isClub) return;
    if (!(await confirmAction('Завершити турнір?', 'Завершити'))) return;
    try {
      await runAndReload(() => axios.post(`/club/tournament/${id}/complete`));
    } catch (e: any) {
      notify.error(e?.response?.data?.error || 'Помилка');
    }
  };

  const onGenerateSeating = async () => {
    if (!id || !isClub || !tournament) return;
    if (participantRows.filter((r) => r.u1).length !== 10) {
      notify.error('Для розсадки потрібно рівно 10 команд/учасників (заповніть усі рядки).');
      return;
    }
    const participants = participantRows
      .filter((r) => r.u1)
      .map((r) => ({
        userIds: [String(r.u1!._id), ...(r.u2 ? [String(r.u2._id)] : [])],
      }));
    try {
      if (!(await autosave.flush())) return;
      const { data } = await axios.post<{
        data?: string;
        relaxedConstraints?: boolean;
        error?: string;
      }>(`/club/tournament/${id}/seating/generate`, { participants });
      await refresh();
      notify.success(
        data.relaxedConstraints
          ? 'Розсадку збережено на сервері. Для однієї або кількох ігор не вдалося уникнути повтору того ж місця — там використано випадкову перестановку.'
          : 'Розсадку згенеровано на сервері та збережено'
      );
    } catch (e: any) {
      notify.error(e?.response?.data?.error || 'Помилка');
    }
  };

  const downloadSeatingPng = async () => {
    const el = seatingRef.current;
    if (!el || !id) return;
    try {
      await downloadSeatingAsPng(el, `seating-${id}.png`);
    } catch (e) {
      console.error(e);
      notify.error('Не вдалося зробити скріншот');
    }
  };

  const addParticipantRow = () => {
    if (participantRows.length >= 10) return;
    setParticipantRows([...participantRows, { u1: null, u2: null }]);
  };

  const removeParticipantRow = (i: number) => {
    setParticipantRows(participantRows.filter((_, j) => j !== i));
  };

  const setRowUser = (i: number, slot: 1 | 2, u: ClubUser | null) => {
    const next = [...participantRows];
    if (!next[i]) next[i] = { u1: null, u2: null };
    if (slot === 1) next[i] = { ...next[i], u1: u };
    else next[i] = { ...next[i], u2: u };
    setParticipantRows(next);
  };



  const isClubOwner = isClub && tournament?.clubId === clubIdStr;
  const canHostGames = isClubOwner || Boolean(tournament?.canHostGames);
  const allGamesSaved = tournament && tournament.gamesSaved >= tournament.numGames;

  /** Найближча гра без збереженого результату (те саме, що nextGameIndex з API, але з актуального списку games після refresh). */
  const nextUnsavedGameIndex = React.useMemo(() => {
    if (!tournament || tournament.status !== 'in_progress') return null;
    const numGames = Number(tournament.numGames) || 0;
    if (numGames < 1) return null;
    const saved = new Set(
      (games || [])
        .map((g: { gameIndex?: number }) => Number(g.gameIndex))
        .filter((i: number) => Number.isFinite(i) && i >= 1)
    );
    if (saved.size >= numGames) return null;
    for (let i = 1; i <= numGames; i++) {
      if (!saved.has(i)) return i;
    }
    return null;
  }, [tournament, games]);

  if (!tournament && id) {
    return (
      <AppTheme {...props}>
        <CssBaseline enableColorScheme />
        <ProfilePage title="Турнір">
          <Typography>Завантаження…</Typography>
        </ProfilePage>
      </AppTheme>
    );
  }

  return (
    <AppTheme {...props}>
      <CssBaseline enableColorScheme />
      <ProfilePage title={tournament?.name || 'Турнір'}>
            <Box sx={{ width: '100%', maxWidth: 1000 }}>
              <Button size="small" onClick={() => navigate('/profile/tournaments')} sx={{ mb: 1 }}>
                ← До списку
              </Button>
              <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.25} sx={{ mb: 1 }}>
                {canHostGames && tournament?.status === 'in_progress' && nextUnsavedGameIndex != null && (
                  <Button
                    component={Link}
                    to={`/profile/tournament/${id}/game/${nextUnsavedGameIndex}`}
                    variant="outlined"
                    color="secondary"
                    size="small"
                    sx={{
                      py: 0.25,
                      px: 1,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      minWidth: 'auto',
                      flexShrink: 0,
                      lineHeight: 1.5,
                    }}
                  >
                    Діюча гра
                  </Button>
                )}
                {isClubOwner && (
                  <Button component={Link} to={`/tournaments/${id}?tab=applications`} variant="outlined" size="small">
                    Заявки
                  </Button>
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Статус: {statusUa[tournament?.status] || tournament?.status} · Ігор: {tournament?.numGames} ·
                Зіграно: {tournament?.gamesSaved ?? 0}
                {tournament?.winnerNickname ? ` · Переможець: ${tournament.winnerNickname}` : ''}
              </Typography>
              {id ? (
                <Box sx={{ mb: 2 }}>
                  <TournamentShareLink tournamentId={id} />
                </Box>
              ) : null}

              {isParticipantViewer ? (
                <>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Рейтинг турніру
                  </Typography>
                  <Box sx={{ mb: 3 }}>
                    <BrandTable
                      columns={STANDINGS_COLUMNS}
                      rows={standings}
                      getRowKey={(row) => row.userId ?? row.rank}
                      pageSize={25}
                      emptyText="Рейтинг зʼявиться після першої збереженої гри."
                      minWidth={720}
                      highlightRow={(row) => String(row.userId) === myUserIdStr}
                    />
                  </Box>
                </>
              ) : null}

              {canEdit && (
                <Paper sx={{ p: 2, mb: 2 }}>
                  <Stack direction="row" flexWrap="wrap" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
                    <Typography variant="subtitle1">Налаштування</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {autosave.state === 'saving' ? 'Збереження…' : autosave.state === 'error' ? 'Помилка збереження' : 'Зміни зберігаються автоматично'}
                    </Typography>
                  </Stack>
                  <Stack spacing={2}>
                    <TextField label="Назва" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
                    <TextField
                      label="Кількість ігор"
                      type="number"
                      inputProps={{ min: minNumGames }}
                      value={numGames}
                      onChange={(e) => setNumGames(Number(e.target.value))}
                      error={!isNumGamesValid}
                      helperText={
                        !isNumGamesValid
                          ? `Мінімум ${minNumGames} (вже збережено ігор: ${tournament?.gamesSaved ?? 0})`
                          : tournament?.status === 'in_progress'
                            ? `Можна змінювати під час турніру (мінімум ${minNumGames})`
                            : undefined
                      }
                      fullWidth
                    />
                    <TextField
                      label="Дата"
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                    />
                    <TournamentVenueFields
                      address={address}
                      startTime={startTime}
                      entryFee={entryFee}
                      arrivalNotes={arrivalNotes}
                      onAddressChange={setAddress}
                      onStartTimeChange={setStartTime}
                      onEntryFeeChange={setEntryFee}
                      onArrivalNotesChange={setArrivalNotes}
                    />
                    <TextField
                      label="Публічний опис"
                      value={publicDescription}
                      onChange={(e) => setPublicDescription(e.target.value)}
                      fullWidth
                      multiline
                      minRows={3}
                      helperText="Показується на публічній афіші поруч із постером"
                      InputLabelProps={{ shrink: Boolean(publicDescription) }}
                    />
                    {isClubOwner && (
                      <TournamentPosterField
                        posterUrl={tournament?.posterUrl ?? null}
                        busy={posterBusy}
                        onPick={(image) => savePoster(() => axios.post(`/club/tournament/${id}/poster`, { image }))}
                        onRemove={() => savePoster(() => axios.delete(`/club/tournament/${id}/poster`))}
                      />
                    )}
                    <TextField
                      label="Посилання на YouTube (необовʼязково)"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      fullWidth
                      placeholder="https://www.youtube.com/@..."
                      helperText={`Порожнє — кнопка на публічній сторінці веде на ${DEFAULT_TOURNAMENT_YOUTUBE_URL}`}
                      InputLabelProps={{ shrink: Boolean(youtubeUrl) }}
                    />
                    <FormControlLabel
                      control={<Checkbox checked={hideHalf} onChange={(e) => setHideHalf(e.target.checked)} />}
                      label="Приховувати результати після 50% до завершення турніру"
                    />
                    {tournament?.status === 'draft' && (
                      <Box>
                        <FormControlLabel
                          control={
                            <Switch checked={applicationsOpen} onChange={(e) => setApplicationsOpen(e.target.checked)} />
                          }
                          label={applicationsOpen ? 'Прийом заявок відкрито' : 'Прийом заявок призупинено'}
                        />
                        <Typography variant="caption" color="text.secondary" component="p">
                          Нові заявки не приймаються, поки прийом призупинено. Вже подані заявки лишаються, їх можна
                          схвалювати і відкликати.
                        </Typography>
                      </Box>
                    )}
                    <Typography variant="subtitle2">Учасники (до 10; для розсадки потрібно 10)</Typography>
                    {participantRows.map((row, i) => (
                      <Stack key={i} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Autocomplete
                          sx={{ minWidth: 200, flex: 1 }}
                          options={knownUsers}
                          getOptionLabel={(o) => nick(o)}
                          isOptionEqualToValue={(o, v) => String(o._id) === String(v._id)}
                          value={row.u1}
                          onChange={(_, v) => setRowUser(i, 1, v)}
                          renderInput={(params) => <TextField {...params} label={`Гравець 1 (${i + 1})`} />}
                        />
                        <Autocomplete
                          sx={{ minWidth: 200, flex: 1 }}
                          options={knownUsers}
                          getOptionLabel={(o) => nick(o)}
                          isOptionEqualToValue={(o, v) => String(o._id) === String(v._id)}
                          value={row.u2}
                          onChange={(_, v) => setRowUser(i, 2, v)}
                          renderInput={(params) => <TextField {...params} label="Партнер (опц.)" />}
                        />
                        <OutlinedActionIconButton aria-label="Видалити рядок учасника" onClick={() => removeParticipantRow(i)}>
                          <DeleteIcon />
                        </OutlinedActionIconButton>
                      </Stack>
                    ))}
                    <Stack direction="row" spacing={1} flexWrap="wrap">
                      <Button startIcon={<AddIcon />} onClick={addParticipantRow} disabled={participantRows.length >= 10}>
                        Додати учасника
                      </Button>
                      {tournament?.status === 'draft' && (
                        <Button variant="outlined" color="success" onClick={startTournament}>
                          Почати турнір
                        </Button>
                      )}
                      {tournament?.status === 'in_progress' && allGamesSaved && (
                        <Button variant="contained" color="secondary" onClick={completeTournament}>
                          Завершити турнір
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </Paper>
              )}

              {!isParticipantViewer && isClubOwner && (tournament?.status === 'draft' || tournament?.status === 'in_progress') && (
                <Paper sx={{ p: 2, mb: 2 }}>
                  <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
                    <Button variant="outlined" onClick={onGenerateSeating}>
                      Згенерувати розсадку
                    </Button>
                  </Stack>
                </Paper>
              )}

              {(!isParticipantViewer || canHostGames) && tournament?.seatingByGame && (
                <Paper sx={{ p: 2, mb: 2 }} ref={seatingRef} className="mafia-seating-png-export">
                  <TournamentSeatingTiles
                    numGames={tournament.numGames}
                    seatingByGame={tournament.seatingByGame}
                    formatSeat={(userIds) =>
                      seatingLabel(userIds?.length ? { userIds } : undefined)
                    }
                    title="Розсадка"
                    titleAction={
                      isClubOwner ? (
                        <Button variant="outlined" size="small" onClick={downloadSeatingPng}>
                          Завантажити скріншот розсадки
                        </Button>
                      ) : null
                    }
                  />
                </Paper>
              )}

              {!isParticipantViewer || canHostGames ? (
                <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
                  Ігри
                </Typography>
              ) : null}
              {!isParticipantViewer || canHostGames ? (
              <Stack spacing={1} sx={{ mb: 2 }}>
                {Array.from({ length: tournament?.numGames || 0 }, (_, i) => i + 1).map((k) => {
                  const g = games.find((x) => Number(x.gameIndex) === k);
                  const saved = Boolean(g && !g.hidden);
                  const hidden = g?.hidden;
                  const canPlay =
                    tournament?.status === 'in_progress' &&
                    canHostGames &&
                    nextUnsavedGameIndex === k;
                  return (
                    <Stack key={k} direction="row" alignItems="center" spacing={1}>
                      <Typography sx={{ width: 80 }}>Гра {k}</Typography>
                      {hidden ? (
                        <Typography color="text.secondary" sx={{ filter: 'blur(4px)', userSelect: 'none' }}>
                          Приховано
                        </Typography>
                      ) : saved ? (
                        <Button component={Link} size="small" to={`/profile/tournament/${id}/game/${k}`}>
                          Переглянути
                        </Button>
                      ) : canPlay ? (
                        <Button component={Link} size="small" variant="contained" to={`/profile/tournament/${id}/game/${k}`}>
                          Грати
                        </Button>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          {canHostGames
                            ? 'Заблоковано (спочатку збережіть попередню гру)'
                            : 'Ще не зіграно'}
                        </Typography>
                      )}
                    </Stack>
                  );
                })}
              </Stack>
              ) : null}

              {!isParticipantViewer ? (
                <>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Рейтинг турніру
                  </Typography>
                  <Box sx={{ mb: 2 }}>
                    <BrandTable
                      columns={STANDINGS_COLUMNS}
                      rows={standings}
                      getRowKey={(row) => row.userId ?? row.rank}
                      pageSize={25}
                      emptyText="Рейтинг зʼявиться після першої збереженої гри."
                      minWidth={720}
                    />
                  </Box>
                </>
              ) : null}

            </Box>
      </ProfilePage>
    </AppTheme>
  );
}
