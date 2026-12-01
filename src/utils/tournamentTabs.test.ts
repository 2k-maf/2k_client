import { describe, expect, it } from 'vitest';
import {
  availableTournamentTabs,
  isClosedApplyRequest,
  resolveTournamentTab,
  tournamentTabSearch,
} from './tournamentTabs';

describe('availableTournamentTabs', () => {
  it('чернетка: вкладка заявки є останньою', () => {
    expect(availableTournamentTabs('draft')).toEqual(['participants', 'seating', 'results', 'cheer', 'apply']);
  });
  it('набір закрито: вкладки заявки немає', () => {
    expect(availableTournamentTabs('in_progress')).not.toContain('apply');
    expect(availableTournamentTabs('completed')).not.toContain('apply');
  });
});

describe('resolveTournamentTab', () => {
  const draft = availableTournamentTabs('draft');
  const started = availableTournamentTabs('in_progress');

  it('без параметра: учасники', () => {
    expect(resolveTournamentTab(null, draft)).toBe('participants');
  });
  it('відомі вкладки відкриваються', () => {
    expect(resolveTournamentTab('apply', draft)).toBe('apply');
    expect(resolveTournamentTab('seating', started)).toBe('seating');
  });
  it('заявка після початку турніру: учасники', () => {
    expect(resolveTournamentTab('apply', started)).toBe('participants');
  });
  it('сміття: учасники', () => {
    expect(resolveTournamentTab('x', draft)).toBe('participants');
  });
});

describe('isClosedApplyRequest', () => {
  it('просять заявку, а вона закрита', () => {
    expect(isClosedApplyRequest('apply', availableTournamentTabs('in_progress'))).toBe(true);
  });
  it('набір відкритий або вкладка інша', () => {
    expect(isClosedApplyRequest('apply', availableTournamentTabs('draft'))).toBe(false);
    expect(isClosedApplyRequest('seating', availableTournamentTabs('in_progress'))).toBe(false);
    expect(isClosedApplyRequest(null, availableTournamentTabs('in_progress'))).toBe(false);
  });
});

describe('tournamentTabSearch', () => {
  it('типова вкладка без параметра, решта з ?tab=', () => {
    expect(tournamentTabSearch('participants')).toBe('');
    expect(tournamentTabSearch('apply')).toBe('?tab=apply');
  });
});
