import { Progress, Text } from '@mantine/core';

interface JobProgressProps {
    isProcessing: boolean;
    progress: number;
    eta: string;
    totalJobs: number;
    completedJobs: number;
    progressPercent: number;
}

export const ProgressTracker = ({
    isProcessing,
    progress,
    eta,
    totalJobs,
    completedJobs,
    progressPercent
}: JobProgressProps) => {
    if (progressPercent === 100) {
        return (
            <>
                <Text size="sm" c="green">
                    {`Completed ${totalJobs} ${totalJobs === 1 ? 'job' : 'jobs'}`}
                </Text>
                <Progress
                    h={16}
                    value={100}
                    striped
                    color="green"
                />
            </>
        );
    }

    return (
        <>
            <Text size="sm" c="grape">
                {`Overall Progress: ${completedJobs}/${totalJobs}`}
            </Text>
            {totalJobs > 1 && (
                <Progress
                    h={16}
                    value={progressPercent}
                    striped
                    animated={isProcessing}
                    color="grape"
                />
            )}

            <Text size="sm" c="gray" mt="xs">
                {`Current File: ${progress.toFixed(2)}% ETA: ${eta}`}
            </Text>
            {progress > 0 && (
                <Progress
                    h={16}
                    value={progress}
                    striped
                    animated={isProcessing}
                    color="blue"
                />
            )}
        </>
    );
}