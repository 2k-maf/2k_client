import * as React from 'react';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import TournamentApplicationsSummary from './TournamentApplicationsSummary';
import type { ApplicationRow } from '../utils/tournamentApplications';

const state = vi.hoisted(() => ({ compact: false }));

vi.mock('@mui/material/useMediaQuery', () => ({
  default: () => state.compact,
}));

vi.mock('../axios', () => ({
  __esModule: true,
  default: {
    get: vi.fn(async () => ({
      data: {
        capacity: 10,
        approvedCount: 1,
        items: [
          row('approved', 'Tony'),
          row('pending', 'Smile'),
          row('rejected', 'Max'),
        ],
      },
    })),
  },
}));

const row = (status: ApplicationRow['status'], nickname: string): ApplicationRow => ({
  kind: 'user',
  userId: nickname,
  nickname,
  avatarUrl: null,
  status,
  rating: 10,
  rank: 1,
  totalGames: 5,
  createdAt: '2026-12-01T00:00:00.000Z',
});

let root: Root;
let host: HTMLDivElement;

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

beforeEach(() => {
  state.compact = false;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = async () => {
  await act(async () => {
    root.render(<TournamentApplicationsSummary tournamentId="t1" />);
  });
  await act(async () => {
    await Promise.resolve();
  });
};

const labels = () =>
  Array.from(host.querySelectorAll('[aria-label]')).map((el) => el.getAttribute('aria-label'));

describe('TournamentApplicationsSummary', () => {
  it('на широкому екрані статус — текст бейджа', async () => {
    await render();
    expect(host.textContent).toContain('На розгляді');
    expect(host.textContent).toContain('Схвалено');
    expect(host.textContent).toContain('Відхилено');
    expect(labels()).not.toContain('Схвалено');
  });

  it('призупинений прийом показує статус над списком', async () => {
    await act(async () => {
      root.render(<TournamentApplicationsSummary tournamentId="t1" applicationsOpen={false} />);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.textContent).toContain('Прийом заявок призупинено');
    expect(host.textContent).toContain('Подані заявки: 3');
  });

  it('відкритий прийом статусу не показує', async () => {
    await render();
    expect(host.textContent).not.toContain('Прийом заявок призупинено');
  });

  it('на мобільному статус — кольорова іконка: зелений чек, сірий на розгляді, червоний відхилено', async () => {
    state.compact = true;
    await render();
    expect(host.textContent).not.toContain('На розгляді');
    expect(labels()).toEqual(['Схвалено', 'На розгляді', 'Відхилено']);
    const statusOf = (label: string) => host.querySelector(`[aria-label="${label}"]`)?.getAttribute('data-status');
    // approved — зелений чек, pending — сіра іконка, rejected — червона.
    expect(statusOf('Схвалено')).toBe('approved');
    expect(statusOf('На розгляді')).toBe('pending');
    expect(statusOf('Відхилено')).toBe('rejected');
  });
});
