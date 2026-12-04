import { describe, expect, it } from 'vitest';
import {
  APPLICATION_ACTION_UA,
  APPLICATION_STATUS_UA,
  applicationActions,
  applicationErrorMessage,
  applicationDecisionUrl,
  applicationRowKey,
  applicationStatusChipColor,
  applyInfoUrl,
  createLatestGuard,
  formatRating,
  isAuthSettled,
  resolveApplyView,
  tournamentHeaderUrl,
  announcementTarget,
  tournamentIdFromPath,
  tournamentPagePath,
  type ApplicationRow,
} from './tournamentApplications';

const base = {
  authType: 'Учасник' as const,
  hasAvatar: true,
  tournamentStatus: 'draft',
  myStatus: null,
};

describe('resolveApplyView', () => {
  it('guest: немає authType, турнір у draft', () => {
    expect(resolveApplyView({ ...base, authType: undefined })).toBe('guest');
  });

  it('guestSubmitted: немає authType, є гостьова заявка', () => {
    expect(resolveApplyView({ ...base, authType: undefined, guestStatus: 'pending' })).toBe('guestSubmitted');
  });

  it('guestSubmitted має пріоритет над closed', () => {
    expect(
      resolveApplyView({ ...base, authType: undefined, tournamentStatus: 'started', guestStatus: 'approved' }),
    ).toBe('guestSubmitted');
  });

  it('closed: немає authType, турнір не в draft, заявки немає', () => {
    expect(resolveApplyView({ ...base, authType: undefined, tournamentStatus: 'started' })).toBe('closed');
    expect(resolveApplyView({ ...base, authType: undefined, tournamentStatus: 'started', guestStatus: null })).toBe(
      'closed',
    );
  });

  it('club: акаунт клубу', () => {
    expect(resolveApplyView({ ...base, authType: 'Клуб' })).toBe('club');
  });

  it('submitted: є заявка', () => {
    expect(resolveApplyView({ ...base, myStatus: 'pending' })).toBe('submitted');
  });

  it('closed: турнір не в статусі draft', () => {
    expect(resolveApplyView({ ...base, tournamentStatus: 'started' })).toBe('closed');
  });

  it('avatar: немає аватарки', () => {
    expect(resolveApplyView({ ...base, hasAvatar: false })).toBe('avatar');
  });

  it('form: усе гаразд', () => {
    expect(resolveApplyView(base)).toBe('form');
  });

  it('submitted має пріоритет над closed', () => {
    expect(resolveApplyView({ ...base, myStatus: 'approved', tournamentStatus: 'started' })).toBe('submitted');
  });

  it('submitted має пріоритет над avatar', () => {
    expect(resolveApplyView({ ...base, myStatus: 'rejected', hasAvatar: false })).toBe('submitted');
  });

  it('closed має пріоритет над avatar', () => {
    expect(resolveApplyView({ ...base, tournamentStatus: 'finished', hasAvatar: false })).toBe('closed');
  });

  it('club має пріоритет над усім', () => {
    expect(
      resolveApplyView({ authType: 'Клуб', hasAvatar: false, tournamentStatus: 'started', myStatus: 'pending' }),
    ).toBe('club');
  });

  it('guestStatus ігнорується для авторизованих', () => {
    expect(resolveApplyView({ ...base, guestStatus: 'pending' })).toBe('form');
  });

  describe('прийом заявок призупинено', () => {
    const paused = { ...base, applicationsOpen: false };

    it('paused: гравець і гість без заявки', () => {
      expect(resolveApplyView(paused)).toBe('paused');
      expect(resolveApplyView({ ...paused, hasAvatar: false })).toBe('paused');
      expect(resolveApplyView({ ...paused, authType: undefined })).toBe('paused');
    });

    it('вже подані заявки лишаються видимими', () => {
      expect(resolveApplyView({ ...paused, myStatus: 'pending' })).toBe('submitted');
      expect(resolveApplyView({ ...paused, authType: undefined, guestStatus: 'pending' })).toBe('guestSubmitted');
    });

    it('closed і club мають пріоритет над паузою', () => {
      expect(resolveApplyView({ ...paused, tournamentStatus: 'started' })).toBe('closed');
      expect(resolveApplyView({ ...paused, authType: undefined, tournamentStatus: 'started' })).toBe('closed');
      expect(resolveApplyView({ ...paused, authType: 'Клуб' })).toBe('club');
    });

    it('applicationsOpen: true чи відсутнє поле — прийом відкритий', () => {
      expect(resolveApplyView({ ...base, applicationsOpen: true })).toBe('form');
      expect(resolveApplyView({ ...base, applicationsOpen: undefined })).toBe('form');
    });
  });
});

