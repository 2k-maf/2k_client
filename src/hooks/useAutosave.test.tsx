import * as React from 'react';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import type { Mock } from 'vitest';
import { useAutosave } from './useAutosave';

type Value = { n: number };
type Api = ReturnType<typeof useAutosave<Value>>;

const DELAY = 750;
let root: Root;
let host: HTMLDivElement;
let mounted = false;
let api: Api;
let onError: Mock<(error: unknown) => void>;

function Harness(props: { value: Value; save: (value: Value) => Promise<void>; enabled: boolean }) {
  api = useAutosave({ ...props, onError });
  return null;
}

const render = (value: Value, save: (v: Value) => Promise<void>, enabled = true) =>
  act(() => root.render(<Harness value={value} save={save} enabled={enabled} />));

const json = (value: Value) => JSON.stringify(value);
const advance = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
const settle = () =>
  act(async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
  });

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

beforeEach(() => {
  vi.useFakeTimers();
  onError = vi.fn<(error: unknown) => void>();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  mounted = true;
});

afterEach(() => {
  if (mounted) act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('useAutosave', () => {
  it('зберігає останнє значення після паузи, а не кожну правку', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    await advance(300);
    render({ n: 2 }, save);
    await advance(DELAY - 1);
    expect(save).not.toHaveBeenCalled();
    await advance(1);
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ n: 2 });
    expect(api.state).toBe('idle');
  });

  it('правки під час повільного запиту не губляться й не запускають паралельний запит', async () => {
    const pending: Array<ReturnType<typeof deferred>> = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const save = vi.fn(async () => {
      const d = deferred();
      pending.push(d);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      try {
        await d.promise;
      } finally {
        inFlight -= 1;
      }
    });
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    await advance(DELAY);
    expect(save).toHaveBeenCalledTimes(1);
    expect(api.state).toBe('saving');

    // Користувач друкує далі, поки сервер повільно відповідає.
    render({ n: 2 }, save);
    await advance(DELAY);
    expect(save).toHaveBeenCalledTimes(1);

    pending[0].resolve();
    await settle();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ n: 2 });

    pending[1].resolve();
    await settle();
    expect(api.state).toBe('idle');
    expect(save).toHaveBeenCalledTimes(2);
    expect(maxInFlight).toBe(1);
  });

  it('значення, збережене під час друку, не вважається незбереженим', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    await advance(DELAY);
    await settle();
    await advance(DELAY * 3);
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('помилка: стан error і onError, наступна правка пробує ще раз', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined);
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    await advance(DELAY);
    await settle();
    expect(api.state).toBe('error');
    expect(onError).toHaveBeenCalledTimes(1);

    render({ n: 2 }, save);
    await advance(DELAY);
    await settle();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ n: 2 });
    expect(api.state).toBe('idle');
  });

  it('не зберігає без змін, до markSaved і коли вимкнено', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render({ n: 1 }, save);
    await advance(DELAY * 2);
    expect(save).not.toHaveBeenCalled();

    act(() => api.markSaved(json({ n: 1 })));
    render({ n: 1 }, save);
    await advance(DELAY * 2);
    expect(save).not.toHaveBeenCalled();

    render({ n: 5 }, save, false);
    await advance(DELAY * 2);
    expect(save).not.toHaveBeenCalled();
  });

  it('повернення до збереженого значення скасовує відкладене збереження', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    await advance(300);
    render({ n: 0 }, save);
    await advance(DELAY * 2);
    expect(save).not.toHaveBeenCalled();
  });

  it('flush зберігає негайно й каже, чи все збережено', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    let ok: boolean | undefined;
    await act(async () => {
      ok = await api.flush();
    });
    expect(ok).toBe(true);
    expect(save).toHaveBeenCalledWith({ n: 1 });
  });

  it('flush повертає false, якщо зберегти не вдалося', async () => {
    const save = vi.fn().mockRejectedValue(new Error('boom'));
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    let ok: boolean | undefined;
    await act(async () => {
      ok = await api.flush();
    });
    expect(ok).toBe(false);
    expect(api.state).toBe('error');
  });

  it('flush без змін нічого не шле й повертає true', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    let ok: boolean | undefined;
    await act(async () => {
      ok = await api.flush();
    });
    expect(ok).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it('вихід зі сторінки зберігає незбережену правку', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render({ n: 0 }, save);
    act(() => api.markSaved(json({ n: 0 })));
    render({ n: 1 }, save);
    await advance(300);
    act(() => root.unmount());
    mounted = false;
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ n: 1 });
  });
});
