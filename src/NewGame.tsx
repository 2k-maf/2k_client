import * as React from 'react';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Divider from '@mui/material/Divider';
import ListItemText from '@mui/material/ListItemText';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import Avatar from '@mui/material/Avatar';
import Typography from '@mui/material/Typography';
import AppTheme from "./theme/AppTheme";
import { brandColors, brandFonts, fg, withAlpha } from "./theme/brand";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import KillTargetIcon from '@mui/icons-material/GpsFixed';
import LogoutIcon from '@mui/icons-material/Logout';
import WarningIcon from '@mui/icons-material/Warning';
import Stack from "@mui/material/Stack";
import MuiCard from "@mui/material/Card";
import Grid from "@mui/material/Grid2";
import {useEffect, useMemo} from "react";
import useMediaQuery from "@mui/material/useMediaQuery";
import axios from "./axios";
import BrandPage from "./components/brand/BrandPage";
import {useLocation, useNavigate, useParams} from "react-router-dom";
import {Popover} from "@mui/material";
import Box from "@mui/material/Box";
import { invalidateClubRatingCache } from "./utils/clubRatingCache";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import RefreshIcon from "@mui/icons-material/Refresh";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import {useAuth} from "./AuthProvider";
import {vancouverTodayYmd} from "./utils/vancouverDate";
import AbbrLegend from "./components/brand/AbbrLegend";
import { confirmAction, notify } from "./components/feedback/feedback";
import PlayerNickPicker from "./components/PlayerNickPicker";
import { reseatPlayer } from "./reseatPlayer";
import { votingFromNominated } from "./stream/activeGameSync";
import ObsMuteButton, { compactHeaderQuery } from "./stream/ObsMuteButton";
import { isSeatInactive, nextSeatMark, seatMark, seatMarkAction } from "./seatMark";
import { useActiveGameSync } from "./stream/useActiveGameSync";
import { mergeParticipantUsers } from "./utils/participantUsers";

/**
 * Палець ведучого потребує зони дотику ≥44px. Лише для сенсорних екранів:
 * на десктопі з мишею сітка протоколу лишається щільною, як була.
 */
const touchTargetSx = {
  '@media (pointer: coarse)': {
    minHeight: 44,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
} as const;

/**
 * Пропси клітинки протоколу, яку натискає ведучий. Клітинка лишається `Grid`,
 * щоб не змінити вигляд, але клавіатура і читач екрана бачать її як кнопку.
 */
const cellButton = (label: string, onActivate: (el: HTMLElement) => void) => ({
  role: 'button',
  tabIndex: 0,
  'aria-label': label,
  onClick: (e: React.MouseEvent<HTMLElement>) => onActivate(e.currentTarget),
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onActivate(e.currentTarget);
  },
});

const RolesPoolDefault = [1, 2, 3, 4]
const RolesPoolMap: Record<number, string> = {
  0: '',
  1: 'М1',
  2: 'М2',
  3: 'Д',
  4: 'Ш'
}

/** Бекенд зберігає ролі рядками (normalizeRole); у формі потрібні числа 0–4 для RolesPoolMap. */
function apiRoleToUiRole(raw: unknown, mafiaSlot: { n: number }): number {
  if (typeof raw === 'number' && raw >= 0 && raw <= 4 && Number.isFinite(raw)) {
    return raw;
  }
  const s = String(raw ?? '').toLowerCase();
  if (s === 'cit' || s === 'citizen') return 0;
  if (s === 'don') return 3;
  if (s === 'sher' || s === 'sheriff') return 4;
  if (s === 'maf' || s === 'mafia') {
    mafiaSlot.n += 1;
    return mafiaSlot.n <= 1 ? 1 : 2;
  }
  return 0;
}

const createInitialPlayers = () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((acc, n) => {
  acc[n] = {n, title: `Гість ${n}`, warnings: 0, role: 0, killed: 0, bestTurn: {} as Record<number, string>, bonusPoints: 0};
  return acc
}, {} as Record<number, any>);

const createInitialVotings = () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((acc, c) => {
  acc[c] = {c, title: `День ${c}`, candidates: []};
  return acc
}, {} as Record<number, any>);

const STORAGE_KEY = 'ratingGameState';

const BONUS_RATING_WIN = [0.3, 0.4, 0.5];
const BONUS_RATING_LOSS = [0.1, 0.2, 0.3];
/** Турнір: ДБ і штрафи такої самої шкали, як у рейтингу (штраф — той самий модуль, з мінусом). */
const BONUS_TOURNAMENT_WIN = BONUS_RATING_WIN;
const BONUS_TOURNAMENT_LOSS = BONUS_RATING_LOSS;
const PENALTY_TOURNAMENT_WIN = BONUS_RATING_WIN.map((v) => -v);
const PENALTY_TOURNAMENT_LOSS = BONUS_RATING_LOSS.map((v) => -v);

const loadSavedState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const today = vancouverTodayYmd();
    if (!parsed._vancouverSavedYmd || parsed._vancouverSavedYmd !== today) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch { return null; }
};

const loadTournamentDraft = (key: string) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
};

/** Гравці збереженої гри (API) → стан форми: ролі числами, ОП5 — об'єктом місце → колір. */
function playersFromApi(apiPlayers: any[]): Record<number, any> {
  const restored = createInitialPlayers();
  const mafiaSlot = { n: 0 };
  for (let seat = 1; seat <= 10; seat++) {
    const p = (apiPlayers || []).find((x: any) => Number(x.n) === seat);
    if (!p) continue;
    const bt: Record<number, string> = {};
    (p.bestTurn || []).forEach((x: any) => {
      if (x && x.n != null) bt[Number(x.n)] = x.color;
    });
    restored[seat] = {
      ...restored[seat],
      ...p,
      n: seat,
      role: apiRoleToUiRole(p.role, mafiaSlot),
      bestTurn: bt,
      id: p.id ? String(p.id) : '',
      pendingTeamIds: undefined,
    };
  }
  return restored;
}

/** Діюча гра з бекенду → місця форми. Ролі вже роздані, тож нуль лишається лише там, де їх ще немає. */
function playersFromActiveGame(
  apiPlayers: Array<{ seat?: number; nickname?: string; id?: string; role?: unknown; fouls?: number; killed?: number }>,
) {
  const restored = createInitialPlayers();
  const mafiaSlot = { n: 0 };
  const ordered = [...(apiPlayers || [])].sort((a, b) => Number(a.seat) - Number(b.seat));
  for (const player of ordered) {
    const seat = Number(player.seat);
    if (seat < 1 || seat > 10) continue;
    restored[seat] = {
      ...restored[seat],
      title: player.nickname || restored[seat].title,
      id: player.id || '',
      role: apiRoleToUiRole(player.role, mafiaSlot),
      warnings: Number.isInteger(player.fouls) ? player.fouls : 0,
      killed: seatMark(player.killed),
    };
  }
  return restored;
}

