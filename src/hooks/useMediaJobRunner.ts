import { notifications } from '@mantine/notifications';
import { Command } from '@tauri-apps/plugin-shell';
import { useCallback, useState } from 'react';
import { calculateEta } from '../utils/calculateEta';
import { extractProgress } from '../utils/extractProgress';
import { extractSpeed } from '../utils/extractSpeed';
import { getDuration } from '../utils/getDuration';

export interface RunSingleJobParams {
    inputPath: string;
    args: string[];
    sidecarPath: string;
    successMessage?: string;
}

export const useMediaJobRunner = () => {
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [progress, setProgress] = useState<number>(0);
    const [speed, setSpeed] = useState<number>(0);
    const [eta, setEta] = useState<string>('N/A');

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
        successMessage = 'Job completed successfully!'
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

    return {
        progress,
        speed,
        eta,
        isProcessing,
        resetJobState,
        runSingleJob
    }
}