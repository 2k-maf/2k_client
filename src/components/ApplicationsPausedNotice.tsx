import * as React from 'react';
import Typography from '@mui/material/Typography';

/** Текст статусу для вкладок заявок: видно і гравцям, і клубу. */
export const APPLICATIONS_PAUSED_LABEL = 'Прийом заявок призупинено';

/** Рядок статусу набору над списком заявок. Показується, коли клуб призупинив прийом. */
export default function ApplicationsPausedNotice() {
  return (
    <Typography variant="body2" fontWeight={700} color="warning.main" role="status">
      {APPLICATIONS_PAUSED_LABEL}
    </Typography>
  );
}
