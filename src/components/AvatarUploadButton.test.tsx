import * as React from 'react';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import AvatarUploadButton from './AvatarUploadButton';

const state = vi.hoisted(() => ({
  uploadAvatar: null as any,
  onUploaded: null as any,
}));

vi.mock('../hooks/useAvatarUpload', () => ({
  useAvatarUpload: () => state.uploadAvatar,
}));

// Справжній діалог тягне кроппер із canvas; тут важить лише, коли він відкритий і що зберігає.
vi.mock('./AvatarCropDialog', async () => {
  const ReactLib = await vi.importActual<typeof import('react')>('react');
  return {
    default: ({ open, onSave, title }: any) =>
      open
        ? ReactLib.createElement(
            'button',
            {
              'data-testid': 'avatar-dialog',
              'data-title': title,
              onClick: () => void onSave('data:image/png;base64,AAAA'),
            },
            'Зберегти в діалозі',
          )
        : null,
  };
});

let root: Root;
let host: HTMLDivElement;

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

beforeEach(() => {
  state.uploadAvatar = vi.fn().mockResolvedValue(true);
  state.onUploaded = vi.fn();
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

async function mount(isClub = false) {
  await act(async () => {
    root.render(<AvatarUploadButton isClub={isClub} onUploaded={state.onUploaded} />);
  });
  await flush();
}

const buttonByText = (text: string) =>
  Array.from(host.querySelectorAll('button')).find((el) => el.textContent?.trim() === text) as HTMLElement | undefined;

async function click(el: HTMLElement | null | undefined) {
  if (!el) throw new Error('елемента немає');
  await act(async () => {
    el.click();
  });
  await flush();
}

const dialog = () => host.querySelector('[data-testid="avatar-dialog"]') as HTMLElement | null;

describe('зміна аватарки в профілі', () => {
  it('кнопка відкриває той самий діалог і ще нічого не завантажує', async () => {
    await mount();
    expect(dialog()).toBeNull();

    await click(buttonByText('Завантажити'));

    expect(dialog()).not.toBeNull();
    expect(dialog()?.getAttribute('data-title')).toBe('Аватарка');
    expect(state.uploadAvatar).not.toHaveBeenCalled();
  });

  it('для клубу діалог називається логотипом', async () => {
    await mount(true);
    await click(buttonByText('Завантажити'));

    expect(dialog()?.getAttribute('data-title')).toBe('Логотип клубу');
  });

  it('збереження в діалозі завантажує фото і повідомляє профіль', async () => {
    await mount();
    await click(buttonByText('Завантажити'));

    await click(dialog());

    expect(state.uploadAvatar).toHaveBeenCalledWith('data:image/png;base64,AAAA');
    expect(state.onUploaded).toHaveBeenCalledOnce();
  });

  it('якщо фото не збережено, профіль не оновлюється', async () => {
    state.uploadAvatar = vi.fn().mockResolvedValue(false);
    await mount();
    await click(buttonByText('Завантажити'));

    await click(dialog());

    expect(state.onUploaded).not.toHaveBeenCalled();
  });
});
