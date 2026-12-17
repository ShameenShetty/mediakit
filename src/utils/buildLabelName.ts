import { MediaFile } from '../hooks/useMediaSelection';

export const buildLabelName = (mediaFiles: MediaFile[] | null) => {
    if (!mediaFiles || mediaFiles.length === 0) return 'Choose file...'

    return (mediaFiles.length === 1) ? mediaFiles[0].fileName : `${mediaFiles.length} files`
}