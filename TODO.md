# TODO List

Tracked technical debt, architectural optimizations, and future enhancements across the MediaKit codebase.

## 📁 Expanded Format & Codec Support

- **Audio Formats (`mediaProcessor` / FFmpeg)**
  - **Lossless Archiving (`flac`):** Add `.flac` to `audioFormats` for compressed lossless audio extraction and conversion alongside uncompressed `.wav`.
  - **Additional Web & Stream Formats (`ogg`, `aac`):** Support Ogg Vorbis (`.ogg`) and raw ADTS `.aac` outputs mapped cleanly to existing quality presets.

- **Image Formats (`imageProcessor` / ImageMagick & Rust `image`)**
  - **App Icons & Favicons (`ico`):** Support multi-resolution `.ico` generation from PNG/JPG/WebP inputs for web and desktop development workflows.
  - **Uncompressed & Print Formats (`bmp`, `tiff`):** Add `.bmp` and `.tiff` support for converting raw scanner/OS bitmap exports into compressed web formats (`.avif`, `.webp`, `.jpg`).

---

## 🌐 Global & App-Wide UX (`App.tsx` / Tauri Shell)

- **Native Window Drag-and-Drop**
  - Listen to Tauri's native drag-and-drop window events (`onDragDropEvent`) so files can be dropped anywhere into the application window instead of requiring the file picker dialog.
  - Display a subtle Mantine dropzone overlay while hovering files over the window, automatically detect the dropped file's media type (`video`, `audio`, `image`), and pre-populate the active workspace.

- **App Icon Progress Bar & Native OS Completion Alerts**
  - Bind active job progress to the OS dock/taskbar icon using Tauri's `window.setProgressBar(...)` API so encoding progress on large files or batch directories is visible even when MediaKit is minimized or unfocused.
  - Trigger native OS desktop notifications (`@tauri-apps/plugin-notification`) with system alert sounds upon job completion or failure when the window is in the background.

- **Persistent User Preferences & Configurable Output Naming / Overwrite Behavior**
  - Persist user settings locally (e.g., via `localStorage` or `tauri-plugin-store`) to remember preferred defaults such as **Output Quality**, **Encoding Effort**, suffix conventions, and overwrite behavior across app restarts.
  - **Configurable Suffix & In-Place Overwrite Options:** Add user toggles/settings to control whether operations append descriptive suffixes (avoiding chained filenames like `input_extracted_embedded.m4a`) or overwrite the source file directly in-place (via temporary file swap) when appropriate—such as when embedding cover art into an existing file rather than creating a duplicate.
  - **Conflict Resolution Modes:** Allow switching between the existing auto-increment collision handling (`getOutputFileName` generating `input (1).mp4` to prevent FFmpeg hangs) and explicit overwrite mode when a target output file already exists.
    - *Note: In case the output file has name collision with another existing file then we shouldn't overwrite that but use the auto-increment naming*

- **Atomic Temp-File Swap & Automatic Source Cleanup (In-Place Overwrite)**
  - Implement safe in-place file replacement using a hidden temporary output file in the same directory (e.g., `.mediakit_tmp_<timestamp>_<name><ext>`) so operations never corrupt or wipe the original source file if FFmpeg/ImageMagick fails or is cancelled.
  - Upon successful completion (`code === 0`), automatically remove the original input file and rename the temp file to the original path—eliminating manual file cleanup and chained suffixes (like `input_extracted_embedded.m4a`) for refinement tasks such as **Set Thumbnail**, **Boost/Shrink Audio**, and **Normalize**.
  - On process failure (`code !== 0`), automatically delete any leftover partial temp files.

- **Post-Completion "Reveal in Folder" & Media Info Summary**
  - Add a **"Reveal in Finder / Explorer"** action button (`revealItemInDir` via `@tauri-apps/plugin-opener`) upon job completion so output files can be located immediately.
  - Display a compact input media summary pill upon file selection (e.g., resolution, frame rate/bitrate, duration, and original file size) alongside a **Before → After** size comparison and percentage saved badge once processing finishes.

- **Batch vs. Single-File Completion Notifications**
  - Show per-file success notifications only when processing a single file; for multi-file batches, suppress individual success toasts and display a single completion notification once the batch finishes.

---

## 📄 `HomePage.tsx`

