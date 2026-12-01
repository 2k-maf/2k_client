export type TournamentTabKey = 'participants' | 'seating' | 'results' | 'cheer' | 'apply';

export const DEFAULT_TOURNAMENT_TAB: TournamentTabKey = 'participants';

const BASE_TABS: TournamentTabKey[] = ['participants', 'seating', 'results', 'cheer'];

/**
 * Вкладки сторінки турніру в порядку показу. Вкладка «Заявка» є лише поки триває набір
 * (чернетка): після старту подати чи відкликати заявку вже не можна.
 */
export function availableTournamentTabs(status: string): TournamentTabKey[] {
  return status === 'draft' ? [...BASE_TABS, 'apply'] : BASE_TABS;
}

/** Вкладка з параметра `?tab=`. Невідома або недоступна відкриває типову. */
export function resolveTournamentTab(param: string | null, available: TournamentTabKey[]): TournamentTabKey {
  return available.find((key) => key === param) ?? DEFAULT_TOURNAMENT_TAB;
}

/**
 * Посилання на подачу заявки відкрили, коли набір уже закрито. Сторінка не перемикає
 * вкладку мовчки, а пояснює, чому заявки більше немає.
 */
export function isClosedApplyRequest(param: string | null, available: TournamentTabKey[]): boolean {
  return param === 'apply' && !available.includes('apply');
}

/** Рядок запиту для вкладки; типова вкладка живе на чистому посиланні. */
export function tournamentTabSearch(key: TournamentTabKey): string {
  return key === DEFAULT_TOURNAMENT_TAB ? '' : `?tab=${key}`;
}
