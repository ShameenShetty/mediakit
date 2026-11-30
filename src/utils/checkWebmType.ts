import { Command } from '@tauri-apps/plugin-shell';

interface ProbeStream {
    codec_type?: string;
    nb_read_frames?: string;
}

interface ProbeFormat {
    format_name?: string;
}

interface ProbeOutput {
    streams?: ProbeStream[];
    format?: ProbeFormat;
}

export const checkWebmType = async (filePath: string): Promise<'audio' | 'video' | -1> => {
    const command = Command.sidecar('binaries/mediaProcessProbe', [
        '-v', 'error',
        '-count_frames',
        // Read only the first 10 packets from the start (%) instead of scanning the entire file
        '-read_intervals', '%+#10',
        // Fetch the container format (to reject renamed non-WebM files) and each stream's type + frame count
        '-show_entries', 'format=format_name:stream=codec_type,nb_read_frames',
        '-of', 'json',
        filePath
    ]);

    const output = await command.execute();

    if (output.code === 0) {
        try {
            const parsed: ProbeOutput = JSON.parse(output.stdout);
            const formatName = parsed.format?.format_name ?? '';
            const streams = parsed.streams ?? [];

            // 1. Verify container is actually WebM/Matroska (rejects renamed PNG, MP3, MP4, etc.)
            if (!formatName.includes('webm')) {
                console.warn(`Invalid container format for ${filePath}: ${formatName}`);
                return -1;
            }

            // 2. Check for a real video stream (> 1 frame)
            const hasRealVideo = streams.some((stream) => {
                if (stream.codec_type !== 'video') return false;
                const frameCount = Number(stream.nb_read_frames ?? 0);
                return frameCount > 1;
            });

            if (hasRealVideo) {
                console.log(`WebM type for ${filePath} - video`);
                return 'video';
            }

            // 3. Verify an audio stream actually exists (rejects empty/corrupted WebMs)
            const hasAudio = streams.some((stream) => stream.codec_type === 'audio');
            if (hasAudio) {
                console.log(`WebM type for ${filePath} - audio`);
                return 'audio';
            }

            console.warn(`No valid audio or video streams found in ${filePath}`);
            return -1;

        } catch (err) {
            console.error('Failed to parse mediaProcessProbe JSON:', err);
            return -1;
        }
    } else {
        console.error('mediaProcessProbe failed with exit code:', output.code);
        console.error('mediaProcessProbe error:', output.stderr);
        return -1;
    }
};