function applySeatingFromTournament(
  seatMap: Record<string, { userIds: string[] }> | undefined,
  clubMemberList: any[],
  setPlayers: (fn: any) => void
) {
  const nick = (oid: string) => {
    const u = clubMemberList.find((x: any) => String(x._id) === String(oid));
    return u?.nickname || u?.name || String(oid);
  };
  const restored = createInitialPlayers();
  if (seatMap && typeof seatMap === 'object') {
    for (let s = 1; s <= 10; s++) {
      const cell = seatMap[String(s)];
      if (!cell?.userIds?.length) continue;
      if (cell.userIds.length === 1) {
        const oid = String(cell.userIds[0]);
        restored[s] = { ...restored[s], title: nick(oid), id: oid, pendingTeamIds: undefined };
      } else {
        const [a, b] = cell.userIds.map(String);
        restored[s] = {
          ...restored[s],
          title: `${nick(a)} / ${nick(b)}`,
          id: '',
          pendingTeamIds: [a, b],
        };
      }
    }
  }
  setPlayers(restored);
}

const SEATS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

type SeatDrag = {
  from: number;
  to: number;
  pointerId: number;
  tops: number[];
  height: number;
  title: string;
  x: number;
  y: number;
};

/** Ціль обміну — за центром чіпа. Третина рядка вже достатня, бордюр — ні. */
function seatForChipY(y: number, drag: { tops: number[]; height: number; from: number }) {
  const { tops, height, from } = drag;
  const count = tops.length;
  const lead = height * 0.32;
  let over = 0;
  if (y < tops[0]) over = 0;
  else if (y >= tops[count - 1] + height) over = count - 1;
  else {
    for (let i = 0; i < count; i++) {
      if (y >= tops[i] && y < tops[i] + height) {
        over = i;
        break;
      }
    }
  }
  const overSeat = over + 1;
  if (overSeat === from) return from;
  if (from < overSeat) return y >= tops[over] + lead ? overSeat : Math.max(from, overSeat - 1);
  return y <= tops[over] + height - lead ? overSeat : Math.min(from, overSeat + 1);
}

function swapSeatContents(players: Record<number, any>, from: number, to: number) {
  if (from === to) return players;
  const next = { ...players };
  const a = next[from];
  const b = next[to];
  next[from] = { ...b, n: from };
  next[to] = { ...a, n: to };
  return next;
}

