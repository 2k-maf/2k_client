import { describe, expect, it } from 'vitest';
import {
  applyTabHiddenReason,
  availableTournamentTabs,
  resolveTournamentTab,
  tournamentTabSearch,
} from './tournamentTabs';

const viewer = {
  tournamentStatus: 'draft',
  applicationStatus: null as string | null,
  isClub: false,
  isOwner: false,
};

describe('applyTabHiddenReason', () => {
  it('набір відкритий, заявки немає: вкладка потрібна', () => {
    expect(applyTabHiddenReason(viewer)).toBeNull();
  });
  it('заявка на розгляді або відхилена: вкладка лишається (статус, відкликання)', () => {
    expect(applyTabHiddenReason({ ...viewer, applicationStatus: 'pending' })).toBeNull();
    expect(applyTabHiddenReason({ ...viewer, applicationStatus: 'rejected' })).toBeNull();
  });
  it('заявку схвалено: вкладки немає', () => {
    expect(applyTabHiddenReason({ ...viewer, applicationStatus: 'approved' })).toBeNull();
  });
  it('набір закрито: вкладки немає', () => {
    expect(applyTabHiddenReason({ ...viewer, tournamentStatus: 'in_progress' })).toBe('closed');
    expect(applyTabHiddenReason({ ...viewer, tournamentStatus: 'completed' })).toBe('closed');
  });
  it('клуб заявок не подає: вкладки немає', () => {
    expect(applyTabHiddenReason({ ...viewer, isClub: true })).toBe('club');
  });
  it('закритий набір важливіший за решту причин', () => {
    expect(
      applyTabHiddenReason({ tournamentStatus: 'completed', applicationStatus: 'approved', isClub: true }),
    ).toBe('closed');
  });
});

describe('availableTournamentTabs', () => {
  it('«Заявка» першою, коли доступна', () => {
    expect(availableTournamentTabs(viewer)).toEqual(['apply', 'participants', 'seating', 'results', 'cheer']);
  });
  it('схвалений гравець бачить «Заявка» з власним статусом і списком', () => {
    expect(availableTournamentTabs({ ...viewer, applicationStatus: 'approved' })).toEqual([
      'apply',
      'participants',
      'seating',
      'results',
      'cheer',
    ]);
  });
  it('без «Заявки» лише після старту турніру або для клубу', () => {
    expect(availableTournamentTabs({ ...viewer, tournamentStatus: 'in_progress' })).not.toContain('apply');
    expect(availableTournamentTabs({ ...viewer, isClub: true })).not.toContain('apply');
  });
  it('власник: «Заявки» першою на тій самій сторінці', () => {
    expect(availableTournamentTabs({ ...viewer, isClub: true, isOwner: true })).toEqual([
      'applications',
      'participants',
      'seating',
      'results',
      'cheer',
    ]);
  });
  it('коли зібрано 10 учасників, «Заявка» переноситься на останнє місце', () => {
    expect(availableTournamentTabs({ ...viewer, participantCount: 9 })[0]).toBe('apply');
    expect(availableTournamentTabs({ ...viewer, participantCount: 10 })).toEqual([
      'participants',
      'seating',
      'results',
      'cheer',
      'apply',
    ]);
  });
  it('коли зібрано 10 учасників, у власника «Заявки» теж на останньому місці', () => {
    expect(availableTournamentTabs({ ...viewer, isClub: true, isOwner: true, participantCount: 10 })).toEqual([
      'participants',
      'seating',
      'results',
      'cheer',
      'applications',
    ]);
  });
});

describe('resolveTournamentTab', () => {
  const draft = availableTournamentTabs(viewer);
  const started = availableTournamentTabs({ ...viewer, tournamentStatus: 'in_progress' });

  it('без параметра: перша доступна вкладка', () => {
    expect(resolveTournamentTab(null, draft)).toBe('apply');
    expect(resolveTournamentTab(null, started)).toBe('participants');
  });
  it('відомі вкладки відкриваються', () => {
    expect(resolveTournamentTab('seating', draft)).toBe('seating');
    expect(resolveTournamentTab('apply', draft)).toBe('apply');
  });
  it('недоступна вкладка заявки: перша доступна', () => {
    expect(resolveTournamentTab('apply', started)).toBe('participants');
  });
  it('сміття: перша доступна', () => {
    expect(resolveTournamentTab('x', draft)).toBe('apply');
  });
});

describe('tournamentTabSearch', () => {
  it('?tab=ключ', () => {
    expect(tournamentTabSearch('apply')).toBe('?tab=apply');
    expect(tournamentTabSearch('participants')).toBe('?tab=participants');
  });
});
