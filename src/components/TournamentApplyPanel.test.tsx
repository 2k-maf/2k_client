import * as React from 'react';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import type { Mock } from 'vitest';
import TournamentApplyPanel from './TournamentApplyPanel';
import axios from '../axios';
import { consumeApplyIntent, rememberApplyIntent } from '../utils/applyIntent';

const state = vi.hoisted(() => ({
  user: null as any,
  uploadAvatar: null as any,
}));

vi.mock('react-router-dom', async () => {
  const ReactLib = await vi.importActual<typeof import('react')>('react');
  const Link = ({ to, state: _state, children, ...rest }: any) =>
    ReactLib.createElement('a', { href: String(to), ...rest }, children);
  return {
    useLocation: () => ({ pathname: '/tournaments/t1', search: '?tab=apply', hash: '', state: null }),
    Link,
  };
});

vi.mock('../axios', () => ({
  __esModule: true,
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock('../AuthProvider', () => ({
  useAuth: () => ({ user: state.user }),
}));

vi.mock('../hooks/useAvatarUpload', () => ({
  useAvatarUpload: () => state.uploadAvatar,
}));

vi.mock('./feedback/feedback', () => ({
  notify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('./TournamentApplicationsSummary', () => ({ default: () => null }));

// Справжній діалог тягне кроппер із canvas; тут важить лише, коли він відкритий і що зберігає.
vi.mock('./AvatarCropDialog', async () => {
  const ReactLib = await vi.importActual<typeof import('react')>('react');
  return {
    default: ({ open, onSave }: any) =>
      open
        ? ReactLib.createElement(
            'button',
            { 'data-testid': 'avatar-dialog', onClick: () => void onSave('data:image/png;base64,AAAA') },
            'Зберегти і податись у діалозі',
          )
        : null,
  };
});

const mocked = axios as unknown as { get: Mock; post: Mock; delete: Mock };

let root: Root;
let host: HTMLDivElement;

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  state.user = { _id: 'u1', authType: 'Учасник', avatarUrl: '/avatars/u1.webp' };
  state.uploadAvatar = vi.fn().mockResolvedValue(true);
  mocked.get.mockResolvedValue({ data: { status: null } });
  mocked.post.mockResolvedValue({ data: {} });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

async function flush() {
  for (let i = 0; i < 10; i += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

async function mount(tournamentStatus = 'draft', applicationsOpen = true) {
  await act(async () => {
    root.render(
      <TournamentApplyPanel
        tournamentId="t1"
        tournamentStatus={tournamentStatus}
        applicationsOpen={applicationsOpen}
        onStatusChange={() => {}}
      />,
    );
  });
  await flush();
}

const buttonByText = (text: string) =>
  Array.from(host.querySelectorAll('button, a')).find((el) => el.textContent?.trim() === text) as HTMLElement | undefined;

async function click(el: HTMLElement | null | undefined) {
  if (!el) throw new Error('елемента немає');
  await act(async () => {
    el.click();
  });
  await flush();
}

const applyCalls = () => mocked.post.mock.calls.filter(([url]) => url === '/tournament/t1/apply');
const dialog = () => host.querySelector('[data-testid="avatar-dialog"]') as HTMLElement | null;

describe('кнопка «Прийняти участь»', () => {
  it('з аватаркою подає заявку одразу', async () => {
    await mount();
    expect(host.textContent).not.toContain('потрібна аватарка');

    await click(buttonByText('Прийняти участь'));

    expect(applyCalls()).toHaveLength(1);
    expect(dialog()).toBeNull();
  });

  it('без аватарки лишається кнопкою і відкриває діалог замість подачі', async () => {
    state.user = { _id: 'u1', authType: 'Учасник' };
    await mount();
    expect(host.textContent).toContain('Для заявки потрібна аватарка');
    expect(host.textContent).not.toContain('Завантажте її, і одразу зможете податись');

    await click(buttonByText('Прийняти участь'));

    expect(dialog()).not.toBeNull();
    expect(applyCalls()).toHaveLength(0);
  });

  it('збереження аватарки в діалозі одразу подає заявку', async () => {
    state.user = { _id: 'u1', authType: 'Учасник' };
    await mount();
    await click(buttonByText('Прийняти участь'));

    await click(dialog());

    expect(state.uploadAvatar).toHaveBeenCalledWith('data:image/png;base64,AAAA');
    expect(applyCalls()).toHaveLength(1);
  });

  it('якщо аватарку не збережено, заявку не подає', async () => {
    state.user = { _id: 'u1', authType: 'Учасник' };
    state.uploadAvatar = vi.fn().mockResolvedValue(false);
    await mount();
    await click(buttonByText('Прийняти участь'));

    await click(dialog());

    expect(applyCalls()).toHaveLength(0);
  });

  it('якщо сервер каже AVATAR_REQUIRED, відкриває діалог аватарки', async () => {
    mocked.post.mockRejectedValue({ response: { data: { error: 'AVATAR_REQUIRED' } } });
    await mount();

    await click(buttonByText('Прийняти участь'));

    expect(dialog()).not.toBeNull();
  });
});

describe('після «Увійти і прийняти участь»', () => {
  it('гість при кліку запам\'ятовує намір', async () => {
    state.user = null;
    await mount();

    await click(buttonByText('Увійти і прийняти участь'));

    expect(consumeApplyIntent('t1')).toBe(true);
  });

  it('з аватаркою заявка подається автоматично, один раз', async () => {
    rememberApplyIntent('t1');
    await mount();

    expect(applyCalls()).toHaveLength(1);
    expect(consumeApplyIntent('t1')).toBe(false);
  });

  it('без аватарки діалог відкривається сам, а заявка чекає на збереження', async () => {
    state.user = { _id: 'u1', authType: 'Учасник' };
    rememberApplyIntent('t1');
    await mount();

    expect(dialog()).not.toBeNull();
    expect(applyCalls()).toHaveLength(0);

    await click(dialog());
    expect(applyCalls()).toHaveLength(1);
  });

  it('без наміру нічого не відбувається саме', async () => {
    await mount();

    expect(applyCalls()).toHaveLength(0);
    expect(dialog()).toBeNull();
  });

  it('намір на інший турнір не подає заявку на цей', async () => {
    rememberApplyIntent('t2');
    await mount();

    expect(applyCalls()).toHaveLength(0);
  });

  it('якщо заявку вже подано, намір скидається і повторно не подається', async () => {
    mocked.get.mockResolvedValue({ data: { status: 'pending' } });
    rememberApplyIntent('t1');
    await mount();

    expect(applyCalls()).toHaveLength(0);
    expect(consumeApplyIntent('t1')).toBe(false);
  });

  it('якщо набір закрито, намір скидається', async () => {
    rememberApplyIntent('t1');
    await mount('in_progress');

    expect(applyCalls()).toHaveLength(0);
    expect(consumeApplyIntent('t1')).toBe(false);
  });

  it('клуб не подає заявок: намір скидається', async () => {
    state.user = { _id: 'c1', authType: 'Клуб' };
    rememberApplyIntent('t1');
    await mount();

    expect(applyCalls()).toHaveLength(0);
    expect(consumeApplyIntent('t1')).toBe(false);
  });
});

describe('призупинений прийом заявок', () => {
  const PAUSED_TEXT = 'Прийом заявок тимчасово призупинено';

  it('гравець бачить повідомлення замість кнопки подачі', async () => {
    await mount('draft', false);

    expect(host.textContent).toContain(PAUSED_TEXT);
    expect(buttonByText('Прийняти участь')).toBeUndefined();
  });

  it('гість бачить повідомлення замість входу і форми', async () => {
    state.user = null;
    await mount('draft', false);

    expect(host.textContent).toContain(PAUSED_TEXT);
    expect(buttonByText('Увійти і прийняти участь')).toBeUndefined();
    expect(host.textContent).not.toContain('податись без акаунта');
  });

  it('намір подати заявку скидається і заявка не подається', async () => {
    rememberApplyIntent('t1');
    await mount('draft', false);

    expect(applyCalls()).toHaveLength(0);
    expect(consumeApplyIntent('t1')).toBe(false);
  });

  it('вже подану заявку видно, і її можна відкликати', async () => {
    mocked.get.mockResolvedValue({ data: { status: 'pending' } });
    mocked.delete.mockResolvedValue({ data: {} });
    await mount('draft', false);

    expect(host.textContent).toContain('Заявку подано');
    expect(host.textContent).not.toContain(PAUSED_TEXT);
    await click(host.querySelector('button[aria-label="Відкликати заявку"]') as HTMLElement);
    expect(mocked.delete).toHaveBeenCalledWith('/tournament/t1/apply');
  });

  it('якщо клуб призупинив прийом, поки сторінка була відкрита, відмова сервера показує паузу', async () => {
    mocked.post.mockRejectedValue({ response: { data: { error: 'APPLICATIONS_CLOSED' } } });
    await mount();

    await click(buttonByText('Прийняти участь'));

    expect(host.textContent).toContain(PAUSED_TEXT);
    expect(buttonByText('Прийняти участь')).toBeUndefined();
  });
});
