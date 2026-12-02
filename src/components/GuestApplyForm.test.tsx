import * as React from 'react';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import type { Mock } from 'vitest';
import GuestApplyForm, { type GuestApplyInput } from './GuestApplyForm';

// Справжній діалог тягне кроппер із canvas; тут важить лише, коли він відкритий і що зберігає.
vi.mock('./AvatarCropDialog', async () => {
  const ReactLib = await vi.importActual<typeof import('react')>('react');
  return {
    default: ({ open, onSave }: any) =>
      open
        ? ReactLib.createElement(
            'button',
            { type: 'button', 'data-testid': 'avatar-dialog', onClick: () => void onSave('data:image/png;base64,AAAA') },
            'Зберегти в діалозі',
          )
        : null,
  };
});

let root: Root;
let host: HTMLDivElement;
let onSubmit: Mock<(input: GuestApplyInput) => void>;

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

beforeEach(() => {
  onSubmit = vi.fn<(input: GuestApplyInput) => void>();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function flush() {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

async function mount() {
  await act(async () => {
    root.render(<GuestApplyForm busy={false} onSubmit={onSubmit} onBack={() => {}} />);
  });
  await flush();
}

const buttonByText = (text: string) =>
  Array.from(host.querySelectorAll('button')).find((el) => el.textContent?.trim() === text) as HTMLElement | undefined;

const dialog = () => host.ownerDocument.querySelector('[data-testid="avatar-dialog"]') as HTMLElement | null;

async function click(el: HTMLElement | null | undefined) {
  if (!el) throw new Error('елемента немає');
  await act(async () => {
    el.click();
  });
  await flush();
}

async function type(label: string, value: string) {
  const input = Array.from(host.querySelectorAll('input')).find(
    (el) => el.closest('.MuiFormControl-root')?.querySelector('label')?.textContent?.startsWith(label),
  ) as HTMLInputElement | undefined;
  if (!input) throw new Error(`поля «${label}» немає`);
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function submit() {
  const form = host.querySelector('form') as HTMLFormElement;
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await flush();
}

describe('аватарка у формі заявки без акаунта', () => {
  it('кнопка відкриває діалог замість вибору файлу', async () => {
    await mount();
    expect(host.querySelector('input[type="file"]')).toBeNull();
    expect(dialog()).toBeNull();

    await click(buttonByText('Обрати аватарку'));

    expect(dialog()).not.toBeNull();
  });

  it('збережене в діалозі фото потрапляє в заявку', async () => {
    await mount();
    await type('Нік', 'Мафіозі');
    await type('Контакт', '@mafioso');
    await click(buttonByText('Обрати аватарку'));
    await click(dialog());

    expect(buttonByText('Змінити аватарку')).toBeDefined();

    await submit();

    expect(onSubmit).toHaveBeenCalledWith({
      nickname: 'Мафіозі',
      contact: '@mafioso',
      image: 'data:image/png;base64,AAAA',
      website: '',
    });
  });

  it('без фото заявка не відправляється і показує помилку', async () => {
    await mount();
    await type('Нік', 'Мафіозі');
    await type('Контакт', '@mafioso');

    await submit();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Додайте аватарку');
  });
});
