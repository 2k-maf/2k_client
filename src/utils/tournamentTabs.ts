export type TournamentTabKey = 'participants' | 'seating' | 'results' | 'cheer' | 'apply' | 'applications';

/** Чому вкладки «Заявка» немає для цього відвідувача. */
export type ApplyTabHiddenReason = 'closed' | 'approved' | 'club';

export const APPLY_TAB_HIDDEN_MESSAGE: Record<ApplyTabHiddenReason, string> = {
  closed: 'Набір на турнір закрито.',
  approved: 'Вашу заявку схвалено: ви серед учасників.',
  club: 'Заявки подають гравці. Керуйте ними на вкладці «Заявки».',
};

const BASE_TABS: TournamentTabKey[] = ['participants', 'seating', 'results', 'cheer'];

/**
 * Вкладка «Заявка» потрібна, лише поки триває набір і відвідувач може подати чи відкликати заявку.
 * Її немає: після старту турніру, у схваленого гравця (він уже серед учасників) і в клубу (клуб заявок не подає).
 */
export function applyTabHiddenReason(input: {
  tournamentStatus: string;
  applicationStatus: string | null;
  isClub: boolean;
}): ApplyTabHiddenReason | null {
  if (input.tournamentStatus !== 'draft') return 'closed';
  if (input.isClub) return 'club';
  if (input.applicationStatus === 'approved') return 'approved';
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
