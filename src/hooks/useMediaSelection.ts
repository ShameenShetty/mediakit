import { notifications } from '@mantine/notifications';
import { basename, extname } from '@tauri-apps/api/path';
import { useCallback, useState } from 'react';
import { inputFileTypes } from '../constants/mediaOptions';
import { checkWebmType } from '../utils/checkWebmType';
import { getInputFileType } from '../utils/getInputFileType';
import { MediaType, selectInputFile } from '../utils/selectInputFile';

export interface MediaSelectionProps {
    mediaTypes?: MediaType[];
    selectDir?: boolean;
    selectMultiple?: boolean;
}

export interface MediaFile {
    inputPath: string
    fileName: string
    fileExt: string
    inputFileType: inputFileTypes
}

export const useMediaSelection = () => {
    const [mediaFiles, setMediaFiles] = useState<MediaFile[] | null>(null);

    const buildMediaFile = useCallback(async (inputPath: string): Promise<MediaFile | null> => {
        const name = await basename(inputPath);
        const ext = (await extname(inputPath)).toLowerCase();

        const fileType =
            ext === 'webm' ? await checkWebmType(inputPath) : getInputFileType(ext);

        if (fileType === -1) {
            notifications.show({
                title: 'Invalid WebM File',
                message: `"${name}" is corrupted or not a valid WebM audio/video file.`,
                color: 'red',
            });
            return null;
        }

        const media: MediaFile = {
            inputPath: inputPath,
            fileName: name,
            fileExt: ext,
            inputFileType: fileType
        };

        return media;
    }, [])

    const selectFiles = useCallback(async ({
        mediaTypes,
        selectDir = false,
        selectMultiple = false,
    }: MediaSelectionProps = {}) => {
        const selected = await selectInputFile({
            mediaType: mediaTypes,
            selectDirectory: selectDir,
            selectMultiple,
        });

        if (selected) {
            let mediaArray: MediaFile[] = [];

            if (Array.isArray(selected)) {
                for (const inputPath of selected) {
                    const media = await buildMediaFile(inputPath);
                    if (media) {
                        mediaArray.push(media);
                    }
                };
            } else {
                const media = await buildMediaFile(selected);
                if (media) {
                    mediaArray.push(media);
                }
            }

            if (mediaArray.length > 0) {
                setMediaFiles(mediaArray);
                return mediaArray;
            } else {
                setMediaFiles(null);
                return null;
            }
        }

        return null;
    }, [buildMediaFile]);

    return {
        mediaFiles,
        selectFiles,
    };
};