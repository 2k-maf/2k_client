import * as React from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import Cropper from 'react-easy-crop';
import type { Area, Point } from 'react-easy-crop';
import VisuallyHiddenInput from './VisuallyHiddenInput';
import { cropImageToDataUrl } from '../utils/avatarCrop';
import { IMAGE_ACCEPT, imageRejectedMessage, MAX_AVATAR_SOURCE_BYTES, readImageFile } from '../utils/imageFile';
import { brandColors, fg } from '../theme/brand';

type AvatarCropDialogProps = {
  open: boolean;
  onClose: () => void;
  /**
   * Зберігає вже обрізаний квадрат. `true` — успіх, діалог закривається;
   * `false` — помилку вже показано, діалог лишається відкритим для повтору.
   */
  onSave: (dataUrl: string) => Promise<boolean>;
  title?: string;
  saveLabel?: string;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const CROP_STAGE_HEIGHT = 300;

/**
 * Діалог аватарки: перетягнути файл у зону або обрати його, виставити кадр
 * (перетягування, масштаб колесом, пальцями чи повзунком) і зберегти квадрат.
 */
export default function AvatarCropDialog({
  open,
  onClose,
  onSave,
  title = 'Аватарка',
  saveLabel = 'Зберегти',
}: AvatarCropDialogProps) {
  const [source, setSource] = React.useState<string | null>(null);
  const [crop, setCrop] = React.useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(MIN_ZOOM);
  const [area, setArea] = React.useState<Area | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  // Щоразу, коли діалог відкривають, починаємо з порожнього вибору.
  React.useEffect(() => {
    if (!open) return;
    setSource(null);
    setCrop({ x: 0, y: 0 });
    setZoom(MIN_ZOOM);
    setArea(null);
    setDragging(false);
    setSaving(false);
    setError('');
  }, [open]);

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = await readImageFile(file, MAX_AVATAR_SOURCE_BYTES);
      if (!result.ok) {
        setError(imageRejectedMessage(result.reason, MAX_AVATAR_SOURCE_BYTES));
        return;
      }
      setSource(result.dataUrl);
      setCrop({ x: 0, y: 0 });
      setZoom(MIN_ZOOM);
      setArea(null);
      setError('');
    } catch {
      setError('Не вдалося прочитати файл');
    }
  };

  const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    // Скидаємо вибір: інакше повторний вибір того самого файлу не спрацює.
    input.value = '';
    void loadFile(file);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void loadFile(event.dataTransfer.files?.[0]);
  };

  const handleSave = async () => {
    if (!source || !area) return;
    setSaving(true);
    setError('');
    try {
      const dataUrl = await cropImageToDataUrl(source, area);
      if (await onSave(dataUrl)) onClose();
    } catch {
      setError('Не вдалося обробити зображення');
    } finally {
      setSaving(false);
    }
  };

  // Поки йде збереження, діалог не закривається: інакше відповідь сервера нікуди б не потрапила.
  const handleClose = () => {
    if (!saving) onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {source ? (
            <>
              <Box
                sx={{
                  position: 'relative',
                  height: CROP_STAGE_HEIGHT,
                  borderRadius: 2,
                  overflow: 'hidden',
                  bgcolor: 'common.black',
                }}
              >
                <Cropper
                  image={source}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  minZoom={MIN_ZOOM}
                  maxZoom={MAX_ZOOM}
                  cropShape="round"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, pixels) => setArea(pixels)}
                />
              </Box>
              <Slider
                value={zoom}
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                onChange={(_, value) => setZoom(value as number)}
                aria-label="Масштаб"
                disabled={saving}
              />
              <Typography variant="caption" color="text.secondary">
                Перетягніть фото, щоб обрати кадр, і змініть масштаб повзунком чи колесом миші.
              </Typography>
            </>
          ) : (
            <Box
              component="label"
              onDragOver={(event: React.DragEvent) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                minHeight: 200,
                px: 2,
                textAlign: 'center',
                cursor: 'pointer',
                borderRadius: 2,
                border: `2px dashed ${dragging ? brandColors.accent : fg(0.3)}`,
                bgcolor: dragging ? fg(0.06) : 'transparent',
                transition: 'border-color 120ms, background-color 120ms',
              }}
            >
              <CloudUploadIcon sx={{ fontSize: 40, color: dragging ? brandColors.accent : fg(0.6) }} />
              <Typography>Перетягніть фото сюди або натисніть, щоб обрати</Typography>
              <Typography variant="caption" color="text.secondary">
                JPEG або PNG, до 10 МБ
              </Typography>
              <VisuallyHiddenInput type="file" accept={IMAGE_ACCEPT} onChange={handleInput} />
            </Box>
          )}
          {error ? (
            <Typography variant="body2" color="error" role="alert">
              {error}
            </Typography>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
        {source ? (
          <Button component="label" disabled={saving}>
            Інше фото
            <VisuallyHiddenInput type="file" accept={IMAGE_ACCEPT} onChange={handleInput} />
          </Button>
        ) : (
          <span />
        )}
        <Stack direction="row" spacing={1}>
          <Button onClick={handleClose} disabled={saving}>
            Скасувати
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleSave()}
            disabled={!source || !area || saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {saveLabel}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
