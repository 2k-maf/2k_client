import * as React from 'react';

export type AutosaveState = 'idle' | 'saving' | 'error';

type UseAutosaveOptions<T> = {
  /** Автозбереження вимкнене, поки false: дані ще не завантажено або редагувати не можна. */
  enabled: boolean;
  /** Поточне значення форми. Має бути стабільним між рендерами, поки поля не змінились (useMemo). */
  value: T;
  /** Збереження на сервері; кидає помилку, якщо не вдалося. */
  save: (value: T) => Promise<void>;
  onError?: (error: unknown) => void;
  /** Пауза після останньої правки перед збереженням. */
  delayMs?: number;
};

/**
 * Автозбереження форми, стійке до повільного сервера.
 *
 * - Запит завжди один: правки під час запиту не запускають паралельний, а чекають.
 * - Виграє останнє значення: щойно запит завершився, а форма вже інша, зберігається актуальна.
 *   Проміжні значення можуть пропускатися, нові правки не губляться.
 * - Хук не пише у форму: відповідь сервера не перезаписує те, що користувач набирає далі.
 * - `markSaved` задає «збережений» стан після завантаження з сервера (з нього рахується «є зміни»).
 * - `flush` зберігає негайно і повертає `true`, лише якщо все збережено: викликайте перед діями,
 *   що перезавантажують форму з сервера.
 * - При виході зі сторінки незбережена правка відправляється.
 */
export function useAutosave<T>({ enabled, value, save, onError, delayMs = 750 }: UseAutosaveOptions<T>) {
  const [state, setState] = React.useState<AutosaveState>('idle');
  const json = React.useMemo(() => JSON.stringify(value), [value]);

  // Колбеки читають найсвіжіші значення з ref, щоб запит, що вже йде, бачив правки, зроблені під час очікування.
  const latest = React.useRef({ enabled, value, json, save, onError });
  latest.current = { enabled, value, json, save, onError };
  const savedJsonRef = React.useRef<string | null>(null);
  const runningRef = React.useRef<Promise<void> | null>(null);

  /** Є що зберігати: форма вже має збережений еталон і відрізняється від нього. */
  const isDirty = () =>
    latest.current.enabled && savedJsonRef.current !== null && latest.current.json !== savedJsonRef.current;

  const run = React.useCallback((): Promise<void> => {
    if (runningRef.current) return runningRef.current;
    const loop = async () => {
      try {
        while (isDirty()) {
          const { value: current, json: currentJson } = latest.current;
          setState('saving');
          await latest.current.save(current);
          savedJsonRef.current = currentJson;
        }
        setState('idle');
      } catch (error) {
        setState('error');
        latest.current.onError?.(error);
      }
    };
    const promise = loop().finally(() => {
      runningRef.current = null;
    });
    runningRef.current = promise;
    return promise;
  }, []);

  const markSaved = React.useCallback((savedJson: string) => {
    savedJsonRef.current = savedJson;
    if (!runningRef.current) setState('idle');
  }, []);

  const flush = React.useCallback(async (): Promise<boolean> => {
    await run();
    return !isDirty();
  }, [run]);

  React.useEffect(() => {
    if (!enabled || savedJsonRef.current === null) return;
    if (json === savedJsonRef.current) {
      if (!runningRef.current) setState('idle');
      return;
    }
    const timer = window.setTimeout(() => {
      void run();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [enabled, json, delayMs, run]);

  React.useEffect(
    () => () => {
      void run();
    },
    [run],
  );

  return { state, flush, markSaved };
}
