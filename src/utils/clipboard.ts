/** Копіює текст у буфер обміну. Повертає `false`, якщо браузер не дозволив. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
