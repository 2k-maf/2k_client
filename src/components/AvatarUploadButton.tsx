import * as React from 'react';
import Button from '@mui/material/Button';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { useAvatarUpload } from '../hooks/useAvatarUpload';
import { IMAGE_ACCEPT, imageRejectedMessage, MAX_AVATAR_BYTES, readImageFile } from '../utils/imageFile';
import { notify } from './feedback/feedback';
import VisuallyHiddenInput from './VisuallyHiddenInput';

type AvatarUploadButtonProps = {
  isClub: boolean;
  onUploaded?: () => void;
};

export default function AvatarUploadButton({ isClub, onUploaded }: AvatarUploadButtonProps) {
  const uploadAvatar = useAvatarUpload(isClub);

  const handleUploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    // Скидаємо вибір: інакше повторний вибір того самого файлу після помилки не спрацює.
    input.value = '';
    if (!file) return;
    try {
      const result = await readImageFile(file, MAX_AVATAR_BYTES);
      if (!result.ok) {
        notify.error(imageRejectedMessage(result.reason, MAX_AVATAR_BYTES));
        return;
      }
      if (await uploadAvatar(result.dataUrl)) onUploaded?.();
    } catch {
      notify.error('Помилка при завантаженні');
    }
  };

  return (
    <Button component="label" variant="outlined" startIcon={<CloudUploadIcon />}>
      Завантажити
      <VisuallyHiddenInput type="file" accept={IMAGE_ACCEPT} onChange={handleUploadAvatar} />
    </Button>
  );
}
