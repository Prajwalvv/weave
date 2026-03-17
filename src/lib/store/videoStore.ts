// ============================================
// RYLVO - Video State Store
// ============================================

import { create } from 'zustand';
import type { CourseSection, CourseChapter } from '@/lib/course-builder';

// Aspect ratio presets for different platforms
export type AspectRatioPreset = 
  | '16:9'    // YouTube, 4K, Landscape
  | '9:16'    // Reels, TikTok, Stories
  | '1:1'     // Instagram Square
  | '4:5'     // Instagram Portrait
  | '4:3'     // Classic TV
  | '21:9';   // Cinematic Ultrawide

export interface AspectRatioConfig {
  name: string;
  ratio: AspectRatioPreset;
  width: number;
  height: number;
  platforms: string[];
}

export const ASPECT_RATIO_PRESETS: Record<AspectRatioPreset, AspectRatioConfig> = {
  '16:9': { name: 'Landscape (16:9)', ratio: '16:9', width: 1920, height: 1080, platforms: ['YouTube', '4K', 'TV'] },
  '9:16': { name: 'Portrait (9:16)', ratio: '9:16', width: 1080, height: 1920, platforms: ['Reels', 'TikTok', 'Stories'] },
  '1:1': { name: 'Square (1:1)', ratio: '1:1', width: 1080, height: 1080, platforms: ['Instagram', 'Twitter', 'LinkedIn'] },
  '4:5': { name: 'Portrait (4:5)', ratio: '4:5', width: 1080, height: 1350, platforms: ['Instagram Feed'] },
  '4:3': { name: 'Classic (4:3)', ratio: '4:3', width: 1440, height: 1080, platforms: ['Classic TV'] },
  '21:9': { name: 'Cinematic (21:9)', ratio: '21:9', width: 2560, height: 1080, platforms: ['Ultrawide', 'Cinema'] },
};

// Color Palettes
export interface ColorPalette {
  id: string;
  name: string;
  colors: [string, string, string]; // Primary, Secondary, Accent
}

// Download Quality Presets
export type DownloadQuality = '4k' | '1080p' | '720p' | '480p';

export interface DownloadQualityConfig {
  name: string;
  width: number;
  height: number;
}

export const DOWNLOAD_QUALITY_PRESETS: Record<DownloadQuality, DownloadQualityConfig> = {
  '4k': { name: '4K (2160p)', width: 3840, height: 2160 },
  '1080p': { name: 'Full HD (1080p)', width: 1920, height: 1080 },
  '720p': { name: 'HD (720p)', width: 1280, height: 720 },
  '480p': { name: 'SD (480p)', width: 854, height: 480 },
};

export const DOWNLOAD_FPS_OPTIONS = [24, 30, 60] as const;
export type DownloadFps = typeof DOWNLOAD_FPS_OPTIONS[number];

export const COLOR_PALETTES: ColorPalette[] = [
  { id: 'cosmic', name: 'Cosmic', colors: ['#00ffff', '#ff00ff', '#00ff88'] },
  { id: 'sunset', name: 'Sunset', colors: ['#ff6600', '#ffaa00', '#ff0044'] },
  { id: 'ocean', name: 'Ocean', colors: ['#0088ff', '#00ffaa', '#0044aa'] },
  { id: 'neon', name: 'Neon', colors: ['#ff0066', '#00ffff', '#ffff00'] },
  { id: 'monochrome', name: 'Mono', colors: ['#ffffff', '#888888', '#444444'] },
  { id: 'forest', name: 'Forest', colors: ['#2e8b57', '#90ee90', '#ffd700'] },
];

// Re-export course types from course-builder
export type { CourseSection, CourseChapter };

export interface VideoState {
  // Current video configuration
  duration: number;
  fps: number;
  aspectRatio: AspectRatioPreset;
  selectedPalette: ColorPalette | null; // null means "AI Decides"
  
  // Download settings
  downloadQuality: DownloadQuality;
  downloadFps: DownloadFps;
  
  // Playback state
  isPlaying: boolean;
  currentFrame: number;
  
  // Generation state
  isGenerating: boolean;
  error: string | null;
  
  // Generated code
  files: Record<string, string> | null;
  dependencies: Record<string, string>;
  videoTitle: string | null;
  
  // Course structure
  courseChapters: CourseChapter[];
  currentChapterId: string | null;
  currentSectionId: string | null;
  
  // Actions
  setDuration: (duration: number) => void;
  setFps: (fps: number) => void;
  setAspectRatio: (ratio: AspectRatioPreset) => void;
  setSelectedPalette: (palette: ColorPalette | null) => void;
  setDownloadQuality: (quality: DownloadQuality) => void;
  setDownloadFps: (fps: DownloadFps) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  setCurrentFrame: (frame: number) => void;
  setIsGenerating: (isGenerating: boolean) => void;
  setError: (error: string | null) => void;
  setGeneratedFiles: (files: Record<string, string> | null, dependencies?: Record<string, string>, title?: string) => void;
  setVideoConfig: (duration: number, fps: number, files: Record<string, string>, dependencies: Record<string, string>, title: string) => void;
  setCourseChapters: (chapters: CourseChapter[]) => void;
  setCurrentSection: (chapterId: string, sectionId: string) => void;
  reset: () => void;
}

const initialState = {
  duration: 150, // 5 seconds at 30fps
  fps: 30,
  aspectRatio: '16:9' as AspectRatioPreset,
  selectedPalette: null,
  downloadQuality: '1080p' as DownloadQuality,
  downloadFps: 30 as DownloadFps,
  isPlaying: false,
  currentFrame: 0,
  isGenerating: false,
  error: null,
  files: null,
  dependencies: {},
  videoTitle: null,
  courseChapters: [],
  currentChapterId: null,
  currentSectionId: null,
};

export const useVideoStore = create<VideoState>((set) => ({
  ...initialState,
  
  setDuration: (duration) => set({ duration }),
  setFps: (fps) => set({ fps }),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),
  setSelectedPalette: (selectedPalette) => set({ selectedPalette }),
  setDownloadQuality: (downloadQuality) => set({ downloadQuality }),
  setDownloadFps: (downloadFps) => set({ downloadFps }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setCurrentFrame: (currentFrame) => set({ currentFrame }),
  setIsGenerating: (isGenerating) => set({ isGenerating }),
  setError: (error) => set({ error }),
  setGeneratedFiles: (files, dependencies = {}, title) => set({ 
    files, 
    dependencies,
    videoTitle: title || null,
    error: null 
  }),
  setVideoConfig: (duration, fps, files, dependencies, title) => set({
    duration,
    fps,
    files,
    dependencies,
    videoTitle: title,
    isGenerating: false,
    error: null,
    currentFrame: 0,
  }),
  setCourseChapters: (courseChapters) => set({ courseChapters }),
  setCurrentSection: (currentChapterId, currentSectionId) => set({ currentChapterId, currentSectionId }),
  reset: () => set(initialState),
}));
