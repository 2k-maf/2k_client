/**
 * Намір подати заявку, запам'ятований перед входом.
 *
 * Гравець натискає «Увійти і прийняти участь», входить (або реєструється) і повертається
 * на сторінку турніру. Намір каже сторінці подати заявку самій. Сховище вкладки
 * (`sessionStorage`) не передається в інші вкладки, а термін дії не дає заявці
 * податися «через день» після давно забутого кліку.
 */

const STORAGE_PREFIX = 'applyIntent:';

/** Скільки намір лишається чинним. Вистачає на вхід або реєстрацію. */
export const APPLY_INTENT_TTL_MS = 30 * 60 * 1000;

type IntentStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const keyFor = (tournamentId: string) => STORAGE_PREFIX + tournamentId;

/** Запам'ятовує намір подати заявку на турнір. Без сховища намір просто не діє. */
export function rememberApplyIntent(
  tournamentId: string,
  now: number = Date.now(),
  storage: IntentStorage = sessionStorage,
): void {
  try {
    storage.setItem(keyFor(tournamentId), String(now));
  } catch {
    /* storage is unavailable: після входу гравець натисне «Податись» сам */
  }
}

/** Прибирає намір, не використовуючи його. */
export function clearApplyIntent(tournamentId: string, storage: IntentStorage = sessionStorage): void {
  try {
    storage.removeItem(keyFor(tournamentId));
  } catch {
    /* storage is unavailable */
  }
}

/** Чи є чинний намір. Намір одноразовий: перевірка його прибирає. */
export function consumeApplyIntent(
  tournamentId: string,
  now: number = Date.now(),
  storage: IntentStorage = sessionStorage,
): boolean {
  try {
    const savedAt = Number(storage.getItem(keyFor(tournamentId)));
    clearApplyIntent(tournamentId, storage);
    return Number.isFinite(savedAt) && savedAt > 0 && now - savedAt <= APPLY_INTENT_TTL_MS;
  } catch {
    return false;
  }
}
