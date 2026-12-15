import { useCallback, useState } from 'react';
import { basename, extname } from '@tauri-apps/api/path';
import { notifications } from '@mantine/notifications';
import { MediaType, selectInputFile } from '../utils/selectInputFile';
import { inputFileTypes } from '../constants/mediaOptions';
import { checkWebmType } from '../utils/checkWebmType';
import { getInputFileType } from '../utils/getInputFileType';

export interface MediaSelectionProps {
    mediaTypes?: MediaType[];
    selectDir?: boolean;
    selectMultiple?: boolean;
}

export const useMediaSelection = () => {
    const [inputPath, setInputPath] = useState<string | null>(null);
    const [fileName, setFileName] = useState<string>('');
    const [fileExt, setFileExt] = useState<string>('');
    const [inputFileType, setInputFileType] = useState<inputFileTypes>('audio');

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

        if (selected && typeof selected === 'string') {
            const name = await basename(selected);
            const ext = (await extname(selected)).toLowerCase();

            const fileType =
                ext === 'webm' ? await checkWebmType(selected) : getInputFileType(ext);

            if (fileType === -1) {
                notifications.show({
                    title: 'Invalid WebM File',
                    message: `"${name}" is corrupted or not a valid WebM audio/video file.`,
                    color: 'red',
                });
                return null;
            }

            setInputPath(selected);
            setFileName(name);
            setFileExt(ext);
            setInputFileType(fileType);

            return { path: selected, fileName: name, fileExt: ext, inputFileType: fileType };
        }

        return null;
    }, []);

    return {
        inputPath,
        fileName,
        fileExt,
        inputFileType,
        selectFiles,
    };
};