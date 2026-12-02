/**
 * Закриті плашки під шапкою: окремо для кожного користувача і кожної плашки.
 *
 * Ключ сховища — `_id` користувача з JWT, гість має свій ключ. Ідентифікатор плашки
 * містить тип і id турніру, тож закриття однієї плашки не ховає іншу, а закриття
 * одним користувачем не впливає на інших у тому самому браузері.
 */

const STORAGE_PREFIX = 'dismissedBanners:';
const GUEST_KEY = 'guest';

export const upcomingBannerId = (tournamentId: string) => `upcoming:${tournamentId}`;
export const completedBannerId = (tournamentId: string) => `completed:${tournamentId}`;

export function dismissalsKeyFor(userId: string | null | undefined): string {
  return STORAGE_PREFIX + (userId || GUEST_KEY);
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Закриті id плашок. Приватний режим браузера або зіпсований запис дають порожній список. */
export function readDismissed(key: string, storage: KeyValueStorage = localStorage): string[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Додає id до закритих і повертає оновлений список. Без сховища плашка повернеться після перезавантаження. */
export function addDismissed(key: string, bannerId: string, storage: KeyValueStorage = localStorage): string[] {
  const previous = readDismissed(key, storage);
  const ids = previous.includes(bannerId) ? previous : [...previous, bannerId];
  try {
    storage.setItem(key, JSON.stringify(ids));
  } catch {
    /* storage is unavailable: the banner comes back on the next load */
  }
  return ids;
}
