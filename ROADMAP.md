# Roadmap

Future milestones and planned architectural enhancements for MediaKit:


<!--  -->
## 🌄 Image Module (Extensions)

- **Native Rust Image Pipeline (Migrate off ImageMagick):** Replace the `imageProcessor` (`magick`) sidecar with native Rust crates (`image` for core decoding, AVIF/JPEG/PNG encoding, and `imageops` transforms; `webp` for lossy WebP compression; `imageproc` + `ab_glyph` for text rendering; `fast_image_resize` for high-speed SIMD resizing).
- **Dedicated Images Workspace:** Create a standalone sidebar module powered by the native Rust backend for visual and batch image workflows beyond basic format conversion.
- **Spatial Transforms & Watermarking:** Add quick, non-technical controls for cropping, rotating, flipping, resizing/downscaling, and overlaying custom text (`imageproc`) or image watermarks (`imageops::overlay`).
- **Filters & Visual Adjustments:** Provide straightforward presets for brightness, contrast, saturation, sharpening, and grayscale/blur effects using `image::imageops`.
- **Modern Format & Lossless Optimization:** Support full WebP (`webp` crate), AVIF, PNG, and JPEG encoding pipelines with automatic metadata stripping and smart compression presets mapped to UI quality/effort controls.



<!--  -->
## 🎬 Video & Container Utilities (Extensions)

- **Subtitle & Caption Management:** Extract embedded subtitle tracks (`.srt`, `.vtt`), soft-mux external subtitles into MP4/MKV containers without re-encoding, or hardcode (burn-in) captions onto video streams.
- **Quick Spatial Transforms (Crop, Rotate & Downscale):** Add simple controls to rotate/flip orientation, crop aspect ratios, or downscale high-resolution 4K footage to 1080p/720p for easy sharing.
- **One-Click Metadata & Privacy Scrubber:** Strip sensitive EXIF GPS coordinates, camera info, and container metadata tags (`-map_metadata -1` / `-strip`) from images, audio, and video files.


<!--  -->
## 🎵 Audio Toolkit (Extensions)

- **Broadcast Loudness Normalization:** Integrate FFmpeg's `loudnorm` filter (EBU R128 standard) to automatically balance inconsistent audio levels across podcasts, lectures, and videos using the existing quality/effort controls.
- **Fade-In / Fade-Out & Speed/Pitch Controls:** Add straightforward controls for smooth audio fades (ideal for ringtones or intros/outros) and playback speed adjustments without pitch distortion (`atempo`).
- **Multi-Track Selection & Routing:** Allow users to inspect, select, or strip specific audio language/commentary streams from multi-track MKV/MP4 containers.
- **Offline Speech-to-Subtitle Transcription (`whisper.cpp`):** Optionally generate accurate `.srt` or `.vtt` subtitle files locally from audio and video speech using an on-demand `whisper.cpp` sidecar and downloadable GGML models.


<!--  -->
## 🚀 Upscaling: AI Upscaling

- **On-Demand Local Neural / AI Upscaling Models:** Add an in-app model manager to download and run lightweight local super-resolution models (e.g., Real-ESRGAN / compact ONNX models) alongside the existing hardware-accelerated (VideoToolbox/NVENC) and CPU fallback pipelines.


<!--  -->
## ✂️ Clip or Merge (Unified Module)

- **Module Consolidation (`Clip & Cut` → `Clip or Merge`):** Rename and expand the existing `Clip & Cut` workspace into a unified **Clip or Merge** module capable of both trimming segments out of a single media file and joining multiple audio or video files sequentially.
- **Lossless & Smart-Normalized Merging:** Combine multiple video or audio files in a drag-and-drop sequence—automatically using instant stream-copy (`concat` demuxer) when codecs and resolutions match, or smart resolution/framerate normalization (and optional audio crossfades) when joining mixed inputs.
- **Multi-Segment Extraction & Stitching:** Cut multiple sections out of a single audio/video timeline and stitch them directly into one seamless output file.



