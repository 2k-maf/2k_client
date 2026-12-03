import * as React from 'react';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';

/** Ліміти полів; API обрізає довше значення так само. */
export const TOURNAMENT_VENUE_LIMITS = { address: 300, arrivalNotes: 500 } as const;

export type TournamentVenue = { address: string; startTime: string; arrivalNotes: string };

type TournamentVenueFieldsProps = TournamentVenue & {
  onAddressChange: (value: string) => void;
  onStartTimeChange: (value: string) => void;
  onArrivalNotesChange: (value: string) => void;
  /** Відступ між полями; у формі створення `normal`, на сторінці налаштувань `none`. */
  margin?: 'none' | 'normal';
};

/**
 * Місце й час турніру: адреса, час початку і опис як потрапити.
 * Усе це йде в лист учасникові після схвалення заявки.
 */
export default function TournamentVenueFields({
  address,
  startTime,
  arrivalNotes,
  onAddressChange,
  onStartTimeChange,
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
        helperText="Потрапляє в лист учаснику разом з посиланням на Google Maps"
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
        label="Як потрапити"
        value={arrivalNotes}
        onChange={(e) => onArrivalNotesChange(e.target.value)}
        fullWidth
        multiline
        minRows={2}
        margin={margin}
        helperText="Кожен рядок — окремо. Наприклад: код домофону, поверх, куди йти"
        slotProps={{ htmlInput: { maxLength: TOURNAMENT_VENUE_LIMITS.arrivalNotes } }}
      />
    </Stack>
  );
}
