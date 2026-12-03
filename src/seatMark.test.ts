import { isSeatInactive, nextSeatMark, seatMark } from './seatMark';

test('перше порожнє місце стає першим вбитим', () => {
  expect(nextSeatMark(0, false)).toBe(1);
  expect(nextSeatMark(1, false)).toBe(0);
});

test('після першого вбитого колонка лишається відкритою: вбитий, потім пішов, потім чисто', () => {
  expect(nextSeatMark(0, true)).toBe(2);
  expect(nextSeatMark(2, true)).toBe(3);
  expect(nextSeatMark(3, true)).toBe(0);
});

test('у форму повертаються лише відомі позначки', () => {
  expect(seatMark(2)).toBe(2);
  expect(seatMark(3)).toBe(3);
  expect(seatMark(1)).toBe(1);
  expect(seatMark(4)).toBe(0);
  expect(seatMark(undefined)).toBe(0);
});

test('isSeatInactive: вибули з гри — будь-яка позначка, чисте місце — ні', () => {
  expect(isSeatInactive(0)).toBe(false);
  expect(isSeatInactive(undefined)).toBe(false);
  expect(isSeatInactive(1)).toBe(true);
  expect(isSeatInactive(2)).toBe(true);
  expect(isSeatInactive(3)).toBe(true);
});
