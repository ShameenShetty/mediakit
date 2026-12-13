import {
    Button,
    Container,
    Group,
    Paper,
    Select,
    Stack,
    Text,
    TextInput,
    Title
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowRight, IconPhoto, IconPlayerPlay } from '@tabler/icons-react';
import { basename, extname } from '@tauri-apps/api/path';
import { open } from '@tauri-apps/plugin-dialog';
import { useState } from 'react';
import { audioFormats, imageFormats } from '../../constants/mediaOptions';
import { useMediaJobRunner } from '../../hooks/useMediaJobRunner';
import { buildThumbnailArgs } from '../../services/thumbnailServices';
import { getOutputFileName } from '../../utils/getOutputFileName';
import { selectInputFile } from '../../utils/selectInputFile';

const thumbnailOperations = [
    { value: 'get-thumbnail', label: 'Get Thumbnail (Extract)' },
    { value: 'set-thumbnail', label: 'Set Thumbnail (Embed)' },
];

export function ThumbnailPage() {
    const [inputPath, setInputPath] = useState<string>('');
    const [fileName, setFileName] = useState<string>('');
    const [fileExt, setFileExt] = useState<string>('');
    const [isAudioFile, setIsAudioFile] = useState<boolean>(false);

    const [operation, setOperation] = useState<string>('get-thumbnail');

    // Conditional state parameters
    const [timestamp, setTimestamp] = useState<string>('00:00:01'); // For video frame extraction
    const [imagePath, setImagePath] = useState<string>(''); // For setting thumbnail/artwork
    const [imageFileName, setImageFileName] = useState<string>('');

    const { isProcessing, progress, eta, runSingleJob, resetJobState } = useMediaJobRunner();

    const handleSelectInputFile = async () => {
        const selected = await selectInputFile({ mediaType: ['audio', 'video'] });

        if (selected && typeof selected === 'string') {
            setInputPath(selected);
            const name = await basename(selected);
            const ext = (await extname(selected)).toLowerCase();

            setFileName(name);
            setFileExt(ext);
            const isAudio = audioFormats.includes(ext);
            setIsAudioFile(isAudio);
        }
    };

    const handleSelectImageFile = async () => {
        const selected = await open({
            multiple: false,
            filters: [{ name: 'Images', extensions: imageFormats }]
        });

        if (selected && typeof selected === 'string') {
            setImagePath(selected);
            const name = await basename(selected);
            setImageFileName(name);
        }
    };

    const handleRunOperation = async () => {
        if (!inputPath) {
            notifications.show({ title: 'Error', message: 'Please select an input file first.', color: 'red' });
            return;
        }

        if (operation === 'set-thumbnail' && !imagePath) {
            notifications.show({ title: 'Error', message: 'Please select a cover image to embed.', color: 'red' });
            return;
        }

        try {
            // Determine output path & extension
            let suffix = 'thumbnail';
            let targetExt = fileExt;

            if (operation === 'get-thumbnail') {
                suffix = 'cover';
                targetExt = 'jpg'; // Extracted artwork/frame defaults to jpg
            } else {
                suffix = 'embedded';
            }

            // Generate a unique output path with collision handling and custom extension support
            const outputPath = await getOutputFileName({
                inputPath,
                suffix: `_${suffix}`,
                targetExt,
            });
            console.log('Thumbnail Output Path - ', outputPath);

            const args = buildThumbnailArgs({
                inputPath,
                outputPath,
                operation: operation as 'get-thumbnail' | 'set-thumbnail',
                timestamp,
                imagePath,
                isAudioFile,
            });

            console.log('Built thumbnail arguments - ', args);
            await runSingleJob({
                inputPath,
                args,
                sidecarPath: 'binaries/mediaProcessor',
                successMessage: operation === 'get-thumbnail' ?
                    'Thumbnail extracted successfully!' :
                    'Thumbnail embedded successfully!'
            });

        } catch (err) {
            resetJobState();
            notifications.show({ title: 'Error', message: String(err), color: 'red' });
        }
    };

    return (
        <Container size='xl' py='xl'>
            <Title order={2} mb='xl'>Thumbnail & Artwork Toolkit</Title>

            {/* Pipeline Layout */}
            <Paper withBorder p='md' radius='md' mb='xl'>
                <Group align='center' grow preventGrowOverflow={false} wrap='nowrap'>

                    {/* Input File Selector */}
                    <Stack gap='4'>
                        <Text size='sm' fw={500}>Input File</Text>
                        <Button
                            variant='default'
                            onClick={handleSelectInputFile}
                            w={180}
                            rightSection={<IconPhoto size={16} />}
                        >

                            {fileName || 'Choose file...'}
                        </Button>
                    </Stack>

                    <IconArrowRight size={20} style={{ minWidth: 20, color: 'var(--mantine-color-dimmed)' }} />

                    {/* Operation Selector */}
                    <Stack gap='4'>
                        <Text size='sm' fw={500}>Operation</Text>
                        <Select
                            value={operation}
                            onChange={(val) => val && setOperation(val)}
                            data={thumbnailOperations}
                        />
                    </Stack>

                    <IconArrowRight size={20} style={{ minWidth: 20, color: 'var(--mantine-color-dimmed)' }} />

                    {/* Conditional Parameter Selector */}
                    <Stack gap='4'>
                        <Text size='sm' fw={500}>
                            {operation === 'get-thumbnail' ? 'Timestamp (Video)' : 'Cover Image'}
                        </Text>
                        {operation === 'get-thumbnail' ? (
                            <TextInput
                                value={timestamp}
                                onChange={(e) => setTimestamp(e.currentTarget.value)}
                                placeholder='00:00:01'
                                disabled={isAudioFile} // Audio files don't need timestamp scraping
                            />
                        ) : (
                            <Button
                                variant='default'
                                onClick={handleSelectImageFile}
                                fullWidth
                                styles={{ root: { justifyContent: 'space-between' } }}
                                w={180}
                            >
                                <Text truncate>{imageFileName || 'Select image...'}</Text>
                                <IconPhoto size={16} />
                            </Button>
                        )}
                    </Stack>

                </Group>
            </Paper>

            {/* Execution Bar */}
            <Group justify='space-between' align='center'>
                <Button
                    leftSection={<IconPlayerPlay size={16} />}
                    onClick={handleRunOperation}
                    disabled={!inputPath || (operation === 'set-thumbnail' && !imagePath)}
                    loading={isProcessing}
                >
                    Run Operation
                </Button>
                <Text size='sm' c='dimmed'>
                    Progress: {progress.toFixed(2)}% {isProcessing && `| ETA: ${eta}`}
                </Text>
            </Group>
        </Container>
    );
}