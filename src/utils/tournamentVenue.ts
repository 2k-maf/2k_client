/** Вхід з відповіді API (число або null) для текстового поля форми. */
export function entryFeeFromApi(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

/** Вхід із поля форми для API: порожнє чи некоректне — `null` («не вказано»), `0` — безкоштовно. */
export function entryFeeToPayload(value: string): number | null {
  const text = value.trim().replace(',', '.');
  if (!text) return null;
  const fee = Number(text);
  return Number.isFinite(fee) && fee >= 0 ? fee : null;
}

/** Вхід для людей: «$20», «$7.50», «безкоштовно»; порожній рядок, якщо не вказано. */
export function formatEntryFee(fee: number | null | undefined): string {
  if (typeof fee !== 'number' || !Number.isFinite(fee)) return '';
  if (fee === 0) return 'безкоштовно';
  return `$${Number.isInteger(fee) ? fee : fee.toFixed(2)}`;
}