<!--  -->
## 🎞️ Advanced Media Splicing & Preview

- **Embedded Media Player:** Integrate an embedded media player (e.g., HTML5 video/audio player or waveform visualization libraries) into the Clip & Cut module.
- **Interactive Range Sliders:** Add dynamic range sliders and dual scrubbers to visually adjust start and end cut points.
- **Live Preview Playback:** Implement live preview playback for selected cut segments prior to processing (similar to web tools like `mp3cut.net` or `online-video-cutter.com`).
- **Multi-Segment Timeline:** Support multi-segment timeline selection for cutting and merging multiple sections from a single source file.



<!--  -->
## Error Tracking for Batch Jobs
- **Motivation:** In multi-file batches, individual file failures currently trigger repeated error toasts and leave overall progress looking incomplete (e.g., `4/6`) even after all files have been processed, without an easy way to inspect which files failed or why.
- **Why the Current Architecture Sets This Up:**
  - `MediaFileNew` carries per-file metadata (`inputPath`, `fileExt`, `inputFileType`, etc.), giving each failed job a clear identity instead of anonymous error messages.
  - Extracting progress display into `ProgressTracker` centralizes batch summary rendering so error counts and completion states only need to be updated in one place.
- **Planned Implementation:**
  - Track `failedJobs` and a structured error list (e.g., `{ file, message }` keyed/associated with `MediaFileNew`) in `useMediaJobRunnerNew` alongside `completedJobs` and `totalJobs`.
  - Update `ProgressTracker` to reflect errors clearly (for example, `4/6 (2 errors)` during/after a batch) and avoid stale per-file `ETA` rows once a batch finishes.
  - Replace or summarize per-file error toast spam and add a UI view (such as an expandable error list or modal) to inspect failed files and error details.



<!--  -->
## ⚙️ Performance, Architecture & System Workflows

- **Multi-Core Parallel Stream Chunking:** Implement segment-based parallel processing pipelines (splitting long audio and single-threaded conversion tasks into 15-minute chunks across CPU cores using the segment/concat muxer workflow) to slash execution times from minutes down to seconds.
- **Global State Persistence & Background Jobs:** Integrate a global state management layer (such as Zustand) to persist active transcoding and utility processes in the background, preventing UI resets when navigating between pages.
- **Container Metadata & Artwork Preservation:** Robust handling of container-specific quirks to preserve or strip/re-attach embedded cover art and thumbnail streams (ID3 APIC tags for MP3s, secondary video streams for M4A/MP4 containers) during format conversions and re-encoding passes.
- **Automated Watch Folders & Background Daemon Mode:** Configure local directories that automatically trigger a selected operation or saved Recipe whenever new media files are added. Transition MediaKit into a persistent background/system-tray utility (`TrayIconBuilder` with window hide-on-close) powered by a native Rust filesystem watcher (`notify` crate) and file-write debounce checks so incoming files are processed silently without keeping the main window open.



<!--  -->
## 🧪 Recipes: Custom Processing Pipelines (Power User Module) 

- **Custom FFmpeg Argument Builder:** Provide an advanced workspace for power users to write and execute raw custom FFmpeg command-line flag arrays (e.g., custom encoders, specialized pixel formats, bitrate caps).
- **Template Variable Substitution:** Support dynamic placeholders like `$INPUT` and `$OUTPUT` to seamlessly integrate custom argument strings into the Tauri execution pipeline.
- **Recipe Management & Persistence:** Allow users to save, name, describe, and load custom argument combinations as reusable "Recipes" stored locally.
- **Recipe Integration Across Toolkits:** Enable users to select saved recipes directly from standard operation dropdowns for extensible, customized media processing.
- **Automated Watch-Folder Pipelines:** Pair saved Recipes with Watch Folders and an opt-in **Background Process** toggle—allowing users to explicitly enable or disable daemon/system-tray mode to turn custom FFmpeg/ImageMagick workflows into hands-free, zero-click background automation whenever new files land in a monitored directory.