- **State Persistence & Background Jobs**
  - If encoding something, switching over to another page causes the screen to reset even though the process is still running in the background. 
  - Investigate using Zustand to store the state of active processes or continue listening to the process streams globally in the background.

- **Image Conversion:**
  - When converting to image using dev build which uses ffmpeg and magick from homebrew it is working. But the application downloaded from Releases gives a *"Process failed with code null"* error, need to double-check

---

## 📄 `ClipCutPage.tsx`

- **Advanced Media Splicing & Preview**
  - Integrate an embedded media player (e.g. HTML5 video/audio player or wavesurfer.js for audio waveforms).
  - Add dynamic range slider / dual scrubbers to visually adjust start and end cut points.
  - Implement live preview playback for the selected cut segment prior to processing (similar to `mp3cut.net` / `online-video-cutter.com`).
  - Support multi-segment timeline selection (cutting multiple sections out of a single file and merging them).

---

## 📄 `audioToolkitServices.ts`

- **Performance Optimization (Parallel Stream Chunking)**
  - Optimize long audio processing performance (currently limited to a single core, takes a long time for long input files).
  - Implement parallel stream chunking similar to the bash `boostAudio.sh` script:
    1. Split input file into 15-minute segments using ffmpeg segment muxer (`-segment_time 900`).
    2. Process chunks in parallel across CPU cores using multi-threaded sidecar calls or worker threads.
    3. Generate a concat text manifest file listing all processed chunks.
    4. Re-combine chunks using the concat demuxer (`-f concat -safe 0`) while preserving original metadata.
  - *Target performance reduction:* bring execution time down from minutes to 5-10 seconds.

- **Album Art & Metadata Preservation**
  - Implement thumbnail/cover art preservation during audio extraction or boost/shrink operations.
  - Handle container-specific quirks:
    - For MP3 files, embedded artwork must be written into ID3 APIC metadata tags.
    - For M4A/MP4 containers, artwork needs to be attached as a secondary video stream.
  - Currently, operations strip or ignore existing embedded album art.

- **Audio Normalization (Addition to AudioToolkit)**
  - We can use FFmpeg's *loudnorm* filter to hit broadcast standards (EBU R128) automatically. We can use the existing dropdowns 'Encoding Effort' and 'Output Quality'

---

## 📄 `ffmpegServices.ts`

- **Audio Conversion Performance Optimization**
  - Optimize large audio file conversion performance. Currently, audio conversions run on a single core (unlike video processing, which utilizes multi-core hardware scaling).
  - Implement parallel stream chunking for audio conversion inputs:
    1. Split the source audio file into 15-minute segments using the segment muxer (`-segment_time 900`).
    2. Convert each chunk in parallel across available CPU cores using sidecar/worker threads.
    3. Build a concat text manifest file indexing all converted chunks.
    4. Re-combine the chunks using the concat demuxer (`-f concat -safe 0`) while preserving metadata.

- **Thumbnail and Cover Art Stream Handling**
  - Implement thumbnail and cover art preservation during audio/video conversion operations.
  - Handle complex container format variations:
    - For MP3 files, embedded artwork must be encoded into ID3 APIC metadata tags.
    - For M4A, MP4, or other containers, artwork needs to be handled as a secondary attached picture stream.
  - Currently, format conversions strip or ignore embedded cover art and thumbnails.

- **Fix MP3 Re-encoding Crash**
  - Re-encoding MP3 fails immediately with error code `234`, likely because the second stream is the embedded thumbnail which FFmpeg cannot re-encode directly.
  - Implement logic to either ignore the thumbnail stream or strip/remove it before running the re-encoding pass.

## 📄 `UpscalePage.tsx`

- **Local ML Upscaling Model Downloads**
  - Implement dynamic prompt and downloader for optional lightweight ML upscaling models (e.g., Real-ESRGAN, Compact ONNX models around 1–2 GB).
  - Support choice between fast GPU/CPU hardware acceleration pipelines and high-quality neural upscaling for both static images and video files.

## 📄 `ThumbnailPage.tsx`

- **Support any cover image format when setting thumbnails**: `handleSelectImageFile` currently bypasses `selectInputFile` and hardcodes `['jpg', 'jpeg', 'png']` via `open()`, failing on formats like `.webp` and `.avif`. Instead of forcing users to manually convert cover images in `HomePage` first, add a helper that converts unsupported formats via ImageMagick (`magick`) to `.jpg` and returns the temporary path and filename so any selected image can be embedded directly.