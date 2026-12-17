import { ActionIcon, Alert, Button, Center, Divider, Group, Paper, Select, Stack, Text, Title, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconArrowRight, IconAspectRatio, IconHelp } from '@tabler/icons-react';
import { invoke } from '@tauri-apps/api/core';
import { useEffect, useState } from 'react';
import { ProgressTracker } from '../../components/ProgressTracker';
import { scaleOptions, upscaleQualityOptions } from '../../constants/mediaOptions';
import { useMediaJobRunner } from '../../hooks/useMediaJobRunner';
import { useMediaSelection } from '../../hooks/useMediaSelection';
import { buildUpscaleArgs } from '../../services/upscaleServices';
import { buildLabelName } from '../../utils/buildLabelName';

export function UpscalePage() {
    const { mediaFiles, selectFiles } = useMediaSelection();
    const {
        isProcessing, progress, eta, runBatchJob, totalJobs, completedJobs, progressPercent
    } = useMediaJobRunner();

    const [scale, setScale] = useState<typeof scaleOptions[number]['value']>('2560:1440');
    const [qv, setQv] = useState<number>(50);
    const [encoder, setEncoder] = useState<string | null>(null);

    useEffect(() => {
        const getBestEncoder = async () => {
            const encoder = await invoke<string>('select_best_encoder').
                catch((err) => console.error('Error getting GPU info: ', err));

            console.log('Best GPU encoder is - ', encoder)
            setEncoder(encoder || '');
        }

        getBestEncoder();
    }, []);

    const handleSelectInputFile = async () => {
        await selectFiles({ mediaTypes: ['video'], selectMultiple: true })
    }

    async function handleUpscale() {
        if (!mediaFiles) {
            notifications.show({ title: 'Error', message: 'Please select an video file first.', color: 'red' });
            return;
        }

        runBatchJob({
            files: mediaFiles,
            suffix: '_upscaled',
            buildArgs: ({ inputPath, outputPath }) => buildUpscaleArgs({
                inputPath: inputPath,
                outputPath: outputPath,
                scale: scale || '',
                qv: qv.toString(),
                gpuEncoder: encoder || 'libx265',
            }),
            sidecarPath: 'binaries/mediaProcessor',
            successMessage: 'Upscale completed successfully!'
        });
    }

    return (
        <Stack p="lg" gap="md">
            <Center><Title order={2}>Upscale Video</Title></Center>

            <Paper withBorder p='md' radius='md' mb='xl'>
                <Group align="flex-end" gap="md">
                    <Stack gap={4}>
                        <Text size="sm" fw={500}>Input File</Text>
                        <Button
                            variant="default"
                            onClick={handleSelectInputFile}
                            w={250}
                            rightSection={<IconAspectRatio size={16} />}
                        >
                            {buildLabelName(mediaFiles)}
                        </Button>
                    </Stack>
                    <IconArrowRight size={22} style={{ marginBottom: 10 }} />

                    {/* Scale select */}
                    <Select
                        label='Scale' placeholder='Choose resolution'
                        w={170} data={scaleOptions}
                        value={scale}
                        onChange={(val) => {
                            if (val) {
                                setScale(val as typeof scale);
                            }
                        }}
                    />
                    <IconArrowRight size={22} style={{ marginBottom: 10 }} />
                    {/* Upscale button */}
                    <Stack gap="4">
                        <Tooltip
                            multiline
                            w={280}
                            withArrow
                            position="top"
                            label="Upscales videos using native GPU hardware acceleration: VideoToolbox (macOS), NVENC/AMF/QSV (Windows), or VAAPI/NVENC (Linux)."
                        >
                            <IconHelp
                                size={16}
                                style={{ cursor: 'help', color: 'var(--mantine-color-dimmed)' }}
                            />
                        </Tooltip>
                        <Button onClick={handleUpscale}>
                            Upscale
                        </Button>
                    </Stack>
                </Group>
                {encoder === 'libx265' && (
                    <Alert
                        variant="light"
                        color="red"
                        title="Software Encoding Fallback"
                        icon={<IconAlertTriangle size={18} />}
                    >
                        No supported hardware encoder (NVIDIA, AMD, Intel, or Apple Silicon) was detected. Falling back to CPU encoding (libx265), which will be significantly slower.
                    </Alert>
                )}
            </Paper>

            <Select
                w={280}
                label={
                    <Group gap={6}>
                        <span>Upscale Output Quality</span>
                        <Tooltip
                            multiline
                            w={250}
                            label={
                                <Stack gap={4}>
                                    <span>Controls upscale output quality and compression.</span>
                                    <span>• <b>Maximum Quality:</b> Sharper details, larger file.</span>
                                    <span>• <b>Balanced:</b> Ideal default sweet spot.</span>
                                    <span>• <b>Compressed / Max:</b> Smaller file size.</span>
                                </Stack>
                            }
                        >
                            <ActionIcon size="xs" variant="subtle" color="gray">
                                <IconHelp size={14} />
                            </ActionIcon>
                        </Tooltip>
                    </Group>
                }
                data={upscaleQualityOptions}
                value={qv.toString()}
                onChange={(val) => val && setQv(Number(val))}
            />

            <Divider my="sm" />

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