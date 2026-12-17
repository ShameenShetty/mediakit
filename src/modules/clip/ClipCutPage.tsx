import {
    Button,
    Center,
    Divider,
    Group,
    Paper,
    Stack,
    Text,
    TextInput,
    Title
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowRight, IconPlayerPlay, IconScissors } from '@tabler/icons-react';
import { useState } from 'react';
import { ProgressTracker } from '../../components/ProgressTracker';
import { useMediaJobRunner } from '../../hooks/useMediaJobRunner';
import { useMediaSelection } from '../../hooks/useMediaSelection';
import { buildClipArgs } from '../../services/clipToolkitServices';
import { buildLabelName } from '../../utils/buildLabelName';
import { getDuration } from '../../utils/getDuration';
import { formatSecondsToTimecode, parseTimeToSeconds } from '../../utils/timeParser';

export function ClipCutPage() {
    const { mediaFiles, selectFiles } = useMediaSelection();
    const {
        isProcessing, progress, eta, runBatchJob, totalJobs, completedJobs, progressPercent
    } = useMediaJobRunner();

    const [fileDuration, setFileDuration] = useState<number>(0);

    // Clip timing parameters
    // Change states from number to string to support timecodes like '1:20:10'
    const [startTimeStr, setStartTimeStr] = useState<string>('0');
    const [endTimeStr, setEndTimeStr] = useState<string>('10');

    // Computed numeric seconds for logic/validation
    const startTimeSec = parseTimeToSeconds(startTimeStr);
    const endTimeSec = parseTimeToSeconds(endTimeStr);

    const handleSelectInputFile = async () => {
        const selected = await selectFiles({ mediaTypes: ['audio', 'video'] });

        if (selected) {
            const { inputPath: nextPath } = selected[0];

            try {
                const duration = await getDuration(nextPath);
                setFileDuration(duration);
                setStartTimeStr('0');
                setEndTimeStr(Math.min(duration, 10).toString());
            } catch (err) {
                console.error('Failed to get duration:', err);
                setFileDuration(0);
            }
        }
    };

    const handleRunOperation = async () => {
        if (!mediaFiles) {
            notifications.show({ title: 'Error', message: 'Please select an input file first.', color: 'red' });
            return;
        }

        if (startTimeSec < 0 || endTimeSec <= startTimeSec || endTimeSec > fileDuration) {
            notifications.show({ title: 'Error', message: 'Please verify that start time is >= 0 and end time is greater than start time and within file duration.', color: 'red' });
            return;
        }

        runBatchJob({
            files: mediaFiles,
            suffix: '_clipped',
            buildArgs: async ({ inputPath, outputPath, file }) => {
                const isAudioFile = file.inputFileType === 'audio';
                const args = buildClipArgs({
                    inputPath,
                    outputPath,
                    startTime: startTimeSec,
                    endTime: endTimeSec,
                    isAudioFile,
                });

                return args;
            },
            sidecarPath: 'binaries/mediaProcessor',
            successMessage: 'Clip & cut operation completed successfully!'
        });
    };

    return (
        <Stack p="lg" gap="md">
            <Center><Title order={2}>Clip & Cut Toolkit</Title></Center>

            {/* Pipeline Layout */}
            <Paper withBorder p='md' radius='md' mb='xl'>
                <Group align='center' grow preventGrowOverflow={false} wrap='nowrap'>

                    {/* Input File Selector */}
                    <Stack gap='2'>
                        <Text size='sm' fw={500}>Input File</Text>
                        <Button
                            variant='default'
                            onClick={handleSelectInputFile}
                            fullWidth
                            w={220}
                            rightSection={<IconScissors size={16} />}
                        >
                            {buildLabelName(mediaFiles)}
                        </Button>
                    </Stack>

                    <IconArrowRight size={20} style={{ minWidth: 20, color: 'var(--mantine-color-dimmed)' }} />

                    {/* Start Time Selector */}
                    <Stack gap='2'>
                        <Text size='sm' fw={500}>Start Time (sec or HH:MM:SS)</Text>
                        <TextInput
                            value={startTimeStr}
                            onChange={(e) => setStartTimeStr(e.currentTarget.value)}
                            placeholder='0 or 00:00:00'
                            disabled={!mediaFiles}
                        />
                    </Stack>

                    <IconArrowRight size={20} style={{ minWidth: 20, color: 'var(--mantine-color-dimmed)' }} />

                    {/* End Time Selector */}
                    <Stack gap='2'>
                        <Text size='sm' fw={500}>
                            End Time {fileDuration > 0 && `(Max: ${formatSecondsToTimecode(fileDuration)})`}
                        </Text>
                        <TextInput
                            value={endTimeStr}
                            w={150}
                            onChange={(e) => setEndTimeStr(e.currentTarget.value)}
                            placeholder='10 or 00:00:10'
                            disabled={!mediaFiles}
                            error={
                                (!mediaFiles) ? '' :
                                    mediaFiles[0].inputPath && endTimeSec <= startTimeSec
                                        ? 'Must be > start time'
                                        : mediaFiles[0].inputPath && endTimeSec > fileDuration
                                            ? `Exceeds max (${fileDuration.toFixed(1)}s)`
                                            : false
                            }
                        />
                    </Stack>
                </Group>
            </Paper>

            <Divider my="sm" />

            {/* Action & Progress */}
            <Button
                w={180}
                leftSection={<IconPlayerPlay size={16} />}
                onClick={handleRunOperation}
                disabled={!mediaFiles || endTimeSec <= startTimeSec || endTimeSec > fileDuration}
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