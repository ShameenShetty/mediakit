import { notifications } from '@mantine/notifications';
import { getCurrentWindow, ProgressBarStatus } from '@tauri-apps/api/window';
import { Command } from '@tauri-apps/plugin-shell';
import { useCallback, useState } from 'react';
import { calculateEta } from '../utils/calculateEta';
import { extractProgress } from '../utils/extractProgress';
import { extractSpeed } from '../utils/extractSpeed';
import { getDuration } from '../utils/getDuration';
import { getOutputFileName } from '../utils/getOutputFileName';
import { notifySystem } from '../utils/notifySystem';
import { MediaFile } from './useMediaSelection';

export interface RunSingleJobParams {
    inputPath: string;
    args: string[];
    sidecarPath: string;
    successMessage?: string;
}

export interface RunBatchJobParams {
    files: MediaFile[];
    suffix: string;
    sidecarPath: string;
    successMessage: string;
    buildArgs: (params: {
        inputPath: string;
        outputPath: string;
        file: MediaFile;
    }) => string[] | Promise<string[]>;
}

export const useMediaJobRunner = () => {
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [progress, setProgress] = useState<number>(0);
    const [speed, setSpeed] = useState<number>(0);
    const [eta, setEta] = useState<string>('N/A');

    const [totalJobs, setTotalJobs] = useState<number>(0);
    const [completedJobs, setCompletedJobs] = useState<number>(0);
    const progressPercent = totalJobs
        ? (completedJobs / totalJobs) * 100
        : 0;

    const resetJobState = useCallback(() => {
        setProgress(0);
        setSpeed(0);
        setEta('N/A');
        setIsProcessing(false);
    }, []);

    const runSingleJob = useCallback(async ({
        inputPath,
        args,
        sidecarPath,
        successMessage
    }: RunSingleJobParams) => {
        try {
            setIsProcessing(true);
            setProgress(0);
            setSpeed(0);
            setEta('Calculating...');

            const duration = await getDuration(inputPath);
            const command = Command.sidecar(sidecarPath, args);

            command.stderr.on('data', (line) => {
                console.log('MediaProcessor stderr:', line);
                if (line.includes('time=')) {
                    const p = extractProgress(duration, line) || 0;
                    setProgress(p);

                    if (line.includes('speed=')) {
                        const extractedSpeed = extractSpeed(line) || 0;
                        setSpeed(extractedSpeed);

                        const calculatedEta = calculateEta(p, extractedSpeed, duration);
                        setEta(calculatedEta);
                        console.log('extractedSpeed - ', extractedSpeed, ' ETA: ', calculatedEta);
                    }
                }
            });

            await new Promise<void>((resolve, reject) => {
                command.on('close', (data) => {
                    if (data.code === 0) {
                        setProgress(100);
                        setSpeed(0);
                        setEta('0h 0m 0s');

                        (successMessage && successMessage.length > 0) &&
                            notifications.show({
                                title: 'Success',
                                message: successMessage,
                                color: 'green',
                            });
                        resolve();
                    } else {
                        reject(new Error(`Process failed with code ${data.code}`));
                    }
                });

                command.on('error', (err) => {
                    reject(err);
                });

                command.spawn().catch((spawnErr) => {
                    reject(spawnErr instanceof Error ? spawnErr : new Error(String(spawnErr)));
                });
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            notifications.show({
                title: 'Error',
                message,
                color: 'red',
            });
            throw error;
        } finally {
            setIsProcessing(false);
        }
    }, [resetJobState]);

    const runBatchJob = useCallback(async ({
        files,
        suffix,
        sidecarPath,
        successMessage,
        buildArgs
    }: RunBatchJobParams) => {
        const appWindow = getCurrentWindow();
        const total = files.length;

        if (total === 0) return;

        setTotalJobs(total);
        setCompletedJobs(0);

        await Promise.all([
            appWindow.setProgressBar({ status: ProgressBarStatus.Normal, progress: 0 }),
            appWindow.setBadgeLabel(`0/${total}`),
        ]);

        let completedCount = 0;
        let hasError = false;

        for (const file of files) {
            const { inputPath } = file;
            try {
                const outputPath = await getOutputFileName({
                    inputPath,
                    suffix
                });

                const args = await buildArgs({ inputPath, outputPath, file });

                await runSingleJob({
                    inputPath,
                    sidecarPath,
                    successMessage: undefined,
                    args
                });

                completedCount += 1;
                setCompletedJobs(completedCount);

                const progressPercent = Math.round((completedCount / total) * 100);

                await Promise.all([
                    appWindow.setProgressBar({
                        status: ProgressBarStatus.Normal,
                        progress: progressPercent,
                    }),
                    appWindow.setBadgeLabel(`${completedCount}/${total}`),
                ]);
            } catch (error) {
                hasError = true;
                resetJobState();
                setCompletedJobs(0);

                await Promise.all([
                    appWindow.setProgressBar({ status: ProgressBarStatus.None }),
                    appWindow.setBadgeLabel(undefined),
                ]);

                notifications.show({
                    title: 'Error',
                    message: String(error),
                    color: 'red',
                });
                break;
            }
        }

        if (!hasError) {
            await Promise.all([
                appWindow.setProgressBar({ status: ProgressBarStatus.None }),
                appWindow.setBadgeLabel(undefined),
            ]);

            await notifySystem({
                title: 'Success',
                success: true,
                message: successMessage,
                onlyWhenUnfocused: false,
            });
        }
    }, [resetJobState, runSingleJob]);


    return {
        progress,
        speed,
        eta,
        isProcessing,
        resetJobState,
        runSingleJob,

        runBatchJob,
        totalJobs,
        completedJobs,
        progressPercent
    }
}