export default function NewGame(props: { disableCustomTheme?: boolean }) {
  const { user, canRecordRatingGame } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { tournamentId, gameIndex: gameIndexStr, gameId: editGameId } =
    useParams<{ tournamentId: string; gameIndex: string; gameId: string }>();
  const isTournamentGame = Boolean(tournamentId && gameIndexStr);
  const tournamentStorageKey = isTournamentGame ? `tournamentGame_${tournamentId}_${gameIndexStr}` : '';
  /** Редагування вже збереженої рейтингової гри (клуб або ведучий, що її записав). */
  const isEditingRatingGame = Boolean(editGameId);
  const isRatingGame = location.pathname.endsWith('new-game-rating') || isEditingRatingGame;
  // Збережена гра приходить з сервера, тож чернетку з localStorage для неї не беремо.
  const saved = React.useRef(
    isTournamentGame
      ? loadTournamentDraft(tournamentStorageKey)
      : isRatingGame && !isEditingRatingGame
        ? loadSavedState()
        : null
  ).current;

  const [readOnlyTournament, setReadOnlyTournament] = React.useState(false);
  /** Редагування вже збереженої гри турніру (клуб, турнір триває). */
  const [editingSavedTournamentGame, setEditingSavedTournamentGame] = React.useState(false);
  const [tournamentHidden, setTournamentHidden] = React.useState(false);
  const [tournamentTitle, setTournamentTitle] = React.useState('');
  const [tournamentNumGames, setTournamentNumGames] = React.useState(0);

  const [clubUsers, setClubUsers] = React.useState<any[]>([]);
  /** Унікальні гравці вечора (розсадка + ігри сьогодні) для топу пікера. */
  const [eveningPlayers, setEveningPlayers] = React.useState<Array<{ id: string; title: string }>>([]);
  const [winState, setWinState] = React.useState(saved?.winState || '');
  const [hideRoles, setHideRoles] = React.useState(saved?.hideRoles || false);
  const [preventSleepMode, setPreventSleepMode] = React.useState(true);
  const [votings, setVotings] = React.useState(saved?.votings || createInitialVotings());
  const [activeVoting, setActiveVoting] = React.useState(saved?.activeVoting || null as { c: number, candidates: [] } | null);

  const [players, _setPlayers] = React.useState(saved?.players || createInitialPlayers());
  const setPlayers = (item: any) => _setPlayers(() => item);
  const isLiveTournamentGame = isTournamentGame && !readOnlyTournament && !editingSavedTournamentGame && !tournamentHidden;
  const adoptLiveGame = useActiveGameSync((isRatingGame && !isEditingRatingGame) || isLiveTournamentGame, players, activeVoting);
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const flyFromRef = React.useRef<Map<string, number> | null>(null);
  const [seatDrag, setSeatDrag] = React.useState<SeatDrag | null>(null);
  const [bonusAnchorEl, setBonusAnchorEl] = React.useState<HTMLElement | null>(null);
  const [bonusPlayerN, setBonusPlayerN] = React.useState<number>(0);
  const [legendAnchorEl, setLegendAnchorEl] = React.useState<HTMLElement | null>(null);

  /** Збережену гру можна правити й після вибору переможця. */
  const editingSaved = isEditingRatingGame || (editingSavedTournamentGame && isTournamentGame);
  const gameLockedAfterWin = Boolean(winState && !editingSaved);

  /** Чи є що скидати: не лише дефолтні «Гість N». */
  const formCanReset = useMemo(() => {
    if (winState || activeVoting) return true;
    return Object.values(players).some((p: any) => {
      if (!p) return false;
      if (p.id) return true;
      if (p.warnings || p.role || p.killed || p.bonusPoints) return true;
      const title = String(p.title || '').trim();
      return Boolean(title && !title.startsWith('Гість'));
    });
  }, [players, winState, activeVoting]);

  useEffect(() => {
    if (!isRatingGame || isEditingRatingGame) return;
    const hasRealPlayers = Object.values(players).some((p: any) => {
      if (p?.id) return true;
      const title = String(p?.title || '');
      return Boolean(title && !title.startsWith('Гість'));
    });
    if (!hasRealPlayers) return;
    const state = {
      players,
      votings,
      activeVoting,
      winState,
      hideRoles,
      _vancouverSavedYmd: vancouverTodayYmd(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [players, votings, activeVoting, winState, hideRoles, isRatingGame, isEditingRatingGame]);

  useEffect(() => {
    if (!isTournamentGame || !tournamentStorageKey || readOnlyTournament || tournamentHidden) return;
    const hasContent = Object.values(players).some(
      (p: any) => p.title && !String(p.title).startsWith('Гість')
    );
    if (!hasContent) return;
    const state = { players, votings, activeVoting, winState, hideRoles };
    localStorage.setItem(tournamentStorageKey, JSON.stringify(state));
  }, [players, votings, activeVoting, winState, hideRoles, isTournamentGame, tournamentStorageKey, readOnlyTournament, tournamentHidden]);

  React.useEffect(() => {
    if (SEATS.every((s) => players[s]?.rowKey)) return;
    const next = { ...players };
    for (const s of SEATS) {
      if (next[s] && !next[s].rowKey) {
        next[s] = { ...next[s], rowKey: `row-${Math.random().toString(36).slice(2, 10)}` };
      }
    }
    setPlayers(next);
  }, [players]);

  React.useLayoutEffect(() => {
    const before = flyFromRef.current;
    const sheet = sheetRef.current;
    if (!before || !sheet) return;
    flyFromRef.current = null;
    const movers: HTMLElement[] = [];
    sheet.querySelectorAll<HTMLElement>('[data-seat-body]').forEach((el) => {
      const prevTop = el.dataset.seatKey ? before.get(el.dataset.seatKey) : undefined;
      if (prevTop == null) return;
      const dy = prevTop - el.getBoundingClientRect().top;
      if (!dy) return;
      el.style.transition = 'none';
      el.style.transform = `translateY(${dy}px)`;
      el.style.zIndex = '4';
      el.style.backgroundColor = 'var(--template-palette-dk-bg)';
      movers.push(el);
    });
    if (!movers.length) return;
    sheet.getBoundingClientRect();
    requestAnimationFrame(() => {
      movers.forEach((el) => {
        el.style.transition = '';
        el.style.transform = '';
      });
      window.setTimeout(() => {
        movers.forEach((el) => {
          el.style.zIndex = '';
          el.style.backgroundColor = '';
        });
      }, 260);
    });
  }, [players]);

  const resetGame = () => {
    setPlayers(createInitialPlayers());
    setVotings(createInitialVotings());
    setActiveVoting(null);
    setWinState('');
    setHideRoles(false);
    setBonusAnchorEl(null);
    setBonusPlayerN(0);
    localStorage.removeItem(STORAGE_KEY);
    if (tournamentStorageKey) localStorage.removeItem(tournamentStorageKey);
  };

  /** Підтягнути діючу гру вечора в форму, не відправляючи її назад як правку. */
  const applyLiveGame = (live: { seatingId?: string | null; game?: number | null; players?: any[]; nominated?: unknown }) => {
    if (live?.game != null && live.players?.length === 10) {
      setPlayers(playersFromActiveGame(live.players));
      setActiveVoting(votingFromNominated(live.nominated) as any);
    }
    adoptLiveGame(live?.seatingId ? String(live.seatingId) : null);
  };

  const reloadLiveGame = async () => {
    try {
      const { data: live } = await axios.get('/club/active-rating-game');
      applyLiveGame(live);
    } catch (e) {
      console.error('Failed to load active rating game', e);
    }
  };

  /** Підтвердження + очищення localStorage; для рейтингової гри тягнемо діючу гру вечора, для турніру — розсадку гри. */
  const resetFormWithConfirm = async () => {
    if (readOnlyTournament || tournamentHidden || !formCanReset) return;
    if (!(await confirmAction('Скинути форму? Локальний кеш гри в браузері буде очищено.', 'Скинути'))) {
      return;
    }
    resetGame();
    if (isRatingGame) {
      await reloadLiveGame();
    } else if (isTournamentGame && tournamentId && gameIndexStr) {
      try {
        const { data: tour } = await axios.get(`/tournament/${tournamentId}`);
        const seatMap = tour.seatingByGame?.[String(Number(gameIndexStr))];
        applySeatingFromTournament(seatMap, clubUsers, setPlayers);
      } catch (e) {
        console.error('Failed to reload tournament seating', e);
      }
    }
  };

  const setPlayerNickname = (n: number, title: string, id: string) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (gameLockedAfterWin && !(isTournamentGame && players[n]?.pendingTeamIds?.length)) {
      notify.info('Гра закінчена');
      return;
    }
    setPlayers(reseatPlayer(players, n, title, id));
  };

  const addWarning = (n: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (!n) return;
    if (gameLockedAfterWin) {
      notify.info('Гра закінчена');
      return;
    }
    setPlayers({...players, [n]: {...players[n], warnings: (players[n].warnings + 1) % 5}});
  }

  const addRole = (n: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (n === 0) {
      return setHideRoles(!hideRoles);
    }
    if (gameLockedAfterWin) {
      notify.info('Гра закінчена');
      return;
    }
    const currentRole = players[n].role || 0;
    const pool = RolesPoolDefault.filter(role => !rolesPool.includes(role));
    let role = pool.length ? pool.find((r) => r > currentRole) : 0;
    role = role || 0;
    setPlayers({...players, [n]: {...players[n], role}});
  }

  const killPlayer = (n: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (gameLockedAfterWin) {
      notify.info('Гра закінчена');
      return;
    }
    const firstKilledTaken = Object.values(players).some((p: any) => p.n !== n && p.killed === 1);
    const killed = nextSeatMark(players[n].killed, firstKilledTaken);
    setPlayers({...players, [n]: {...players[n], killed, bestTurn: killed === 1 ? players[n].bestTurn : {}}});
  }

  const isPlayerWinner = (n: number) => {
    const role = players[n]?.role;
    return winState === 'mafia' ? [1, 2, 3].includes(role) : [0, 4].includes(role);
  };

  /** Турнір: після зміни переможця або старої чернетки скидаємо бонуси/штрафи, що виходять за межі команди. */
  useEffect(() => {
    if (!isTournamentGame || !winState || readOnlyTournament) return;
    const maxWin = Math.max(...BONUS_TOURNAMENT_WIN);
    const maxLoss = Math.max(...BONUS_TOURNAMENT_LOSS);
    _setPlayers((prev: Record<number, any>) => {
      let changed = false;
      const out = { ...prev };
      for (const k of Object.keys(out)) {
        const n = Number(k);
        if (!Number.isFinite(n)) continue;
        const role = out[n]?.role;
        const won = winState === 'mafia' ? [1, 2, 3].includes(role) : [0, 4].includes(role);
        const bp = Number(out[n]?.bonusPoints) || 0;
        const maxAbs = won ? maxWin : maxLoss;
        if (Math.abs(bp) > maxAbs) {
          out[n] = { ...out[n], bonusPoints: 0 };
          changed = true;
        }
      }
      return changed ? out : prev;
    });
  }, [isTournamentGame, winState, readOnlyTournament]);

  /** Рейтинг: після зміни переможця бонус іншої команди стає недійсним (сервер його відхилить). */
  useEffect(() => {
    if (!isRatingGame || !winState) return;
    _setPlayers((prev: Record<number, any>) => {
      let changed = false;
      const out = { ...prev };
      for (const k of Object.keys(out)) {
        const n = Number(k);
        if (!Number.isFinite(n)) continue;
        const role = out[n]?.role;
        const won = winState === 'mafia' ? [1, 2, 3].includes(role) : [0, 4].includes(role);
        const bp = Number(out[n]?.bonusPoints) || 0;
        if (bp && !(won ? BONUS_RATING_WIN : BONUS_RATING_LOSS).includes(bp)) {
          out[n] = { ...out[n], bonusPoints: 0 };
          changed = true;
        }
      }
      return changed ? out : prev;
    });
  }, [isRatingGame, winState]);

  const openBonusPopover = (anchor: HTMLElement, n: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    setBonusAnchorEl(anchor);
    setBonusPlayerN(n);
  };

  const selectBonus = (pts: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    const current = players[bonusPlayerN].bonusPoints;
    setPlayers({...players, [bonusPlayerN]: {...players[bonusPlayerN], bonusPoints: current === pts ? 0 : pts}});
    setBonusAnchorEl(null);
  };

  const supportFive = (n: number, i: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (gameLockedAfterWin) {
      notify.info('Гра закінчена');
      return;
    }
    const current = {...(players[n].bestTurn || {})};

    Object.keys(players).forEach((key) => {
      if (Number(key) !== n) {
        players[Number(key)].bestTurn = {};
      }
    });

    const currentColor = current[i];
    if (currentColor === 'black') {
      current[i] = 'red';
    } else if (currentColor === 'red') {
      delete current[i];
    } else {
      if (Object.keys(current).length >= 5) return;
      current[i] = 'black';
    }

    setPlayers({...players, [n]: {...players[n], bestTurn: current}});
  }

  const promoteVote = (n: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (gameLockedAfterWin) {
      notify.info('Гра закінчена');
      return;
    }
    if (!n) return;
    const currentVoting = activeVoting || votings[1];
    // if (!activeVoting) setActiveVoting(() => votings[0]);
    const activeVotingCandidates = currentVoting?.candidates || []
    const isExists = activeVotingCandidates.find(([candidate]: [number, number]) => candidate === n);
    if (isExists) {
      return;
    }
    activeVotingCandidates.push([n, 0]);
    // activeVotingCandidates[n] = 0;

    setVotings(() => ({...votings, [currentVoting?.c]: {...currentVoting, candidates: activeVotingCandidates}}));
    setActiveVoting(() => ({ ...currentVoting }));
  }

  const voteForPlayer = (candidateIndex: number, votes: number) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (gameLockedAfterWin) {
      notify.info('Гра закінчена');
      return;
    }
    if (!activeVoting) return;
    const activeVotingCandidates: Array<[number, number]> = activeVoting?.candidates
    // const findCandidate = Object.keys(activeVotingCandidates).find(key => Number(key) === candidate);
    if (activeVotingCandidates && activeVotingCandidates[candidateIndex][1] === votes) {
      activeVotingCandidates[candidateIndex][1] = 0;
      return;
    }
    activeVotingCandidates[candidateIndex][1] = votes;
    setVotings(() => ({...votings, [activeVoting.c]: {...activeVoting, candidates: activeVotingCandidates}}));
  }

  const win = (winner: string) => {
    if (readOnlyTournament || tournamentHidden) return;
    if (winState && !editingSaved) {
      notify.info('Гра закінчена');
      return;
    }
    if (rolesPool.length !== 4) {
      notify.error('Не всім розподілено ролі');
      return;
    }
    if (Object.values(players).filter((player: any) => player.title).length < 10) {
      notify.error('Не всім розподілено нікнейми');
      return
    }
    // Кастомний нік без id — гість, не акаунт. У фан-грі й рейтингу команди місць немає.
    setWinState(() => winner);
  }

  const resolveTeamSeats = (src: Record<number, any>): Record<number, any> => {
    if (!isTournamentGame) return src;
    let changed = false;
    const copy = { ...src };
    for (let seat = 1; seat <= 10; seat++) {
      const p = copy[seat];
      if (!p?.id && p?.pendingTeamIds?.length) {
        const firstId = String(p.pendingTeamIds[0]);
        const member = clubUsers.find((u: any) => String(u._id) === firstId) as any;
        copy[seat] = { ...p, id: firstId, title: member?.nickname || p.title, pendingTeamIds: undefined };
        changed = true;
      }
    }
    return changed ? copy : src;
  };

  const submitGame = async () => {
    if (!winState) return;
    const effective = resolveTeamSeats(players);
    if (effective !== players) setPlayers(effective);
    if (isTournamentGame) {
      const unresolvedTeam = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some(
        (seat) => effective[seat]?.pendingTeamIds?.length && !effective[seat]?.id
      );
      if (unresolvedTeam) {
        notify.error('Для кожного місця з командою оберіть гравця (конкретний акаунт)');
        return;
      }
    }
    if (!(await confirmAction(
      editingSaved
        ? (isTournamentGame ? 'Зберегти зміни в цій грі турніру?' : 'Зберегти зміни в цій грі?')
        : 'Відправити результати гри?',
      editingSaved ? 'Зберегти' : 'Відправити',
    ))) return;
    const playersPayload = Object.values(effective).map((p: any) => {
      const { rowKey, ...rest } = p;
      return {
        ...rest,
        bestTurn: Object.entries(rest.bestTurn || {}).map(([seat, color]) => ({n: Number(seat), color})),
      };
    });
    if (isTournamentGame) {
      const payload = {
        tournamentId,
        gameIndex: Number(gameIndexStr),
        players: playersPayload,
        winState,
        votings,
      };
      try {
        if (editingSaved) {
          await axios.put('/club/tournament-game', payload);
          if (tournamentStorageKey) localStorage.removeItem(tournamentStorageKey);
          notify.success('Зміни збережено');
        } else {
          await axios.post('/club/tournament-game', payload);
          if (tournamentStorageKey) localStorage.removeItem(tournamentStorageKey);
          notify.success('Гру збережено');
          try {
            const { data: tour } = await axios.get(`/tournament/${tournamentId}`);
            if (tour.nextGameIndex != null) {
              navigate(`/profile/tournament/${tournamentId}/game/${tour.nextGameIndex}`, { replace: true });
            } else {
              navigate(`/profile/tournaments/${tournamentId}`);
            }
          } catch {
            navigate(`/profile/tournaments/${tournamentId}`);
          }
        }
      } catch (e: any) {
        notify.error(e?.response?.data?.error || e?.message || 'Помилка збереження');
      }
      return;
    }
    const payload = { players: playersPayload, winState, votings };
    try {
      if (isEditingRatingGame) {
        await axios.put(`/club/rating-game/${editGameId}`, payload);
      } else {
        await axios.post('/club/rating-game', payload);
      }
    } catch (e: any) {
      notify.error(e?.response?.data?.error || e?.message || 'Помилка збереження');
      return;
    }
    invalidateClubRatingCache();
    if (isEditingRatingGame) {
      notify.success('Зміни збережено');
      navigate('/profile/hosts');
      return;
    }
    notify.success('Гру збережено');
    resetGame();
    await reloadLiveGame();
  }

  useEffect(() => {
    async function fetchData() {
      try {
        if (isTournamentGame && tournamentId && gameIndexStr) {
          setEditingSavedTournamentGame(false);
          const { data: tour } = await axios.get(`/tournament/${tournamentId}`);
          const { data: gamesData } = await axios.get(`/tournament/${tournamentId}/games`);
          setTournamentTitle(tour.name || '');
          setTournamentNumGames(tour.numGames || 0);
          const idx = Number(gameIndexStr);
          const existing = (gamesData.items || []).find((g: any) => Number(g.gameIndex) === idx);

          if (existing?.hidden) {
            setTournamentHidden(true);
            setReadOnlyTournament(true);
            setClubUsers([]);
            return;
          }
          const canHostTournament =
            Boolean(tour.canHostGames) ||
            (user?.authType === 'Клуб' && tour.clubId != null && String(user._id) === String(tour.clubId));
          const clubQuery = tour.clubId ? `?clubId=${encodeURIComponent(String(tour.clubId))}` : '';

          if (existing && !existing.hidden) {
            const canEditSaved = canHostTournament && tour.status === 'in_progress';
            if (canEditSaved) {
              setReadOnlyTournament(false);
              setEditingSavedTournamentGame(true);
              try {
                const { data: cu } = await axios.get(`/club/users${clubQuery}`);
                const members = mergeParticipantUsers<any>(cu.items || [], tour.participantUsers);
                setClubUsers(() => members.map((item: any, i: number) => ({ ...item, id: i + 1 })));
              } catch {
                setClubUsers([]);
              }
            } else {
              setReadOnlyTournament(true);
              setClubUsers([]);
            }
            setPlayers(playersFromApi(existing.players));
            setWinState(existing.winState || '');
            setVotings(existing.votings || createInitialVotings());
            return;
          }

          if (!canHostTournament) {
            notify.error('Проводити гру може лише клуб або ведучий');
            navigate(`/profile/tournaments/${tournamentId}`);
            return;
          }

          const { data: cu } = await axios.get(`/club/users${clubQuery}`);
          const members = mergeParticipantUsers<any>(cu.items || [], tour.participantUsers);
          const array = members.map((item: any, i: number) => ({ ...item, id: i + 1 }));
          setClubUsers(() => array);

          if (tour.nextGameIndex != null && idx !== tour.nextGameIndex) {
            navigate(`/profile/tournament/${tournamentId}/game/${tour.nextGameIndex}`, { replace: true });
            return;
          }
          if (tour.status !== 'in_progress') {
            notify.error('Турнір не активний');
            navigate(`/profile/tournaments/${tournamentId}`);
            return;
          }

          const adoptTournamentLive = async () => {
            try {
              const { data: live } = await axios.get('/club/active-rating-game');
              const expectedSeatingId = `tournament:${tournamentId}:${idx}`;
              if (live?.seatingId === expectedSeatingId) adoptLiveGame(expectedSeatingId);
            } catch (e) {
              console.error('Failed to load active tournament game', e);
            }
          };

          const draft = tournamentStorageKey ? loadTournamentDraft(tournamentStorageKey) : null;
          if (draft?.players) {
            setPlayers(draft.players);
            if (draft.votings) setVotings(draft.votings);
            if (draft.activeVoting !== undefined) setActiveVoting(draft.activeVoting);
            if (draft.winState) setWinState(draft.winState);
            if (draft.hideRoles !== undefined) setHideRoles(draft.hideRoles);
            await adoptTournamentLive();
            return;
          }

          setVotings(createInitialVotings());
          setActiveVoting(null);
          setWinState('');
          setHideRoles(false);
          setBonusAnchorEl(null);
          setBonusPlayerN(0);
          const seatMap = tour.seatingByGame?.[String(idx)];
          applySeatingFromTournament(seatMap, members, setPlayers);
          await adoptTournamentLive();
          return;
        }

        const urlPath = isRatingGame ? 'club/users' : 'users';
        const {data} = await axios.get(`/${urlPath}`);
        const array = (data.items || []).map((item: any, i: number) => {
          return {...item, id: i + 1};
        })
        setClubUsers(() => array || []);

        if (isRatingGame) {
          try {
            const { data: eve } = await axios.get('/club/evening-players');
            setEveningPlayers(
              (eve.players || []).map((p: any) => ({
                id: p.id != null ? String(p.id) : '',
                title: String(p.title || ''),
              })).filter((p: { title: string }) => p.title),
            );
          } catch (e) {
            console.error('Failed to load evening players', e);
            setEveningPlayers([]);
          }
        } else {
          setEveningPlayers([]);
        }

        if (isEditingRatingGame) {
          const { data: game } = await axios.get(`/club/rating-game/${editGameId}`);
          setPlayers(playersFromApi(game.players));
          setWinState(game.winState || '');
          setVotings(game.votings || createInitialVotings());
          return;
        }

        const savedHasRealPlayers = saved && Object.values(saved.players || {}).some(
          (p: any) => {
            if (!p?.title) return false;
            // Зареєстрований або гість з кастомним ніком (не дефолтний «Гість N»).
            if (p.id) return true;
            return !String(p.title).startsWith('Гість');
          }
        );
        if (isRatingGame) {
          try {
            const { data: live } = await axios.get('/club/active-rating-game');
            if (!savedHasRealPlayers && live.game != null && live.players?.length === 10) {
              setPlayers(playersFromActiveGame(live.players));
              const vote = votingFromNominated(live.nominated);
              if (vote) setActiveVoting(vote as any);
            }
            adoptLiveGame(live.seatingId ? String(live.seatingId) : null);
          } catch (e) {
            console.error('Failed to load active rating game', e);
          }
        }
      } catch (e: any) {
        console.error(e);
        if (isEditingRatingGame) {
          notify.error(e?.response?.data?.error || 'Гру не вдалося відкрити');
          navigate('/profile/hosts');
        }
      }
    }
    fetchData();
    return () => {};
  }, [isTournamentGame, tournamentId, gameIndexStr, editGameId, user?._id, user?.authType])

  // get active players nickname list
  const rolesPool = useMemo(() => {
    return Object.values(players).filter((player: any) => player.role).map((player: any) => player.role)
  }, [players]);

  /** Скидання форми є не в усіх режимах: перегляд турніру і редагування збереженої гри його не мають. */
  const showResetButton = !readOnlyTournament && !tournamentHidden && !editingSaved;

  /** Поки немає ролей, фолів і першого вбитого — останню колонку замінює обмін місцями. */
  const canReorderSeats = !readOnlyTournament && !tournamentHidden && !winState && SEATS.every((s) => {
    const p = players[s];
    return p && !p.warnings && !p.role && !p.killed;
  });

  /** Стиль клітинок рядка місця: затемнення вибулих з гри і підсвітка при перетягуванні. */
  const seatTone = (seat: number) => {
    const inactive = seat !== 0 && isSeatInactive(players[seat]?.killed);
    const dimmed = inactive ? { opacity: 0.45 } : {};
    if (!seatDrag || !seat) return dimmed;
    if (seatDrag.from === seat) return { ...dimmed, opacity: 0.4 };
    if (seatDrag.to !== seatDrag.from && seatDrag.to === seat) return { ...dimmed, backgroundColor: '#f3e4dc' };
    return dimmed;
  };

  const beginSeatDrag = (seat: number, e: React.PointerEvent<HTMLElement>) => {
    if (!canReorderSeats || !sheetRef.current) return;
    e.preventDefault();
    const anchors = Array.from(sheetRef.current.querySelectorAll<HTMLElement>('[data-seat-anchor]'));
    if (anchors.length !== 10) return;
    const tops = anchors.map((el) => el.getBoundingClientRect().top);
    e.currentTarget.setPointerCapture(e.pointerId);
    setSeatDrag({
      from: seat,
      to: seat,
      pointerId: e.pointerId,
      tops,
      height: tops.length > 1 ? tops[1] - tops[0] : anchors[0].getBoundingClientRect().height,
      title: String(players[seat]?.title || ''),
      x: e.clientX,
      y: e.clientY,
    });
  };

  const moveSeatDrag = (e: React.PointerEvent<HTMLElement>) => {
    setSeatDrag((prev) => {
      if (!prev || prev.pointerId !== e.pointerId) return prev;
      return { ...prev, to: seatForChipY(e.clientY - 1, prev), x: e.clientX, y: e.clientY };
    });
  };

  const endSeatDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!seatDrag || seatDrag.pointerId !== e.pointerId) return;
    const { from, to } = seatDrag;
    setSeatDrag(null);
    if (to === from || !sheetRef.current) return;
    const before = new Map<string, number>();
    sheetRef.current.querySelectorAll<HTMLElement>('[data-seat-body]').forEach((el) => {
      const key = el.dataset.seatKey;
      if (key && !before.has(key)) before.set(key, el.getBoundingClientRect().top);
    });
    flyFromRef.current = before;
    setPlayers(swapSeatContents(players, from, to));
  };

  const bonusWinnerOpts = isTournamentGame ? BONUS_TOURNAMENT_WIN : BONUS_RATING_WIN;
  const bonusLoserOpts = isTournamentGame ? BONUS_TOURNAMENT_LOSS : BONUS_RATING_LOSS;
  const penaltyWinnerOpts = isTournamentGame ? PENALTY_TOURNAMENT_WIN : [];
  const penaltyLoserOpts = isTournamentGame ? PENALTY_TOURNAMENT_LOSS : [];
  const soundInHeader = useMediaQuery(compactHeaderQuery, { noSsr: true });

  if (tournamentHidden) {
    return (
      <AppTheme {...props}>
        <CssBaseline enableColorScheme />
        {soundInHeader ? null : <ObsMuteButton />}
        <BrandPage documentTitle="Турнірна гра">
          <Typography sx={{ textAlign: 'center' }}>
            Результати цієї гри приховані до завершення турніру.
          </Typography>
        </BrandPage>
      </AppTheme>
    );
  }

  return (
    <AppTheme {...props}>
      <CssBaseline enableColorScheme/>
      {soundInHeader ? null : <ObsMuteButton />}
      <BrandPage
        eyebrow="Протокол гри"
        title={isTournamentGame ? 'Турнірна гра' : isEditingRatingGame ? 'Редагування гри' : isRatingGame ? 'Рейтингова гра' : 'Фан гра'}
      >
        <Stack direction="column" alignItems="center" sx={{ width: '100%' }}>
        {isTournamentGame && (
          <Box sx={{ mb: 0.5, textAlign: 'center', px: 1 }}>
            <Typography variant="body2">
              Турнір: {tournamentTitle || '…'} · Гра {gameIndexStr} / {tournamentNumGames || '…'}
              {readOnlyTournament ? ' (перегляд)' : editingSavedTournamentGame ? ' (редагування)' : ''}
            </Typography>
            {editingSavedTournamentGame && !readOnlyTournament ? (
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, maxWidth: 520, mx: 'auto' }}>
                Поки турнір не завершено, можна змінити цю гру та натиснути «Зберегти зміни» — оновиться рейтинг турніру.
              </Typography>
            ) : null}
          </Box>
        )}
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            maxWidth: 1200,
            mt: 2,
          }}
        >
          <IconButton
            aria-label="Позначення колонок"
            title="Позначення колонок"
            aria-haspopup="dialog"
            aria-expanded={Boolean(legendAnchorEl)}
            aria-controls={legendAnchorEl ? 'protocol-legend' : undefined}
            onClick={(e) => setLegendAnchorEl(e.currentTarget)}
            size="small"
            sx={{
              position: 'absolute',
              top: 0,
              // Праворуч стоїть скидання форми, якщо воно є в цьому режимі.
              right: showResetButton ? 34 : 0,
              zIndex: 1,
              border: 'none',
              bgcolor: 'transparent',
              backgroundImage: 'none',
              color: fg(0.75),
              '&:hover': { bgcolor: 'transparent', backgroundImage: 'none', color: brandColors.text },
            }}
          >
            <HelpOutlineIcon fontSize="small" />
          </IconButton>
          <Popover
            id="protocol-legend"
            open={Boolean(legendAnchorEl)}
            anchorEl={legendAnchorEl}
            onClose={() => setLegendAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            {/* Легенда на вимогу: під сіткою вона розривала протокол і голосування. */}
            <Box sx={{ py: 1.5, pr: 1.5, maxWidth: 300 }}>
              <AbbrLegend
                items={[
                  { term: <ThumbUpIcon titleAccess="Голосування" sx={{ fontSize: 16 }} />, text: 'номер гравця — виставити на голосування' },
                  { term: 'Ф', text: 'фоли' },
                  { term: 'Р', text: 'роль; заголовок ховає ролі' },
                  { term: <KillTargetIcon titleAccess="Перший вбитий" sx={{ fontSize: 16 }} />, text: 'перший вбитий, далі в цій колонці — вбитий, потім пішов зі столу' },
                ]}
              />
              {/* Підписи ролей беремо з RolesPoolMap, тож легенда не розійдеться з колонкою «Р». */}
              <AbbrLegend
                items={[
                  { term: `${RolesPoolMap[1]}, ${RolesPoolMap[2]}`, text: 'мафія' },
                  { term: RolesPoolMap[3], text: 'дон мафії' },
                  { term: RolesPoolMap[4], text: 'шериф' },
                  { term: '—', text: 'порожня клітинка: мирний' },
                ]}
              />
            </Box>
          </Popover>
          {showResetButton && (
            <IconButton
              aria-label="Скинути форму"
              title={formCanReset ? 'Скинути форму' : 'Форма вже порожня'}
              onClick={() => void resetFormWithConfirm()}
              disabled={!formCanReset}
              size="small"
              sx={{
                position: 'absolute',
                top: 0,
                right: 0,
                zIndex: 1,
                border: 'none',
                bgcolor: 'transparent',
                backgroundImage: 'none',
                color: formCanReset ? brandColors.accent : fg(0.28),
                opacity: 1,
                '&:hover': {
                  bgcolor: 'transparent',
                  backgroundImage: 'none',
                  color: formCanReset ? brandColors.accentHover : fg(0.28),
                },
                '&.Mui-disabled': {
                  border: 'none',
                  bgcolor: 'transparent',
                  color: fg(0.28),
                  opacity: 1,
                },
              }}
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          )}
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              gap: 1,
              flexWrap: 'wrap',
              // Місце під кнопки «?» і скидання праворуч від кнопок перемоги.
              pr: { xs: showResetButton ? 9 : 5, sm: 0 },
            }}
          >
            <Button
              onClick={() =>
                !readOnlyTournament &&
                (!winState || editingSaved) &&
                win('mafia')
              }
              variant="outlined"
              color={winState === 'mafia' ? 'secondary' : 'info'}
              aria-pressed={winState === 'mafia'}
              size="small"
              disabled={readOnlyTournament || gameLockedAfterWin}
            >
              Перемога мафії
            </Button>
            <Button
              onClick={() =>
                !readOnlyTournament &&
                (!winState || editingSaved) &&
                win('citizens')
              }
              variant="outlined"
              color={winState === 'citizens' ? 'secondary' : 'info'}
              aria-pressed={winState === 'citizens'}
              size="small"
              disabled={readOnlyTournament || gameLockedAfterWin}
            >
              Перемога мирних
            </Button>
            {winState && canRecordRatingGame && isRatingGame && (
              <Button onClick={submitGame} variant="contained" color="success" size="small">
                {isEditingRatingGame ? 'Зберегти зміни' : 'Зберегти гру'}
              </Button>
            )}
            {winState && isTournamentGame && !readOnlyTournament && (
              <Button onClick={submitGame} variant="contained" color="success" size="small">
                {editingSavedTournamentGame ? 'Зберегти зміни' : 'Зберегти гру'}
              </Button>
            )}
          </Box>
        <Grid ref={sheetRef} minHeight={30} container columns={12} sx={{
          p: 0,
          textAlign: 'center',
          maxWidth: '1200px',
          width: '100%',
          mt: '.5rem',
          '--Grid-borderWidth': '1px',
          borderTop: 'var(--Grid-borderWidth) solid',
          borderLeft: 'var(--Grid-borderWidth) solid',
          borderColor: 'divider',
          '& > div': {
            borderRight: 'var(--Grid-borderWidth) solid',
            borderBottom: 'var(--Grid-borderWidth) solid',
            borderColor: 'divider',
          },
          '& [data-seat-body]': {
            transition: 'transform 240ms cubic-bezier(.2, .8, .2, 1)',
          },
        }}>
          {
            [{n: 0}, ...Object.values(players)].map(({n}: any) => (
              <React.Fragment key={n}>
                <>
                        <Grid {...(n !== 0 && cellButton(`Виставити гравця ${n} на голосування`, () => promoteVote(n)))}
                              data-seat-anchor={n ? '1' : undefined}
                              sx={{cursor: n !== 0 ? 'pointer' : 'default', p: '.2rem', ...seatTone(n)}}
                              size={{xs: 1.5, sm: 1, lg: 1}}>
                          {n === 0 ? <ThumbUpIcon/> : n}
                        </Grid>
                        <Grid
                          data-seat-body={n ? '1' : undefined}
                          data-seat-key={n ? players[n]?.rowKey : undefined}
                          sx={{p: '.3rem', ...seatTone(n)}}
                          size={{xs: 5.5, sm: 7.5, lg: 7.5}}>
                          {n === 0 ? 'Нік' : (
                            <PlayerNickPicker
                              seat={n}
                              value={players[n].title}
                              disabled={readOnlyTournament}
                              freeSolo={!readOnlyTournament && !(players[n] as any)?.pendingTeamIds?.length}
                              clubUsers={clubUsers}
                              eveningPlayers={eveningPlayers}
                              pendingIds={(players[n] as any)?.pendingTeamIds}
                              onPick={(title, id) => setPlayerNickname(n, title, id)}
                            />
                          )}
                        </Grid>
                        <Grid
                          data-seat-body={n ? '1' : undefined}
                          data-seat-key={n ? players[n]?.rowKey : undefined}
                          sx={{
                          p: n === 0 ? '.5rem' : '.1rem',
                          // 3 і 4 фоли мають бути видно з першого погляду: фон ≥3:1 до тла сторінки (WCAG 1.4.11).
                          backgroundColor: players[n]?.warnings === 3 ? withAlpha(brandColors.ember, 0.75) : players[n]?.warnings === 4 ? withAlpha(brandColors.accent, 0.85) : 'transparent',
                          cursor: n !== 0 ? 'pointer' : 'default',
                          ...seatTone(n),
                        }} {...(n !== 0 && cellButton(`Фол гравцю ${n}, зараз ${players[n].warnings}`, () => addWarning(n)))}
                          size={{xs: 1.75, sm: 2, lg: 1.5}}>
                          {n === 0 ? "Ф" : new Array(players[n].warnings).fill('⚠️').join('  ')}
                        </Grid>
                        <Grid
                          data-seat-body={n ? '1' : undefined}
                          data-seat-key={n ? players[n]?.rowKey : undefined}
                          sx={{
                          p: '.5rem',
                          fontWeight: n !== 0 ? 800 : '',
                          cursor: 'pointer',
                          ...seatTone(n),
                        }} size={{xs: 2, sm: 1, lg: 1.5}}
                          {...cellButton(n === 0 ? (hideRoles ? 'Показати ролі' : 'Сховати ролі') : `Змінити роль гравця ${n}`, () => addRole(n))}>
                          {n === 0 ? 'Р' : hideRoles ? '?' : `${RolesPoolMap[Number(players[n].role)] ?? ''} `}
                        </Grid>
                </>
                {canReorderSeats ? (
                  <Grid
                    data-seat-body={n ? '1' : undefined}
                    data-seat-key={n ? players[n]?.rowKey : undefined}
                    sx={{
                      py: '.4rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: n ? 'grab' : 'default',
                      touchAction: n ? 'none' : 'auto',
                      ...seatTone(n),
                    }}
                    size={{xs: 1.25, sm: 0.5, lg: 0.5}}
                    {...(n !== 0 ? {
                      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => beginSeatDrag(n, e),
                      onPointerMove: moveSeatDrag,
                      onPointerUp: endSeatDrag,
                      onPointerCancel: endSeatDrag,
                      role: 'button' as const,
                      'aria-label': `Поміняти місцями ${players[n].title}`,
                    } : { title: 'Поміняти місцями' })}
                  >
                    {n === 0 ? <AutorenewIcon sx={{ fontSize: 18 }} /> : <DragIndicatorIcon sx={{ fontSize: 18 }} />}
                  </Grid>
                ) : (
                <Grid sx={{
                  fontWeight: n !== 0 ? 800 : '',
                  cursor: n !== 0 ? 'pointer' : 'default',
                  py: '.4rem',
                  fontSize: players[n]?.killed === 1 && !winState ? '0.7rem' : 'inherit',
                  ...seatTone(n),
                }} size={{xs: 1.25, sm: 0.5, lg: 0.5}}
                   {...(n !== 0 && cellButton(
                     winState
                       ? `Бонус гравцю ${n}`
                       : seatMarkAction(players[n]?.killed, Object.values(players).some((p: any) => p.killed === 1), n),
                     (el) => (winState ? openBonusPopover(el, n) : killPlayer(n)),
                   ))}>
                  {winState && n !== 0
                    ? (players[n].bonusPoints
                      ? <span style={{fontSize: '0.7rem', color: players[n].bonusPoints > 0 ? brandColors.positive : brandColors.negative}}>{players[n].bonusPoints > 0 ? '+' : ''}{players[n].bonusPoints}</span>
                      : <ThumbUpIcon sx={{fontSize: '0.9rem', opacity: 0.5}}/>)
                    : n === 0
                      ? <KillTargetIcon/>
                      : players[n]?.killed === 1
                        ? `${Object.keys(players[n].bestTurn || {}).length}/5`
                        : players[n]?.killed === 2
                          ? <KillTargetIcon sx={{ fontSize: '0.9rem' }} />
                          : players[n]?.killed === 3
                            ? <LogoutIcon sx={{ fontSize: '0.9rem' }} />
                            : ''
                  }
                </Grid>
                )}
                {
                  n !== 0 && players[n]?.killed === 1 &&
                    <Grid container columns={12} sx={{p: '.3rem', backgroundColor: fg(0.12), ...seatTone(n)}} size={12}>
                      {
                        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => {
                          const color = players[n].bestTurn?.[i];
                          return <Grid key={i} sx={{
                            // Чорна й червона — кольори карт гри, а не теми. Червона — акцент бренду.
                            backgroundColor: color === 'black' ? '#000'
                              : color === 'red' ? brandColors.accent
                              : 'transparent',
                            color: color ? '#fff' : 'inherit',
                            ...touchTargetSx,
                            borderColor: `${fg(0.3)} !important`,
                            borderRight: 'var(--Grid-borderWidth) solid',
                            cursor: 'pointer',
                            fontWeight: color ? 700 : 400,
                          }} size={{xs: 12 / 10}} {...cellButton(`Кращий хід гравця ${n}: місце ${i}`, () => supportFive(n, i))}>
                            {i}
                          </Grid>
                        })
                      }
                    </Grid>
                }
              </React.Fragment>
            ))
          }
        </Grid>
        {seatDrag && (
          <Box sx={{
            position: 'fixed',
            zIndex: 20,
            left: seatDrag.x - 24,
            top: seatDrag.y - 18,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            width: 220,
            height: 34,
            px: 1.5,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            boxShadow: 3,
            fontSize: 15,
          }}>
            {seatDrag.title}
          </Box>
        )}
        </Box>

        <Popover
          open={Boolean(bonusAnchorEl)}
          anchorEl={bonusAnchorEl}
          onClose={() => setBonusAnchorEl(null)}
          anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
          transformOrigin={{vertical: 'top', horizontal: 'center'}}
        >
          <Stack spacing={1} sx={{p: 1.5}}>
            <Stack direction="row" spacing={1}>
              {(isPlayerWinner(bonusPlayerN) ? bonusWinnerOpts : bonusLoserOpts).map(p => (
                <Button
                  key={p}
                  variant={players[bonusPlayerN]?.bonusPoints === p ? 'contained' : 'outlined'}
                  size="small"
                  color="success"
                  onClick={() => selectBonus(p)}
                >
                  +{p}
                </Button>
              ))}
            </Stack>
            {(isPlayerWinner(bonusPlayerN) ? penaltyWinnerOpts : penaltyLoserOpts).length > 0 && (
              <Stack direction="row" spacing={1}>
                {(isPlayerWinner(bonusPlayerN) ? penaltyWinnerOpts : penaltyLoserOpts).map(p => (
                  <Button
                    key={p}
                    variant={players[bonusPlayerN]?.bonusPoints === p ? 'contained' : 'outlined'}
                    size="small"
                    color="error"
                    onClick={() => selectBonus(p)}
                  >
                    {p}
                  </Button>
                ))}
              </Stack>
            )}
          </Stack>
        </Popover>

        {
          activeVoting && Boolean(activeVoting.candidates?.length) && <>
                <Grid minHeight={30} container columns={12} sx={{
                  p: 0,
                  // justifyContent: 'center',
                  textAlign: 'center',
                  maxWidth: '1200px',
                  width: '100%',
                  mt: '.5rem',
                  '--Grid-borderWidth': '1px',
                  borderTop: 'var(--Grid-borderWidth) solid',
                  borderLeft: 'var(--Grid-borderWidth) solid',
                  borderColor: 'divider',
                  '& > div': {
                    borderRight: 'var(--Grid-borderWidth) solid',
                    borderBottom: 'var(--Grid-borderWidth) solid',
                    borderColor: 'divider',
                  },
                }}>
                  {
                    activeVoting?.candidates.map(([candidate]: [number, number], i: number) => {
                      return <React.Fragment key={candidate}>
                        <Grid sx={{cursor: 'pointer', p: '.3rem'}} size={{xs: 1}}> <strong>{candidate}</strong> </Grid>
                        {
                          [1, 2, 3, 4, 5, 6].map((j) => {
                            return <Grid key={j} sx={{
                              p: '.3rem',
                              fontStyle: 'italic',
                              // Обрана кількість голосів — інверсія теми: контрастна і в темній, і в світлій схемі.
                              backgroundColor: activeVoting?.candidates?.[i]?.[1] === j ? brandColors.text : 'transparent',
                              color: activeVoting?.candidates?.[i]?.[1] === j ? brandColors.bg : 'inherit',
                              // borderColor: 'gray !important',
                              // borderRight: 'var(--Grid-borderWidth) solid',
                              cursor: 'pointer',
                              ...touchTargetSx,
                            }} size={{xs: 11 / 6}} {...cellButton(`${j === 6 ? '6 і більше' : j} голосів за гравця ${candidate}`, () => voteForPlayer(i, j))}>
                              {j === 6 ? '6+' : j }
                            </Grid>
                          })
                        }
                      </React.Fragment>
                    })
                  }
                </Grid>
                <Button onClick={() => setActiveVoting(votings[activeVoting.c ? activeVoting.c + 1 : 1])} sx={{mt: '1rem'}} variant="outlined"
                        color={winState === 'mafia' ? 'secondary' : 'info'} size="small">
                    Зберегти голосування
                </Button>
            </>
        }
        </Stack>
      </BrandPage>
    </AppTheme>
  );
}