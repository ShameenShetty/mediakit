import { Button, Center, Divider, Group, NumberInput, Paper, Progress, Select, Stack, Text, Title, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowRight, IconHelp, IconMusic } from '@tabler/icons-react';
import { basename, extname } from '@tauri-apps/api/path';
import { useState } from 'react';
import { audioFormats, audioToolkitOperations } from '../../constants/mediaOptions';
import { useMediaJobRunner } from '../../hooks/useMediaJobRunner';
import { buildAudioArgs } from '../../services/audioToolkitServices';
import { getOutputFileName } from '../../utils/getOutputFileName';
import { selectInputFile } from '../../utils/selectInputFile';

export function AudioPage() {
    const [inputPath, setInputPath] = useState<string | null>(null);
    const [fileName, setFileName] = useState<string>('');
    const [fileExt, setFileExt] = useState<string>('');
    const [operation, setOperation] = useState<typeof audioToolkitOperations[number]['value']>('extract');
    const [volumeMultiplier, setVolumeMultiplier] = useState<number | ''>(1.0);
    const [isAudioFile, setIsAudioFile] = useState<boolean>(false);

    const { isProcessing, progress, eta, runSingleJob, resetJobState } = useMediaJobRunner();

    async function handleSelectInputFile() {
        const selected = await selectInputFile({ mediaType: ['audio', 'video'] });

        if (selected && typeof selected === 'string') {
            setInputPath(selected);
            const name = await basename(selected);
            const ext = (await extname(selected)).toLowerCase();

            setFileName(name);
            setFileExt(ext);
            const isAudio = audioFormats.includes(ext);
            setIsAudioFile(isAudio);

            // Reset operation to a safe default if the current operation is invalid for the new file type
            if (isAudio) {
                setOperation('boost-shrink'); // Audio only supports boost-shrink now
            } else {
                setOperation('extract'); // Default for video files
            }
        }
    }

    async function handleAudioOperation() {
        if (!inputPath) {
            notifications.show({ title: 'Error', message: 'Please select a video file first.', color: 'red' });
            return;
        }

        try {
            let suffix = 'processed';
            let targetExt = fileExt;

            if (operation === 'extract') {
                suffix = 'extracted';
                targetExt = 'm4a'; // Extract audio into standard m4a container
            } else if (operation === 'boost-shrink') {
                suffix = Number(volumeMultiplier) > 1 ? 'volBoosted' : 'volReduced';
            } else if (operation === 'mute') {
                suffix = 'muted';
            }

            const outputPath = await getOutputFileName({
                inputPath,
                suffix: `_${suffix}`,
                targetExt,
            });
            console.log('Output path - ', outputPath);

            const args = buildAudioArgs({
                inputPath: inputPath,
                outputPath: outputPath,
                operation: operation as 'extract' | 'boost-shrink' | 'mute',
                volumeMultiplier: volumeMultiplier === '' ? 1.0 : volumeMultiplier,
                isAudioFile: isAudioFile,
            });

            console.log('Built audio arguments - ', args);

            await runSingleJob({
                inputPath,
                args,
                sidecarPath: 'binaries/mediaProcessor',
                successMessage: 'Audio operation completed successfully!'
            });

        } catch (err) {
            resetJobState();
            notifications.show({ title: 'Error', message: String(err), color: 'red' });
        }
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
                            {fileName || 'Choose file...'}
                        </Button>
                    </Stack>
                    <IconArrowRight size={22} style={{ marginBottom: 10 }} />
                    <Select
                        label="Operation"
                        w={140}
                        data={isAudioFile ? audioToolkitOperations
                            .filter(op => op.value === 'boost-shrink') : audioToolkitOperations}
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
            <Group>
                <Button
                    color="blue"
                    onClick={handleAudioOperation}
                    disabled={!inputPath || isProcessing}
                >
                    {isProcessing ? 'Processing...' : 'Run Operation'}
                </Button>
                <Text size="sm" c={progress === 100 ? 'blue' : 'gray'}>
                    {progress === 100 ? 'Completed' : `Progress: ${progress.toFixed(2)}% ETA: ${eta}`}
                </Text>
            </Group>

            {progress > 0 && (
                <Progress
                    h={16}
                    value={progress}
                    striped
                    animated={isProcessing}
                    color={progress === 100 ? 'green' : 'blue'}
                />
            )}
        </Stack>
    );
}