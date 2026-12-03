import * as React from 'react';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import TournamentApplicationsTable from './TournamentApplicationsTable';
import type { ApplicationRow } from '../utils/tournamentApplications';

const row = (nickname: string, rank: number | null): ApplicationRow => ({
  kind: 'user',
  userId: nickname,
  nickname,
  avatarUrl: null,
  status: 'pending',
  rating: rank == null ? null : 70,
  rank,
  totalGames: 5,
  createdAt: '2026-12-01T00:00:00.000Z',
});

let root: Root;
let host: HTMLDivElement;

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const cellText = (rowIndex: number) =>
  Array.from(host.querySelectorAll('tbody tr')[rowIndex].querySelectorAll('td')).map((cell) => cell.textContent);

describe('TournamentApplicationsTable', () => {
  it('№ — порядковий номер заявки, місце в рейтингу окремою колонкою', () => {
    act(() => {
      root.render(<TournamentApplicationsTable rows={[row('Tony', 1), row('Кіт', 8), row('Гість', null)]} />);
    });
    const tony = cellText(0);
    const kit = cellText(1);
    const guest = cellText(2);
    expect([tony[0], kit[0], guest[0]]).toEqual(['1', '2', '3']);
    expect([tony[3], kit[3], guest[3]]).toEqual(['1', '8', '—']);
    expect(tony[1]).toContain('Tony');
    expect(guest[2]).toBe('—');
  });
});
