import { describe, expect, it } from 'vitest';
import {
  addDismissed,
  completedBannerId,
  dismissalsKeyFor,
  readDismissed,
  upcomingBannerId,
} from './bannerDismissals';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

function brokenStorage() {
  const fail = () => {
    throw new Error('storage disabled');
  };
  return { getItem: fail, setItem: fail };
}

describe('dismissalsKeyFor', () => {
  it('розводить користувачів і гостя', () => {
    expect(dismissalsKeyFor('u1')).not.toBe(dismissalsKeyFor('u2'));
    expect(dismissalsKeyFor(undefined)).toBe(dismissalsKeyFor(''));
    expect(dismissalsKeyFor(null)).not.toBe(dismissalsKeyFor('u1'));
  });
});

describe('закриття плашок', () => {
  it('зберігає кілька закритих плашок одного користувача', () => {
    const storage = memoryStorage();
    const key = dismissalsKeyFor('u1');

    addDismissed(key, upcomingBannerId('t1'), storage);
    const ids = addDismissed(key, completedBannerId('t2'), storage);

    expect(ids).toEqual([upcomingBannerId('t1'), completedBannerId('t2')]);
    expect(readDismissed(key, storage)).toEqual(ids);
  });

  it('не дублює id, закритий двічі', () => {
    const storage = memoryStorage();
    const key = dismissalsKeyFor('u1');

    addDismissed(key, upcomingBannerId('t1'), storage);
    expect(addDismissed(key, upcomingBannerId('t1'), storage)).toEqual([upcomingBannerId('t1')]);
  });

  it('закриття одного користувача не ховає плашку для іншого в тому самому браузері', () => {
    const storage = memoryStorage();

    addDismissed(dismissalsKeyFor('u1'), upcomingBannerId('t1'), storage);

    expect(readDismissed(dismissalsKeyFor('u2'), storage)).toEqual([]);
    expect(readDismissed(dismissalsKeyFor(undefined), storage)).toEqual([]);
  });

  it('читає вже збережений список', () => {
    const key = dismissalsKeyFor('u1');
    const storage = memoryStorage({ [key]: JSON.stringify([completedBannerId('t9')]) });

    expect(readDismissed(key, storage)).toEqual([completedBannerId('t9')]);
  });

  it('зіпсований запис у сховищі дає порожній список', () => {
    const key = dismissalsKeyFor('u1');

    expect(readDismissed(key, memoryStorage({ [key]: '{не json' }))).toEqual([]);
    expect(readDismissed(key, memoryStorage({ [key]: '{"a":1}' }))).toEqual([]);
    expect(readDismissed(key, memoryStorage({ [key]: '[1,"ok",null]' }))).toEqual(['ok']);
  });

  it('недоступне сховище не кидає помилку і не ламає список', () => {
    const key = dismissalsKeyFor('u1');

    expect(readDismissed(key, brokenStorage())).toEqual([]);
    expect(addDismissed(key, upcomingBannerId('t1'), brokenStorage())).toEqual([upcomingBannerId('t1')]);
  });
});
