export type TournamentTabKey = 'participants' | 'seating' | 'results' | 'cheer' | 'apply' | 'applications';

/** Чому вкладки «Заявка» немає для цього відвідувача. */
export type ApplyTabHiddenReason = 'closed' | 'club';

export const APPLY_TAB_HIDDEN_MESSAGE: Record<ApplyTabHiddenReason, string> = {
  closed: 'Набір на турнір закрито.',
  club: 'Заявки подають гравці. Керуйте ними на вкладці «Заявки».',
};

const BASE_TABS: TournamentTabKey[] = ['participants', 'seating', 'results', 'cheer'];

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

/** Вкладки в порядку показу: «Заявка» першою, коли доступна, і тоді вона відкривається за замовчуванням. */
/**
 * Вкладки в порядку показу. «Заявка» перша, поки відвідувач може податись.
 * Клуб-власник замість неї бачить «Заявки»: той самий список, що був окремою сторінкою, і вона перша.
 */
export function availableTournamentTabs(
  input: Parameters<typeof applyTabHiddenReason>[0] & { isOwner: boolean },
): TournamentTabKey[] {
  const tabs: TournamentTabKey[] = applyTabHiddenReason(input) ? [...BASE_TABS] : ['apply', ...BASE_TABS];
  return input.isOwner ? ['applications', ...tabs] : tabs;
}

/** Вкладка з параметра `?tab=`. Невідома або недоступна відкриває першу доступну. */
export function resolveTournamentTab(param: string | null, available: TournamentTabKey[]): TournamentTabKey {
  return available.find((key) => key === param) ?? available[0];
}

/** Рядок запиту, що відкриває вкладку. */
export function tournamentTabSearch(key: TournamentTabKey): string {
  return `?tab=${key}`;
}
