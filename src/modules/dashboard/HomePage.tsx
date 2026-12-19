import {
    ActionIcon,
    Button,
    Center,
    Divider,
    Group,
    Select,
    Stack,
    Text,
    Title,
    Tooltip
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconHelp } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { MediaPipelineRow, PipelineGroupConfig } from '../../components/MediaPipelineRow';
import { ProgressTracker } from '../../components/ProgressTracker';
import { encodingEffort, inputFileTypes, outputQualityOptions } from '../../constants/mediaOptions';
import { useMediaJobRunner } from '../../hooks/useMediaJobRunner';
import { MediaFile, useMediaSelection } from '../../hooks/useMediaSelection';
import { buildImageArgs } from '../../services/imageProcessorServices';
import { buildMediaArgs } from '../../services/mediaProcessorServices';
import { getOutputFileName } from '../../utils/getOutputFileName';


export default function HomePage() {
    const { mediaFiles, selectFiles } = useMediaSelection();
    const {
        isProcessing, progress, eta, runBatchJob, totalJobs, completedJobs, progressPercent
    } = useMediaJobRunner();

    const [groupConfigs, setGroupConfigs] = useState<Record<inputFileTypes, PipelineGroupConfig>>({
        video: { operation: 'convert', outputFormat: 'mp4', compressionMode: 'balanced' },
        audio: { operation: 'convert', outputFormat: 'mp3', compressionMode: 'balanced' },
        image: { operation: 'convert', outputFormat: 'jpg', compressionMode: 'balanced' },
    });


    type GroupedMedia = {
        count: number;
        files: MediaFile[];
    };
    const groupedMediaFiles = useMemo(() => {
        const grouped: Partial<Record<inputFileTypes, GroupedMedia>> = {};

        for (const file of mediaFiles ?? []) {
            const current = grouped[file.inputFileType] ?? { count: 0, files: [] };

            current.count += 1;
            current.files.push(file);

            grouped[file.inputFileType] = current;
        }

        return grouped;
    }, [mediaFiles]);

    const TYPE_TITLES: Record<inputFileTypes, string> = {
        video: 'Video Files',
        audio: 'Audio Files',
        image: 'Image Files',
    };

    const activeTypes = (Object.keys(groupedMediaFiles) as inputFileTypes[]).filter(
        (type) => (groupedMediaFiles[type]?.count ?? 0) > 0
    );

    const [operation, setOperation] = useState<string>('convert');
    const [outputFormat, setOutputFormat] = useState<string>('mp4');
    const [compressionMode, setCompressionMode] = useState<string>('balanced');

    const defaultConfig: PipelineGroupConfig = {
        operation,
        outputFormat,
        compressionMode,
    };

    // Advanced settings state
    const [preset, setPreset] = useState<string>('medium');
    const [crf, setCrf] = useState('23');

    async function handleSelectInputFile() {
        await selectFiles({ mediaTypes: ['all'], selectMultiple: true });
    }

    async function handleRun() {
        if (!mediaFiles || mediaFiles.length === 0 || activeTypes.length === 0) {
            notifications.show({
                title: 'Error',
                message: 'Please select an input file first.',
                color: 'red',
            });
            return;
        }

        for (const type of activeTypes) {
            const group = groupedMediaFiles[type];
            if (!group || group.files.length === 0) continue;

            const { operation, outputFormat, compressionMode } = groupConfigs[type];
            const suffix = operation === 'reencode' ? 'reencoded' : `${operation}ed`;
            const sidecarPath =
                type === 'image' ? 'binaries/imageProcessor' : 'binaries/mediaProcessor';

            await runBatchJob({
                files: group.files,
                suffix,
                sidecarPath,
                successMessage: `${TYPE_TITLES[type]} ${suffix} successfully!`,
                buildArgs: async ({ inputPath, file }) => {
                    const effectiveExt =
                        operation === 'reencode' || operation === 'compress'
                            ? file.fileExt
                            : outputFormat;

                    const resolvedOutputPath = await getOutputFileName({
                        inputPath,
                        suffix: `_${suffix}`,
                        targetExt: effectiveExt,
                    });

                    console.log('output path - ', resolvedOutputPath);

                    if (type === 'image') {
                        const args = buildImageArgs({
                            inputPath,
                            outputPath: resolvedOutputPath,
                            operation,
                            outputFormat: effectiveExt,
                            fileType: type,
                            compressionMode,
                            quality: Number(crf),
                        });
                        console.log('Executing image args:', args);
                        return args;
                    }

                    const args = buildMediaArgs({
                        inputPath,
                        outputPath: resolvedOutputPath,
                        operation,
                        outputFormat: effectiveExt,
                        fileType: type,
                        compressionMode,
                        preset,
                        crf: Number(crf),
                    });
                    console.log('Executing media args:', args);
                    return args;
                },
            });
        }
    }

    return (
        <Stack p='lg' gap='sm'>
            <Center pb={10}><Title order={2}>MediaKit Workspace</Title></Center>

            {/* 3-Step Pipeline Flow */}
            {activeTypes.length <= 1 ? (
                (() => {
                    const singleType = activeTypes[0];
                    const group = singleType ? groupedMediaFiles[singleType] : null;
                    return (
                        <MediaPipelineRow
                            fileType={singleType}
                            files={group?.files ?? null}
                            config={singleType ? groupConfigs[singleType] : defaultConfig}
                            onSelectFiles={handleSelectInputFile}
                            onChangeConfig={(next) => {
                                if (singleType) {
                                    setGroupConfigs((prev) => ({ ...prev, [singleType]: next }));
                                } else {
                                    setOperation(next.operation);
                                    setOutputFormat(next.outputFormat);
                                    setCompressionMode(next.compressionMode);
                                }
                            }}
                        />
                    );
                })()
            ) : (
                activeTypes.map((type) => {
                    const group = groupedMediaFiles[type]!;
                    return (
                        <MediaPipelineRow
                            key={type}
                            title={TYPE_TITLES[type]}
                            fileType={type}
                            files={group.files}
                            config={groupConfigs[type]}
                            onSelectFiles={handleSelectInputFile}
                            onChangeConfig={(next) =>
                                setGroupConfigs((prev) => ({ ...prev, [type]: next }))
                            }
                        />
                    );
                })
            )}

            {/* Encoding Options */}
            <Stack px='md' bg='var(--mantine-color-default-hover)' style={{ borderRadius: 8 }} gap='sm'>
                <Text size='sm' fw={600}>Encoding Options</Text>
                <Group grow>
                    <Select
                        label={
                            <Group gap={6}>
                                <span>Encoding Effort</span>
                                <Tooltip
                                    multiline
                                    w={250}
                                    label={
                                        <Stack gap={4}>
                                            <span>Controls how hard the encoder works to compress the file.</span>
                                            <span>• <b>Faster:</b> Reduces time, larger file.</span>
                                            <span>• <b>Thorough:</b> Smaller file, higher CPU usage.</span>
                                        </Stack>
                                    }
                                >
                                    <ActionIcon size="xs" variant="subtle" color="gray">
                                        <IconHelp size={14} />
                                    </ActionIcon>
                                </Tooltip>
                            </Group>
                        }
                        data={encodingEffort}
                        value={preset}
                        onChange={(val) => val && setPreset(val)}
                    />

                    <Select
                        label={
                            <Group gap={6}>
                                <span>Output Quality</span>
                                <Tooltip
                                    multiline
                                    w={250}
                                    label={
                                        <Stack gap={4}>
                                            <span>Determines visual fidelity and file size.</span>
                                            <span>• <b>Lossless:</b> Maximum detail.</span>
                                            <span>• <b>Balanced:</b> Ideal sweet spot.</span>
                                            <span>• <b>Compressed:</b> Smaller size.</span>
                                        </Stack>
                                    }
                                >
                                    <ActionIcon size="xs" variant="subtle" color="gray">
                                        <IconHelp size={14} />
                                    </ActionIcon>
                                </Tooltip>
                            </Group>
                        }
                        data={outputQualityOptions}
                        value={crf}
                        onChange={(val) => val && setCrf(val)}
                    />
                </Group>
            </Stack>

            <Divider my='sm' />

            {/* Action & Progress */}
            <Group>
                <Button
                    color='blue'
                    onClick={handleRun}
                    disabled={!mediaFiles || isProcessing}
                    loading={isProcessing}
                >
                    {isProcessing ? 'Processing...' : activeTypes.length > 1 ? 'Run All' : 'Run Operation'}
                </Button>
                <Text size='sm' c={progress === 100 ? 'blue' : 'gray'}>
                    {progress === 0 ? '' :
                        progress === 100 ? 'Completed' : `Progress: ${progress.toFixed(2)}% ETA: ${eta}
                    `}
                </Text>
            </Group>

            {(isProcessing || progressPercent > 0 || progress > 0) && (
                <ProgressTracker
                    isProcessing={isProcessing}
                    progress={progress}
                    eta={eta}
                    totalJobs={mediaFiles?.length ?? totalJobs}
                    completedJobs={completedJobs}
                    progressPercent={progressPercent}
                />
            )}
        </Stack>
    );
}