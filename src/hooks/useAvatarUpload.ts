import * as React from 'react';
import { useAuth } from '../AuthProvider';
import axios from '../axios';
import { notify } from '../components/feedback/feedback';
import { invalidateClubRatingCache } from '../utils/clubRatingCache';

/**
 * Відправляє готовий data URL аватарки (або логотипу клубу) на сервер.
 * Оновлює токен, скидає кеш рейтингу і показує повідомлення; `true` — аватарку збережено.
 */
export function useAvatarUpload(isClub: boolean): (image: string) => Promise<boolean> {
  const { setToken } = useAuth();

  return React.useCallback(
    async (image: string) => {
      try {
        const { data } = await axios.post('/user/avatar', { image });
        data?.token && setToken(data.token);
        invalidateClubRatingCache();
        notify.success(isClub ? 'Логотип клубу збережено' : 'Аватар оновлено');
        return true;
      } catch (e: any) {
        notify.error(e?.response?.data?.error || 'Помилка при завантаженні');
        return false;
      }
    },
    [isClub, setToken],
  );
}
