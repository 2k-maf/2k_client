import { describe, expect, it } from 'vitest';
import {
  APPLY_INTENT_TTL_MS,
  clearApplyIntent,
  consumeApplyIntent,
  rememberApplyIntent,
} from './applyIntent';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

function brokenStorage() {
  const fail = () => {
    throw new Error('storage disabled');
  };
  return { getItem: fail, setItem: fail, removeItem: fail };
}

describe('намір подати заявку', () => {
  it('є чинним один раз: перевірка його прибирає', () => {
    const storage = memoryStorage();
    rememberApplyIntent('t1', 1_000, storage);

    expect(consumeApplyIntent('t1', 2_000, storage)).toBe(true);
    expect(consumeApplyIntent('t1', 2_000, storage)).toBe(false);
  });

  it('діє лише для того турніру, на якому його запам\'ятали', () => {
    const storage = memoryStorage();
    rememberApplyIntent('t1', 1_000, storage);

    expect(consumeApplyIntent('t2', 2_000, storage)).toBe(false);
    expect(consumeApplyIntent('t1', 2_000, storage)).toBe(true);
  });

  it('без наміру нічого не подається', () => {
    expect(consumeApplyIntent('t1', 1_000, memoryStorage())).toBe(false);
  });

  it('застарілий намір не спрацьовує і теж прибирається', () => {
    const storage = memoryStorage();
    rememberApplyIntent('t1', 1_000, storage);

    expect(consumeApplyIntent('t1', 1_000 + APPLY_INTENT_TTL_MS + 1, storage)).toBe(false);
    expect(consumeApplyIntent('t1', 1_001, storage)).toBe(false);
  });

  it('намір на межі терміну ще чинний', () => {
    const storage = memoryStorage();
    rememberApplyIntent('t1', 1_000, storage);

    expect(consumeApplyIntent('t1', 1_000 + APPLY_INTENT_TTL_MS, storage)).toBe(true);
  });

  it('clearApplyIntent скидає намір без використання', () => {
    const storage = memoryStorage();
    rememberApplyIntent('t1', 1_000, storage);
    clearApplyIntent('t1', storage);

    expect(consumeApplyIntent('t1', 1_001, storage)).toBe(false);
  });

  it('зіпсований запис не вважається наміром', () => {
    const storage = memoryStorage();
    storage.setItem('applyIntent:t1', 'не число');

    expect(consumeApplyIntent('t1', 1_000, storage)).toBe(false);
  });

  it('недоступне сховище не кидає помилку', () => {
    expect(() => rememberApplyIntent('t1', 1_000, brokenStorage())).not.toThrow();
    expect(() => clearApplyIntent('t1', brokenStorage())).not.toThrow();
    expect(consumeApplyIntent('t1', 1_000, brokenStorage())).toBe(false);
  });
});
