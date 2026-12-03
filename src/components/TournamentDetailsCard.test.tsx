import * as React from 'react';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import TournamentDetailsCard from './TournamentDetailsCard';

let root: Root;
let host: HTMLDivElement;

const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=1238%20Burrard%20St%2C%20Vancouver%2C%20BC';

const full = {
  description: 'Закритий клубний турнір',
  address: '1238 Burrard St',
  mapsUrl: MAPS_URL,
  startTime: '11:00',
  entryFee: 20 as number | null,
  arrivalNotes: '🔔 Buzzer: 2434\n🏢 2 поверх — прямо і наліво',
};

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

const render = (props: Partial<typeof full>) => {
  act(() => root.render(<TournamentDetailsCard {...full} {...props} />));
};

describe('TournamentDetailsCard', () => {
  it('показує опис, адресу з посиланням на карту, початок, вхід і як потрапити', () => {
    render({});
    const text = host.textContent ?? '';
    expect(text).toContain('Про турнір');
    expect(text).toContain('Закритий клубний турнір');
    expect(text).toContain('Початок о 11:00');
    expect(text).toContain('Вхід: $20');
    expect(text).toContain('🔔 Buzzer: 2434');
    expect(text).toContain('🏢 2 поверх — прямо і наліво');
    const link = host.querySelector('a');
    expect(link?.textContent).toBe('1238 Burrard St');
    expect(link?.getAttribute('href')).toBe(MAPS_URL);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toContain('noopener');
  });

  it('кожен факт має іконку', () => {
    render({});
    expect(host.querySelectorAll('svg').length).toBe(4);
  });

  it('текст «як потрапити» зберігає переноси рядків', () => {
    render({});
    const notes = Array.from(host.querySelectorAll('span')).find((el) => el.textContent?.includes('Buzzer'));
    expect(notes?.style.whiteSpace).toBe('pre-line');
  });

  it('безкоштовний вхід показується словом, а порожній вхід не показується', () => {
    render({ entryFee: 0 });
    expect(host.textContent).toContain('Вхід: безкоштовно');
    render({ entryFee: null });
    expect(host.textContent).not.toContain('Вхід');
  });

  it('без посилання на карту адреса показується звичайним текстом', () => {
    render({ mapsUrl: '' });
    expect(host.querySelector('a')).toBeNull();
    expect(host.textContent).toContain('1238 Burrard St');
  });

  it('порожні поля не показуються: без опису лишаються лише факти', () => {
    render({ description: '  ', address: '', arrivalNotes: '', entryFee: null });
    expect(host.textContent).toContain('Початок о 11:00');
    expect(host.querySelectorAll('svg').length).toBe(1);
  });

  it('без жодного поля картки немає', () => {
    render({ description: '', address: '', mapsUrl: '', startTime: '', entryFee: null, arrivalNotes: '' });
    expect(host.innerHTML).toBe('');
  });
});