const userRow: ApplicationRow = {
  kind: 'user',
  userId: 'u1',
  nickname: 'Гравець',
  avatarUrl: null,
  status: 'pending',
  rating: null,
  rank: null,
  totalGames: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
};
const guestRow: ApplicationRow = {
  ...userRow,
  kind: 'guest',
  userId: null,
  applicationId: 'a1',
  isGuest: true,
  contact: '@guest',
};

describe('applicationRowKey', () => {
  it('гість: applicationId', () => {
    expect(applicationRowKey(guestRow)).toBe('a1');
  });
  it('гравець: userId', () => {
    expect(applicationRowKey(userRow)).toBe('u1');
  });
});

describe('applicationDecisionUrl', () => {
  it('гість', () => {
    expect(applicationDecisionUrl('t1', guestRow)).toBe('/club/tournament/t1/guest-applications/a1');
  });
  it('гравець', () => {
    expect(applicationDecisionUrl('t1', userRow)).toBe('/club/tournament/t1/applications/u1');
  });
});

describe('APPLICATION_STATUS_UA', () => {
  it('містить переклад для кожного статусу', () => {
    expect(Object.keys(APPLICATION_STATUS_UA).sort()).toEqual(['approved', 'pending', 'rejected']);
  });
});

describe('applicationStatusChipColor', () => {
  it('схвалено зелений, відхилено червоний, очікування нейтральний', () => {
    expect(applicationStatusChipColor('approved')).toBe('success');
    expect(applicationStatusChipColor('rejected')).toBe('error');
    expect(applicationStatusChipColor('pending')).toBe('default');
  });
});

describe('applicationActions', () => {
  it('pending -> approved, rejected', () => {
    expect(applicationActions('pending')).toEqual(['approved', 'rejected']);
  });

  it('approved -> rejected, pending', () => {
    expect(applicationActions('approved')).toEqual(['rejected', 'pending']);
  });

  it('rejected -> approved, pending', () => {
    expect(applicationActions('rejected')).toEqual(['approved', 'pending']);
  });
});

describe('APPLICATION_ACTION_UA', () => {
  it('точні підписи кнопок', () => {
    expect(APPLICATION_ACTION_UA).toEqual({
      approved: 'Схвалити',
      rejected: 'Відхилити',
      pending: 'Повернути в очікування',
    });
  });
});

describe('applicationErrorMessage', () => {
  it('TOURNAMENT_NOT_OPEN -> українське повідомлення', () => {
    expect(applicationErrorMessage('TOURNAMENT_NOT_OPEN')).toBe('Набір закрито: турнір вже почався');
  });

  it('інший текст сервера повертається як є', () => {
    expect(applicationErrorMessage('Усі 10 місць зайняті')).toBe('Усі 10 місць зайняті');
  });

  it('без тексту — запасне повідомлення', () => {
    expect(applicationErrorMessage(undefined)).toBe('Не вдалося оновити заявку');
    expect(applicationErrorMessage('  ')).toBe('Не вдалося оновити заявку');
  });
});

