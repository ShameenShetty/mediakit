import { Button, Group, Paper, Select, Stack, Text, Tooltip } from '@mantine/core';
import { IconArrowRight, IconFileMusic, IconHelp } from '@tabler/icons-react';
import { audioFormats, compressionPresets, homeOperations, imageFormats, videoFormats } from '../constants/mediaOptions';
import { MediaFile } from '../hooks/useMediaSelection';
import { inputFileTypes } from '../constants/mediaOptions';
import { buildLabelName } from '../utils/buildLabelName';

export interface PipelineGroupConfig {
    operation: string;
    outputFormat: string;
    compressionMode: string;
}

interface MediaPipelineRowProps {
    title?: string;
    fileType?: inputFileTypes;
    files: MediaFile[] | null;
    config: PipelineGroupConfig;
    onSelectFiles: () => void;
    onChangeConfig: (next: PipelineGroupConfig) => void;
}

function getDefaultFormat(type: inputFileTypes | undefined, firstExt?: string): string {
    if (type === 'audio') return firstExt === 'mp3' ? 'm4a' : 'mp3';
    if (type === 'video') return firstExt === 'mp4' ? 'mkv' : 'mp4';
    if (type === 'image') return firstExt === 'jpg' ? 'png' : 'jpg';
    return 'mp4';
}

function getFormatOptions(type: inputFileTypes | undefined, files: MediaFile[] | null): string[] {
    const pool =
        type === 'audio'
            ? audioFormats
            : type === 'image'
                ? imageFormats
                : videoFormats;

    // For a single file, hide its own extension so convert doesn't target the same format
    if (files && files.length === 1) {
        return pool.filter((fmt) => fmt !== files[0].fileExt);
    }

    return pool;
}

export const MediaPipelineRow = ({
    title,
    fileType,
    files,
    config,
    onSelectFiles,
    onChangeConfig,
}: MediaPipelineRowProps) => {
    const { operation, outputFormat, compressionMode } = config;
    const firstFile = files?.[0];

    const availableOperations =
        fileType === 'image'
            ? homeOperations.filter((op) => op.value !== 'reencode')
            : homeOperations;

    return (
        <Paper withBorder p="md" radius="md" mb="xs">
            {title && (
                <Text fw={600} mb="sm">
                    {title}
                </Text>
            )}

            <Group align="flex-end" gap="md">
                <Stack gap={4}>
                    <Text size="sm" fw={500}>
                        Input File
                    </Text>
                    <Button
                        variant="default"
                        onClick={onSelectFiles}
                        fullWidth
                        w={220}
                        rightSection={<IconFileMusic size={16} />}
                    >
                        {buildLabelName(files)}
                    </Button>
                </Stack>

                <IconArrowRight size={22} style={{ marginBottom: 10 }} />

                <Select
                    label={
                        <Group gap="4">
                            <Text>Operation</Text>
                            <Tooltip
                                multiline
                                w={260}
                                withArrow
                                position="top"
                                label={
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <div>
                                            • <b>Convert</b>: Transcodes audio and video streams into your chosen target format.
                                        </div>
                                        <div>
                                            • <b>Re-Encode</b>: Re-compresses video and audio streams using standard codecs (H.264/AAC) while maintaining container compatibility.
                                        </div>
                                        <div>
                                            • <b>Compress</b>: Lowers bitrate to reduce file size.
                                        </div>
                                    </div>
                                }
                            >
                                <IconHelp
                                    size={16}
                                    style={{ cursor: 'help', color: 'var(--mantine-color-dimmed)' }}
                                />
                            </Tooltip>
                        </Group>
                    }
                    w={120}
                    data={availableOperations}
                    value={operation}
                    onChange={(val) => {
                        if (!val) return;
                        const nextFormat =
                            val === 'reencode' || val === 'compress'
                                ? firstFile?.fileExt ?? outputFormat
                                : getDefaultFormat(fileType, firstFile?.fileExt);

                        onChangeConfig({
                            ...config,
                            operation: val,
                            outputFormat: nextFormat,
                        });
                    }}
                />

                <IconArrowRight size={22} style={{ marginBottom: 10 }} />

                {operation === 'compress' ? (
                    <Select
                        label="Compression Level"
                        w={180}
                        data={compressionPresets}
                        value={compressionMode}
                        onChange={(val) => val && onChangeConfig({ ...config, compressionMode: val })}
                    />
                ) : (
                    <Select
                        key={`${fileType ?? 'default'}-${files?.length ?? 0}-formats`}
                        label="Output Format"
                        w={180}
                        disabled={operation === 'reencode'}
                        data={getFormatOptions(fileType, files)}
                        value={outputFormat}
                        onChange={(val) => val && onChangeConfig({ ...config, outputFormat: val })}
                    />
                )}
            </Group>
        </Paper>
    );
};
