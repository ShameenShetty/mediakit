import { useCallback, useState } from 'react';

export interface RunSingleJobParams {
    inputPath: string;
    buildArgs: string[];
    sidecar: string;
    successMessage?: string;
}

export const useMediaJobRunner = () => {
    const [progress, setProgress] = useState<number>(0);
    const [speed, setSpeed] = useState<number>(0);
    const [eta, setEta] = useState<string>('N/A');
    const [isProcessing, setIsProcessing] = useState<boolean>(false);

    const resetJobState = useCallback(() => {
        setProgress(0);
        setSpeed(0);
        setEta('N/A');
        setIsProcessing(false);
    }, []);

    const runSingleJob = useCallback(async (params: RunSingleJobParams) => { }, []);

    return {
        progress,
        speed,
        eta,
        isProcessing,
        resetJobState,
        runSingleJob
    }
}