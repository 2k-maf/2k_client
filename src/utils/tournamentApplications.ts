export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

export type ApplicationRow = {
  kind: 'user' | 'guest';
  userId: string | null;
  applicationId?: string;
  isGuest?: boolean;
  contact?: string;
  nickname: string;
  avatarUrl: string | null;
  status: ApplicationStatus;
  rating: number | null;
  rank: number | null;
  totalGames: number;
  /** ISO-рядок із JSON. */
  createdAt: string;
};

export const APPLICATION_STATUS_UA: Record<ApplicationStatus, string> = {
  pending: 'На розгляді',
  approved: 'Схвалено',
  rejected: 'Відхилено',
};

/** Колір бейджа статусу заявки: схвалено — зелений, відхилено — червоний, решта — нейтральний. */
export function applicationStatusChipColor(status: ApplicationStatus): 'success' | 'error' | 'default' {
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'error';
  return 'default';
}

export const APPLICATION_ACTION_UA: Record<ApplicationStatus, string> = {
  approved: 'Схвалити',
  rejected: 'Відхилити',
  pending: 'Повернути в очікування',
};

const APPLICATION_ACTION_ORDER: ApplicationStatus[] = ['approved', 'rejected', 'pending'];

/** Статуси, на які клуб може перевести заявку (усі, крім поточного). */
export function applicationActions(status: ApplicationStatus): ApplicationStatus[] {
  return APPLICATION_ACTION_ORDER.filter((s) => s !== status);
}

/** Ключ рядка заявки: гість має `applicationId`, гравець — `userId`. */
export function applicationRowKey(row: ApplicationRow): string {
  return row.applicationId ?? row.userId ?? '';
}

/** URL рішення клубу щодо заявки (гостьова або гравця). */
export function applicationDecisionUrl(tournamentId: string, row: ApplicationRow): string {
  return row.kind === 'guest'
    ? `/club/tournament/${tournamentId}/guest-applications/${row.applicationId}`
    : `/club/tournament/${tournamentId}/applications/${row.userId}`;
}

export type ApplyView = 'guest' | 'guestSubmitted' | 'club' | 'closed' | 'paused' | 'avatar' | 'form' | 'submitted';

export function resolveApplyView(input: {
  authType: 'Клуб' | 'Учасник' | undefined;
  hasAvatar: boolean;
  tournamentStatus: string;
  myStatus: ApplicationStatus | null;
  guestStatus?: ApplicationStatus | null;
  /** Клуб призупинив прийом нових заявок. Типово відкритий. */
  applicationsOpen?: boolean;
}): ApplyView {
  const paused = input.applicationsOpen === false;
  if (!input.authType) {
    if (input.guestStatus) return 'guestSubmitted';
    if (input.tournamentStatus !== 'draft') return 'closed';
    return paused ? 'paused' : 'guest';
  }
  if (input.authType === 'Клуб') return 'club';
  if (input.myStatus) return 'submitted';
  if (input.tournamentStatus !== 'draft') return 'closed';
  if (paused) return 'paused';
  if (!input.hasAvatar) return 'avatar';
  return 'form';
}

/** Рейтинг з одним знаком після коми; порожній — тире. */
export function formatRating(rating: number | null): string {
  return rating == null ? '—' : rating.toFixed(1);
}

/** Текст помилки зміни статусу заявки для notify.error (код сервера -> українське повідомлення). */
export function applicationErrorMessage(serverError: unknown): string {
  if (serverError === 'TOURNAMENT_NOT_OPEN') return 'Набір закрито: турнір вже почався';
  if (typeof serverError === 'string' && serverError.trim()) return serverError;
  return 'Не вдалося оновити заявку';
}

/**
 * AuthProvider виставляє `user` в useEffect, тож на першому рендері `user` порожній
 * навіть за наявного токена. Auth «усталений», коли користувач є або токена в сховищі немає.
 */
export function isAuthSettled(hasUser: boolean, storedToken: string | null): boolean {
  return hasUser || !storedToken;
}

/** Публічні дані турніру для сторінок подачі й заявок (без чернеток поза вікном видимості). */
export function applyInfoUrl(id: string): string {
  return `/public/tournament/${id}/apply-info`;
}

/**
 * URL заголовка турніру. Публічний ендпоінт віддає 404 для чернеток поза вікном видимості,
 * тож клуб читає турнір авторизованим запитом (власник бачить його завжди).
 */
export function tournamentHeaderUrl(id: string, isClubUser: boolean): string {
  return isClubUser ? `/tournament/${id}` : applyInfoUrl(id);
}

/** Id турніру з адреси `/tournaments/:id…` або `null` на будь-якій іншій сторінці. */
export function tournamentIdFromPath(pathname: string): string | null {
  const match = /^\/tournaments\/([^/?#]+)/.exec(pathname);
  return match ? match[1] : null;
}

/**
 * Публічна адреса турніру. Одна на все: складу, розсадки, ігор і подачі заявки.
 * Хто може податись, бачить вкладку «Заявка» першою, і вона відкривається сама.
 */
export function tournamentPagePath(id: string): string {
  return `/tournaments/${id}`;
}

/**
 * Куди веде плашка анонсу. Хто вже подав заявку (або клуб, що заявок не подає),
 * йде на сторінку турніру; решта — на афішу з подачею.
 */
export function announcementTarget(input: {
  tournamentId: string;
  applied: boolean;
  isClub: boolean;
  /** Клуб призупинив прийом нових заявок. Типово відкритий. */
  applicationsOpen?: boolean;
}): {
  to: string;
  linkLabel: string;
  text: string;
} {
  const to = tournamentPagePath(input.tournamentId);
  if (input.applied) return { to, linkLabel: 'Перейти', text: '— ви подали заявку' };
  if (input.isClub) return { to, linkLabel: 'Перейти', text: '— відкрито реєстрацію' };
  if (input.applicationsOpen === false) return { to, linkLabel: 'Перейти', text: '— прийом заявок призупинено' };
  return { to, linkLabel: 'Податись', text: '— відкрито реєстрацію' };
}

/** Лічильник запитів: лише останній запуск має право записувати стан. */
export function createLatestGuard() {
  let current = 0;
  return {
    next: () => ++current,
    isLatest: (requestId: number) => requestId === current,
    invalidate: () => {
      current += 1;
    },
  };
}
