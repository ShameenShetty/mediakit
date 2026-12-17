import {
    Button,
    Group,
    Paper,
    Select,
    Stack,
    Text,
    TextInput,
    Title
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowRight, IconPhoto, IconPlayerPlay } from '@tabler/icons-react';
import { basename } from '@tauri-apps/api/path';
import { open } from '@tauri-apps/plugin-dialog';
import { useState } from 'react';
import { ProgressTracker } from '../../components/ProgressTracker';
import { useMediaJobRunner } from '../../hooks/useMediaJobRunner';
import { useMediaSelection } from '../../hooks/useMediaSelection';
import { buildThumbnailArgs } from '../../services/thumbnailServices';
import { buildLabelName } from '../../utils/buildLabelName';
import { getOutputFileName } from '../../utils/getOutputFileName';

const thumbnailOperations = [
    { value: 'get-thumbnail', label: 'Get Thumbnail (Extract)' },
    { value: 'set-thumbnail', label: 'Set Thumbnail (Embed)' },
];

export function ThumbnailPage() {
    const { mediaFiles, selectFiles } = useMediaSelection();
    const {
        isProcessing, progress, eta, runBatchJob, totalJobs, completedJobs, progressPercent
    } = useMediaJobRunner();

    const [operation, setOperation] = useState<string>('get-thumbnail');

    // Conditional state parameters
    const [timestamp, setTimestamp] = useState<string>('00:00:01'); // For video frame extraction
    const [imagePath, setImagePath] = useState<string>(''); // For setting thumbnail/artwork
    const [imageFileName, setImageFileName] = useState<string>('');

    const handleSelectInputFile = async () => {
        const selected = await selectFiles({ mediaTypes: ['audio', 'video'], selectMultiple: true });
        if (!selected) return;

        // For multiple files we can only choose the set-thumbnail operation
        if (selected.length > 1) setOperation('set-thumbnail');
    };

    const handleSelectImageFile = async () => {
        const selected = await open({
            multiple: false,
            filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png',] }]
        });

        if (selected && typeof selected === 'string') {
            setImagePath(selected);
            const name = await basename(selected);
            setImageFileName(name);
        }
    };

    const handleRunOperation = async () => {
        if (!mediaFiles?.length) {
            notifications.show({
                title: 'Error',
                message: 'Please select an input file first.',
                color: 'red',
            });
            return;
        }

        const effectiveOperation: 'get-thumbnail' | 'set-thumbnail' =
            mediaFiles.length > 1 ? 'set-thumbnail' : (operation as 'get-thumbnail' | 'set-thumbnail');

        if (effectiveOperation === 'set-thumbnail' && !imagePath) {
            notifications.show({
                title: 'Error',
                message: 'Please select a cover image to embed.',
                color: 'red',
            });
            return;
        }

        const suffix = effectiveOperation === 'get-thumbnail' ? 'cover' : 'embedded';

        await runBatchJob({
            files: mediaFiles,
            suffix,
            sidecarPath: 'binaries/mediaProcessor',
            successMessage:
                effectiveOperation === 'get-thumbnail'
                    ? 'Thumbnail extracted successfully!'
                    : 'Thumbnail embedded successfully!',
            buildArgs: async ({ inputPath, file }) => {
                const isAudioFile = file.inputFileType === 'audio';
                const targetExt = effectiveOperation === 'get-thumbnail' ? 'jpg' : file.fileExt;
                const fileSuffix = effectiveOperation === 'get-thumbnail' ? 'cover' : 'embedded';

                const resolvedOutputPath = await getOutputFileName({
                    inputPath,
                    suffix: `_${fileSuffix}`,
                    targetExt,
                });

                return buildThumbnailArgs({
                    inputPath,
                    outputPath: resolvedOutputPath,
                    operation: effectiveOperation,
                    timestamp,
                    imagePath,
                    isAudioFile,
                });
            },
        });
    };
    ;

    return (
        <Stack p="lg" gap="md">
            <Title order={2} mb='xl'>Thumbnail & Artwork Toolkit</Title>

            {/* Pipeline Layout */}
            <Paper withBorder p='md' radius='md' mb='xl'>
                <Group align='center' grow preventGrowOverflow={false} wrap='nowrap'>

                    {/* Input File Selector */}
                    <Stack gap='4'>
                        <Text size='sm' fw={500}>Input File</Text>
                        <Button
                            variant='default'
                            onClick={handleSelectInputFile}
                            w={180}
                            rightSection={<IconPhoto size={16} />}
                        >

                            {buildLabelName(mediaFiles)}
                        </Button>
                    </Stack>

                    <IconArrowRight size={20} style={{ minWidth: 20, color: 'var(--mantine-color-dimmed)' }} />

                    {/* Operation Selector */}
                    <Stack gap='4'>
                        <Text size='sm' fw={500}>Operation</Text>
                        <Select
                            value={operation}
                            onChange={(val) => val && setOperation(val)}

                            // For multiple files we can only choose the set-thumbnail operation
                            data={(mediaFiles === null || mediaFiles?.length === 1) ?
                                thumbnailOperations :
                                thumbnailOperations.filter(t => t.value === 'set-thumbnail')}
                        />
                    </Stack>

                    <IconArrowRight size={20} style={{ minWidth: 20, color: 'var(--mantine-color-dimmed)' }} />

                    {/* Conditional Parameter Selector */}
                    <Stack gap='4'>
                        <Text size='sm' fw={500}>
                            {operation === 'get-thumbnail' ? 'Timestamp (Video)' : 'Cover Image'}
                        </Text>
                        {operation === 'get-thumbnail' ? (
                            <TextInput
                                value={timestamp}
                                onChange={(e) => setTimestamp(e.currentTarget.value)}
                                placeholder='00:00:01'
                            // disabled={inputFileType === 'audio'} // Audio files don't need timestamp scraping
                            />
                        ) : (
                            <Button
                                variant='default'
                                onClick={handleSelectImageFile}
                                fullWidth
                                styles={{ root: { justifyContent: 'space-between' } }}
                                w={180}
                            >
                                <Text truncate>{imageFileName || 'Select image...'}</Text>
                                <IconPhoto size={16} />
                            </Button>
                        )}
                    </Stack>

                </Group>
            </Paper>

            {/* Action & Progress */}
            <Button
                w={180}
                leftSection={<IconPlayerPlay size={16} />}
                onClick={handleRunOperation}
                disabled={!mediaFiles || (operation === 'set-thumbnail' && !imagePath)}
                loading={isProcessing}
            >
                Run Operation
            </Button>

            <ProgressTracker
                isProcessing={isProcessing}
                progress={progress}
                eta={eta}
                totalJobs={totalJobs}
                completedJobs={completedJobs}
                progressPercent={progressPercent}
            />
        </Stack>
    );
}