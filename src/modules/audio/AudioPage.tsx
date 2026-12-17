import { Button, Center, Divider, Group, NumberInput, Paper, Select, Stack, Text, Title, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowRight, IconHelp, IconMusic } from '@tabler/icons-react';
import { useState } from 'react';
import { ProgressTracker } from '../../components/ProgressTracker';
import { audioToolkitOperations } from '../../constants/mediaOptions';
import { useMediaJobRunner } from '../../hooks/useMediaJobRunner';
import { MediaFile, useMediaSelection } from '../../hooks/useMediaSelection';
import { buildAudioArgs } from '../../services/audioToolkitServices';
import { buildLabelName } from '../../utils/buildLabelName';
import { getOutputFileName } from '../../utils/getOutputFileName';

export function AudioPage() {
    const { mediaFiles, selectFiles } = useMediaSelection();
    const {
        isProcessing, progress, eta, runBatchJob, totalJobs, completedJobs, progressPercent
    } = useMediaJobRunner();

    const [operation, setOperation] = useState<typeof audioToolkitOperations[number]['value']>('extract');
    const [volumeMultiplier, setVolumeMultiplier] = useState<number | ''>(1.0);

    async function handleSelectInputFile() {
        const selected = await selectFiles({ mediaTypes: ['audio', 'video'], selectMultiple: true });
        if (!selected) return;

        if (selected && selected.length === 1) {
            const isAudioFile = (selected[0].inputFileType === 'audio');
            // Reset operation to a safe default if the current operation is invalid for the new file type
            if (isAudioFile) {
                setOperation('boost-shrink'); // Audio only supports boost-shrink now
            } else {
                setOperation('extract'); // Default for video files
            }
        } else {
            // For multiple files we can only choose options boost-shrink or mute
            setOperation('boost-shrink');
        }
    }

    type AudioOperationOption = {
        label: string;
        value: string;
    };

    function getAvailableAudioOperations(
        mediaFiles: MediaFile[] | null,
        operations: AudioOperationOption[]
    ): AudioOperationOption[] {
        if (!mediaFiles || mediaFiles.length === 0) {
            return operations;
        }

        if (mediaFiles.length === 1) {
            return mediaFiles[0].inputFileType === 'audio'
                ? operations.filter((op) => op.value === 'boost-shrink')
                : operations;
        }

        return operations.filter((op) => op.value !== 'extract');
    }

    async function handleAudioOperation() {
        if (!mediaFiles || mediaFiles.length === 0) {
            notifications.show({
                title: 'Error',
                message: 'Please select a media file first.',
                color: 'red',
            });
            return;
        }

        let suffix = 'processed';
        if (operation === 'extract') {
            suffix = 'extracted';
        } else if (operation === 'boost-shrink') {
            suffix = Number(volumeMultiplier) > 1 ? 'volBoosted' : 'volReduced';
        } else if (operation === 'mute') {
            suffix = 'muted';
        }

        await runBatchJob({
            // Skip audio files when muting so standalone audio tracks don't fail the batch
            files: operation === 'mute' ? mediaFiles.filter(m => m.inputFileType !== 'audio') : mediaFiles,
            suffix,
            sidecarPath: 'binaries/mediaProcessor',
            successMessage: 'Audio operation completed successfully!',
            buildArgs: async ({ inputPath, file }) => {
                const isAudioFile = file.inputFileType === 'audio';
                const targetExt = operation === 'extract' ? 'm4a' : file.fileExt;

                const resolvedOutputPath = await getOutputFileName({
                    inputPath,
                    suffix: `_${suffix}`,
                    targetExt,
                });

                console.log('Output path - ', resolvedOutputPath);

                const args = buildAudioArgs({
                    inputPath,
                    outputPath: resolvedOutputPath,
                    operation: operation as 'extract' | 'boost-shrink' | 'mute',
                    volumeMultiplier: volumeMultiplier === '' ? 1.0 : volumeMultiplier,
                    isAudioFile,
                });

                console.log('Built audio arguments - ', args);
                return args;
            },
        });
    }

    return (
        <Stack p="lg" gap="md">
            <Center><Title order={2}>Audio Toolkit</Title></Center>

            {/* 3-Step Pipeline Flow */}
            <Paper withBorder p="md" radius="md" mb="xl">
                <Group align="flex-end" gap="md">
                    <Stack gap={4}>
                        <Text size="sm" fw={500}>Input File</Text>
                        <Button
                            variant="default"
                            onClick={handleSelectInputFile}
                            w={200}
                            rightSection={<IconMusic size={16} />}
                        >
                            {buildLabelName(mediaFiles)}
                        </Button>
                    </Stack>
                    <IconArrowRight size={22} style={{ marginBottom: 10 }} />
                    <Select
                        label="Operation"
                        w={140}
                        data={getAvailableAudioOperations(mediaFiles, audioToolkitOperations)}
                        value={operation}
                        onChange={(val) => val && setOperation(val as any)}
                    />
                    {operation === 'boost-shrink' && <>
                        <IconArrowRight size={22} style={{ marginBottom: 10 }} />
                        <NumberInput
                            label={
                                <Tooltip
                                    label="Enter a multiplier to adjust volume: values > 1 boost audio (e.g., 2 or 2.5), fractions between 0 and 1 reduce audio (e.g., 0.5 to halve)."
                                    multiline
                                    w={260}
                                    withArrow
                                >
                                    <Group gap='xs'>
                                        <Text>Adjust Audio</Text>
                                        <IconHelp
                                            size={16}
                                            style={{ cursor: 'help', color: 'var(--mantine-color-dimmed)' }}
                                        />
                                    </Group>
                                </Tooltip>
                            }
                            decimalScale={1}
                            max={5}
                            min={0}
                            value={volumeMultiplier}
                            onChange={(val) => setVolumeMultiplier(val as number | '')}
                        />
                    </>}
                </Group>
            </Paper>

            <Divider my="sm" />

            {/* Action & Progress */}
            <Button
                w={180}
                color="blue"
                onClick={handleAudioOperation}
                disabled={!mediaFiles || isProcessing}
            >
                {isProcessing ? 'Processing...' : 'Run Operation'}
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