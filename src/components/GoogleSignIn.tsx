import * as React from 'react';
import Alert from '@mui/material/Alert';
import GoogleButton, { googleEnabled, googleProfile } from './GoogleButton';
import GoogleCreateUserForm from './GoogleCreateUserForm';
import axios from '../axios';
import { useAuth } from '../AuthProvider';

/** Текст, коли старий дубль: один логін належить і гравцю, і клубу. */
export const ACCOUNT_CONFLICT_MESSAGE =
  'Ця адреса належить двом обліковим записам: гравця і клубу. Зверніться до адміністратора.';

/** Чи відповів сервер 409 ACCOUNT_CONFLICT. */
export function isAccountConflict(e: any): boolean {
  return e?.response?.status === 409 && e?.response?.data?.code === 'ACCOUNT_CONFLICT';
}

type Props = {
  /** Викликається після успішного входу чи реєстрації, коли токен уже збережено. */
  onSignedIn?: () => void;
};

/** Google-акаунт, якого ще немає в системі: чекаємо нік для створення. */
type PendingSignUp = { credential: string; email: string; name: string };

/**
 * Один вхід через Google для входу і реєстрації: є акаунт — входимо,
 * немає — тут же просимо нік (і день народження) та створюємо гравця.
 * Спільний для сторінок входу, реєстрації і головної.
 */
export default function GoogleSignIn({ onSignedIn }: Props) {
  const { setToken } = useAuth();
  const [error, setError] = React.useState('');
  const [pending, setPending] = React.useState<PendingSignUp | null>(null);

  const finish = (token: string) => {
    setToken(token);
    onSignedIn?.();
  };

  const handleCredential = async (credential: string) => {
    setError('');
    try {
      // 401 тут означає, що сервер не прийняв credential Google, а не завершену сесію.
      const { data } = await axios.post(
        '/auth/google',
        { credential },
        { skipAuthRedirect: true },
      );
      if (data?.token) finish(data.token);
    } catch (e: any) {
      console.error(e);
      const status = e?.response?.status;
      if (status === 404 && e?.response?.data?.code === 'GOOGLE_NOT_LINKED') {
        setPending({ credential, ...googleProfile(credential) });
      } else if (isAccountConflict(e)) {
        setError(ACCOUNT_CONFLICT_MESSAGE);
      } else if (status === 401) {
        setError('Сервер не прийняв підтвердження Google. Натисніть кнопку Google ще раз.');
      } else {
        setError('Не вдалося увійти через Google. Спробуйте пізніше.');
      }
    }
  };

  if (!googleEnabled) return null;
  if (pending) {
    return (
      <GoogleCreateUserForm
        credential={pending.credential}
        email={pending.email}
        googleName={pending.name}
        onCreated={finish}
        onCancel={() => setPending(null)}
        onCredentialExpired={() => {
          setPending(null);
          setError('Підтвердження Google застаріло. Натисніть кнопку Google ще раз.');
        }}
      />
    );
  }
  return (
    <>
      <GoogleButton text="continue_with" onCredential={handleCredential} />
      {error && <Alert severity="error">{error}</Alert>}
    </>
  );
}
