import * as React from 'react';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import DirectionsWalkOutlinedIcon from '@mui/icons-material/DirectionsWalkOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import { formatEntryFee } from '../utils/tournamentVenue';

type TournamentDetailsCardProps = {
  description: string;
  address: string;
  /** Посилання на пошук адреси на карті (Ванкувер); API будує його автоматично. */
  mapsUrl: string;
  startTime: string;
  entryFee: number | null;
  arrivalNotes: string;
};

/** Рядок із іконкою: іконка не стискається, текст переноситься. */
function DetailRow({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Stack direction="row" alignItems="flex-start" gap={1}>
      <Stack component="span" sx={{ color: 'text.secondary', flexShrink: 0, pt: '1px' }}>
        {icon}
      </Stack>
      <Typography component="div" variant="body2" sx={{ minWidth: 0, lineHeight: 1.55 }}>
        {children}
      </Typography>
    </Stack>
  );
}

/**
 * Картка «Про турнір»: опис і факти з іконками (адреса з посиланням на карту, початок, вхід, як потрапити).
 * Текст «як потрапити» показується як написав клуб, з переносами рядків, емодзі лишаються в самому тексті.
 * Порожні поля не показуються; якщо немає нічого, картки немає.
 */
export default function TournamentDetailsCard({
  description,
  address,
  mapsUrl,
  startTime,
  entryFee,
  arrivalNotes,
}: TournamentDetailsCardProps) {
  const text = description.trim();
  const place = address.trim();
  const notes = arrivalNotes.trim();
  const fee = formatEntryFee(entryFee);
  const hasFacts = Boolean(place || startTime || fee || notes);
  if (!text && !hasFacts) return null;

  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
        Про турнір
      </Typography>
      {text ? (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
          {text}
        </Typography>
      ) : null}
      {hasFacts ? (
        <Stack spacing={0.75} sx={{ mt: text ? 1.25 : 0 }}>
          {place ? (
            <DetailRow icon={<LocationOnOutlinedIcon fontSize="small" />}>
              {mapsUrl ? (
                <Link href={mapsUrl} target="_blank" rel="noopener noreferrer" underline="always">
                  {place}
                </Link>
              ) : (
                place
              )}
            </DetailRow>
          ) : null}
          {startTime ? (
            <DetailRow icon={<AccessTimeOutlinedIcon fontSize="small" />}>Початок о {startTime}</DetailRow>
          ) : null}
          {fee ? <DetailRow icon={<PaymentsOutlinedIcon fontSize="small" />}>Вхід: {fee}</DetailRow> : null}
          {notes ? (
            <DetailRow icon={<DirectionsWalkOutlinedIcon fontSize="small" />}>
              <span style={{ whiteSpace: 'pre-line' }}>{notes}</span>
            </DetailRow>
          ) : null}
        </Stack>
      ) : null}
    </Paper>
  );
}