describe('isAuthSettled', () => {
  it('є користувач: auth готовий', () => {
    expect(isAuthSettled(true, 'jwt')).toBe(true);
  });
  it('немає користувача й немає токена в сховищі: гість, auth готовий', () => {
    expect(isAuthSettled(false, null)).toBe(true);
    expect(isAuthSettled(false, '')).toBe(true);
  });
  it('токен є, а користувача ще немає: чекаємо', () => {
    expect(isAuthSettled(false, 'jwt')).toBe(false);
  });
});

describe('applyInfoUrl', () => {
  it('публічний ендпоінт apply-info', () => {
    expect(applyInfoUrl('a1')).toBe('/public/tournament/a1/apply-info');
  });
});

describe('tournamentHeaderUrl', () => {
  it('клуб: авторизований ендпоінт', () => {
    expect(tournamentHeaderUrl('a1', true)).toBe('/tournament/a1');
  });
  it('гість або гравець: apply-info', () => {
    expect(tournamentHeaderUrl('a1', false)).toBe('/public/tournament/a1/apply-info');
  });
});

describe('tournamentIdFromPath', () => {
  it('сторінка турніру й її вкладки: id', () => {
    expect(tournamentIdFromPath('/tournaments/t1')).toBe('t1');
    expect(tournamentIdFromPath('/tournaments/t1/applications')).toBe('t1');
  });
  it('інші сторінки: null', () => {
    expect(tournamentIdFromPath('/')).toBeNull();
    expect(tournamentIdFromPath('/tournaments')).toBeNull();
    expect(tournamentIdFromPath('/profile/tournaments/t1')).toBeNull();
  });
});

describe('tournamentPagePath', () => {
  it('одна адреса сторінки турніру, без окремої адреси подачі заявки', () => {
    expect(tournamentPagePath('a1')).toBe('/tournaments/a1');
  });
});

describe('announcementTarget', () => {
  it('ще не подав: сторінка турніру з підписом «Податись»', () => {
    expect(announcementTarget({ tournamentId: 'a1', applied: false, isClub: false })).toEqual({
      to: '/tournaments/a1',
      linkLabel: 'Податись',
      text: '— відкрито реєстрацію',
    });
  });
  it('вже подав: сторінка турніру', () => {
    expect(announcementTarget({ tournamentId: 'a1', applied: true, isClub: false })).toEqual({
      to: '/tournaments/a1',
      linkLabel: 'Перейти',
      text: '— ви подали заявку',
    });
  });
  it('клуб заявок не подає: сторінка турніру', () => {
    expect(announcementTarget({ tournamentId: 'a1', applied: false, isClub: true }).to).toBe('/tournaments/a1');
  });
  it('прийом призупинено: без заклику податись', () => {
    expect(announcementTarget({ tournamentId: 'a1', applied: false, isClub: false, applicationsOpen: false })).toEqual({
      to: '/tournaments/a1',
      linkLabel: 'Перейти',
      text: '— прийом заявок призупинено',
    });
  });
  it('прийом призупинено: хто подав заявку, бачить свій текст', () => {
    expect(announcementTarget({ tournamentId: 'a1', applied: true, isClub: false, applicationsOpen: false }).text).toBe(
      '— ви подали заявку',
    );
  });
});

describe('formatRating', () => {
  it('один знак після коми', () => {
    expect(formatRating(1234.56)).toBe('1234.6');
    expect(formatRating(10)).toBe('10.0');
  });
  it('немає рейтингу — тире', () => {
    expect(formatRating(null)).toBe('—');
  });
});

describe('createLatestGuard', () => {
  it('лише останній запит вважається актуальним', () => {
    const guard = createLatestGuard();
    const first = guard.next();
    expect(guard.isLatest(first)).toBe(true);
    const second = guard.next();
    expect(guard.isLatest(first)).toBe(false);
    expect(guard.isLatest(second)).toBe(true);
  });
  it('invalidate скасовує поточний запит', () => {
    const guard = createLatestGuard();
    const first = guard.next();
    guard.invalidate();
    expect(guard.isLatest(first)).toBe(false);
  });
});
