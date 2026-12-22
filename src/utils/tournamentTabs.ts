export type TournamentTabKey = 'participants' | 'seating' | 'results' | 'cheer' | 'apply' | 'applications';

/** Чому вкладки «Заявка» немає для цього відвідувача. */
export type ApplyTabHiddenReason = 'closed' | 'club';

export const APPLY_TAB_HIDDEN_MESSAGE: Record<ApplyTabHiddenReason, string> = {
  closed: 'Набір на турнір закрито.',
  club: 'Заявки подають гравці. Керуйте ними на вкладці «Заявки».',
};

const BASE_TABS: TournamentTabKey[] = ['participants', 'seating', 'results', 'cheer'];
const FULL_ROSTER_COUNT = 10;

/**
 * Вкладка «Заявка» потрібна, поки триває набір: там можна подати, відкликати заявку й бачити список заявок.
 * Схвалений гравець її теж бачить: статус і список лишаються доступними. Її немає після старту турніру
 * і в клубу (клуб заявок не подає, а керує ними на вкладці «Заявки»).
 */
export function applyTabHiddenReason(input: {
  tournamentStatus: string;
  applicationStatus: string | null;
  isClub: boolean;
}): ApplyTabHiddenReason | null {
  if (input.tournamentStatus !== 'draft') return 'closed';
  if (input.isClub) return 'club';
  return null;
}

/**
 * Вкладки в порядку показу. «Заявка» (або «Заявки» для власника) перша, поки
 * йде набір і ще не зібрано 10 учасників; коли 10 учасників уже є — в кінці.
 */
export function availableTournamentTabs(
  input: Parameters<typeof applyTabHiddenReason>[0] & { isOwner: boolean; participantCount?: number },
): TournamentTabKey[] {
  const rosterFull = (input.participantCount ?? 0) >= FULL_ROSTER_COUNT;
  const applicationTab: TournamentTabKey | null = input.isOwner
    ? 'applications'
    : applyTabHiddenReason(input)
      ? null
      : 'apply';
  if (!applicationTab) return [...BASE_TABS];
  return rosterFull ? [...BASE_TABS, applicationTab] : [applicationTab, ...BASE_TABS];
}

/** Вкладка з параметра `?tab=`. Невідома або недоступна відкриває першу доступну. */
export function resolveTournamentTab(param: string | null, available: TournamentTabKey[]): TournamentTabKey {
  return available.find((key) => key === param) ?? available[0];
}

/** Рядок запиту, що відкриває вкладку. */
export function tournamentTabSearch(key: TournamentTabKey): string {
  return `?tab=${key}`;
}
