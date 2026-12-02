import * as React from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import TextField from '@mui/material/TextField';
import BirthDateFields from './BirthDateFields';
import { signUpErrorMessage } from './GoogleSignUp';
import axios from '../axios';
import { EMPTY_MONTH_DAY, MonthDay, monthDayValue } from '../utils/birthDate';

type Props = {
  /** Credential Google, яким щойно не знайшли акаунт. */
  credential: string;
  email: string;
  /** Ім'я з Google; може бути порожнім. */
  googleName: string;
  /** Викликається з токеном нового акаунта. */
  onCreated: (token: string) => void;
  /** Користувач передумав. */
  onCancel: () => void;
  /** Credential відхилено сервером, потрібен новий клік по кнопці Google. */
  onCredentialExpired: () => void;
};

/**
 * Створення гравця після Google, коли акаунта ще немає:
 * лише нік (обов'язково) і день народження (необов'язково).
 */
export default function GoogleCreateUserForm({
  credential,
  email,
  googleName,
  onCreated,
  onCancel,
  onCredentialExpired,
}: Props) {
  const [nickname, setNickname] = React.useState('');
  const [nickError, setNickError] = React.useState(false);
  const [birth, setBirth] = React.useState<MonthDay>(EMPTY_MONTH_DAY);
  const [birthError, setBirthError] = React.useState(false);
  const [submitError, setSubmitError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nick = nickname.trim();
    // Поле дати необов'язкове, але вибрати лише день або лише місяць не можна.
    const birthDate = monthDayValue(birth);
    setNickError(!nick);
    setBirthError(birthDate === null);
    if (!nick || birthDate === null) return;

    setBusy(true);
    setSubmitError('');
    try {
      const { data } = await axios.post(
        '/user',
        {
          // Якщо Google не віддав ім'я, нік закриває обов'язкове поле сервера.
          name: googleName.trim() || nick,
          nickname: nick,
          googleCredential: credential,
          ...(birthDate ? { birthDate } : {}),
        },
        // 401 тут означає застарілий credential Google, а не сесію.
        { skipAuthRedirect: true },
      );
      if (data?.token) onCreated(data.token);
    } catch (e: any) {
      console.error(e);
      if (e?.response?.status === 401) {
        onCredentialExpired();
        return;
      }
      setSubmitError(signUpErrorMessage(e, true));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert severity="info">
        Акаунта для {email} ще немає. Вкажіть нік, і ми його створимо.
      </Alert>
      <FormControl>
        <FormLabel
          htmlFor="google-nickname"
          required
          sx={{ '& .MuiFormLabel-asterisk': { color: 'error.main' } }}
        >
          Ігровий нік
        </FormLabel>
        <TextField
          id="google-nickname"
          name="nickname"
          autoComplete="nickname"
          placeholder="Jon Snow"
          fullWidth
          autoFocus
          required
          value={nickname}
          error={nickError}
          helperText={nickError ? 'Без нікнейму в "мафії" - нікуди' : "Обов'язково"}
          onChange={(e) => {
            setNickname(e.target.value);
            setNickError(false);
          }}
        />
      </FormControl>
      <FormControl error={birthError}>
        <FormLabel component="legend">День народження</FormLabel>
        <BirthDateFields
          value={birth}
          error={birthError}
          onChange={(value) => {
            setBirth(value);
            setBirthError(false);
          }}
        />
        {birthError ? (
          <FormHelperText>Виберіть і день, і місяць або залиште обидва порожніми.</FormHelperText>
        ) : null}
      </FormControl>
      {submitError && <Alert severity="error">{submitError}</Alert>}
      <Button type="submit" fullWidth variant="contained" disabled={busy}>
        Створити акаунт
      </Button>
      <Button type="button" fullWidth variant="text" color="inherit" onClick={onCancel} disabled={busy}>
        Скасувати
      </Button>
    </Box>
  );
}
