import * as React from 'react';
import Button from '@mui/material/Button';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { useAvatarUpload } from '../hooks/useAvatarUpload';
import AvatarCropDialog from './AvatarCropDialog';

type AvatarUploadButtonProps = {
  isClub: boolean;
  onUploaded?: () => void;
};

/**
 * Кнопка зміни аватарки (або логотипа клубу) в профілі.
 * Відкриває той самий діалог, що й подача заявки: файл, кроп, масштаб.
 */
export default function AvatarUploadButton({ isClub, onUploaded }: AvatarUploadButtonProps) {
  const uploadAvatar = useAvatarUpload(isClub);
  const [open, setOpen] = React.useState(false);

  const save = async (image: string) => {
    if (!(await uploadAvatar(image))) return false;
    onUploaded?.();
    return true;
  };

  return (
    <>
      <Button variant="outlined" startIcon={<CloudUploadIcon />} onClick={() => setOpen(true)}>
        Завантажити
      </Button>
      <AvatarCropDialog
        open={open}
        onClose={() => setOpen(false)}
        onSave={save}
        title={isClub ? 'Логотип клубу' : 'Аватарка'}
      />
    </>
  );
}
