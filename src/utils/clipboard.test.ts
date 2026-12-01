import { describe, expect, it, vi } from 'vitest';
import { copyToClipboard } from './clipboard';

describe('copyToClipboard', () => {
  it('пише текст у буфер і повертає true', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await expect(copyToClipboard('https://x.test/tournaments/t1')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('https://x.test/tournaments/t1');
    vi.unstubAllGlobals();
  });

  it('повертає false, якщо браузер відхилив запис', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await expect(copyToClipboard('x')).resolves.toBe(false);
    vi.unstubAllGlobals();
  });

  it('повертає false, якщо буфер обміну недоступний', async () => {
    vi.stubGlobal('navigator', {});

    await expect(copyToClipboard('x')).resolves.toBe(false);
    vi.unstubAllGlobals();
  });
});
