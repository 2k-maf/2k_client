import * as React from 'react';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

/** Ліміти полів; API обрізає довше значення так само. */
export const TOURNAMENT_VENUE_LIMITS = { address: 300, arrivalNotes: 500 } as const;

/** `entryFee` — текст поля: порожній — не показувати, `0` — безкоштовно. */
export type TournamentVenue = { address: string; startTime: string; entryFee: string; arrivalNotes: string };

type TournamentVenueFieldsProps = TournamentVenue & {
  onAddressChange: (value: string) => void;
  onStartTimeChange: (value: string) => void;
  onEntryFeeChange: (value: string) => void;
  onArrivalNotesChange: (value: string) => void;
  /** Відступ між полями; у формі створення `normal`, на сторінці налаштувань `none`. */
  margin?: 'none' | 'normal';
};

/**
 * Місце й умови турніру: адреса, час початку, вхід і опис як потрапити.
 * Усе це показується на сторінці турніру і йде в лист учасникові після схвалення заявки.
 */
export default function TournamentVenueFields({
  address,
  startTime,
  entryFee,
  arrivalNotes,
  onAddressChange,
  onStartTimeChange,
  onEntryFeeChange,
  onArrivalNotesChange,
  margin,
}: TournamentVenueFieldsProps) {
  return (
    <Stack spacing={margin === 'normal' ? 0 : 2}>
      <TextField
        label="Адреса турніру"
        value={address}
        onChange={(e) => onAddressChange(e.target.value)}
        fullWidth
        margin={margin}
        helperText="Показується на сторінці й у листі, посилання на Google Maps (Ванкувер) додається автоматично"
        slotProps={{ htmlInput: { maxLength: TOURNAMENT_VENUE_LIMITS.address } }}
      />
      <TextField
        label="Час початку"
        type="time"
        value={startTime}
        onChange={(e) => onStartTimeChange(e.target.value)}
        fullWidth
        margin={margin}
        helperText="Необовʼязково"
        InputLabelProps={{ shrink: true }}
      />
      <TextField
        label="Вхід, $"
        type="number"
        value={entryFee}
        onChange={(e) => onEntryFeeChange(e.target.value)}
        fullWidth
        margin={margin}
        helperText="Порожньо — не показувати, 0 — безкоштовно"
        slotProps={{ htmlInput: { min: 0, step: 'any' } }}
        InputLabelProps={{ shrink: true }}
      />
      <TextField
        label="Як потрапити"
        value={arrivalNotes}
        onChange={(e) => onArrivalNotesChange(e.target.value)}
        fullWidth
        multiline
        minRows={2}
        margin={margin}
        helperText="Показується як написано: кожен рядок окремо, емодзі можна додавати в сам текст. Наприклад: код домофону, поверх, куди йти"
        slotProps={{ htmlInput: { maxLength: TOURNAMENT_VENUE_LIMITS.arrivalNotes } }}
      />
    </Stack>
  );
}
