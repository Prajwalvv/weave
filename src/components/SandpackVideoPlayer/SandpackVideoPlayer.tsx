// ============================================
// RYLVO - Sandpack Video Player
// Runs multi-file React/Remotion/Three.js projects in browser
// ============================================

'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { 
  SandpackProvider, 
  SandpackLayout, 
  SandpackPreview,
  useSandpack,
  SandpackFileExplorer,
  SandpackCodeEditor
} from '@codesandbox/sandpack-react';
import { AspectRatioPreset, ASPECT_RATIO_PRESETS } from '@/lib/store/videoStore';
import { InteractionEvent } from '@/lib/course-builder/types';

// Audio data for each scene, mapped by scene ID
export interface SceneAudioData {
  sceneId: string;
  audioUrl: string;
  audioDataUri?: string;  // Pre-fetched base64 data
  startFrame: number;
  durationFrames: number;
}

interface SandpackVideoPlayerProps {
  files: Record<string, string>;
  dependencies?: Record<string, string>;
  duration: number;
  fps: number;
  aspectRatio: AspectRatioPreset;
  // Multi-scene audio support
  sceneAudioData?: SceneAudioData[];
  // Interactive events (quizzes, polls, branching)
  interactions?: InteractionEvent[];
  // Legacy single audio support (deprecated, use sceneAudioData instead)
  audioDataUri?: string;
  audioUrl?: string;
  onError?: (error: string) => void;
  // Callback to regenerate the video when errors occur
  onRegenerate?: () => void;
}

// Custom dependencies for the video engine
// Using Remotion 3.3.x which works better in Sandpack (no internal module issues)
const REMOTION_VERSION = "3.3.98";

// Maximum file size in bytes (50KB) - anything larger is likely LLM hallucinating data
const MAX_FILE_SIZE_BYTES = 50 * 1024;
const BASE_DEPENDENCIES = {
  "react": "18.2.0",
  "react-dom": "18.2.0",
  "remotion": REMOTION_VERSION,
  "@remotion/player": REMOTION_VERSION,
  "@remotion/lottie": REMOTION_VERSION,
  "lottie-web": "^5.12.2",
  "three": "0.160.0",
  "@react-three/fiber": "8.15.12",
  "@react-three/drei": "9.88.0",
  "@react-spring/three": "9.7.3",
  "@react-spring/web": "9.7.3",
  "@react-spring/core": "9.7.3",
  "core-js": "3.38.1"
};

// Filter out Remotion packages from external dependencies to prevent version conflicts
const filterRemotionDeps = (deps: Record<string, string>): Record<string, string> => {
  const filtered: Record<string, string> = {};
  for (const [key, value] of Object.entries(deps)) {
    if (!key.startsWith('remotion') && !key.startsWith('@remotion/')) {
      filtered[key] = value;
    }
  }
  return filtered;
};

const VideoPlayerController = ({ duration, fps, aspectRatio }: { duration: number, fps: number, aspectRatio: AspectRatioPreset }) => {
  const { sandpack } = useSandpack();
  const { width, height } = ASPECT_RATIO_PRESETS[aspectRatio];

  // We can inject hidden code here to control playback if needed
  // For now, the Remotion Player inside the preview handles controls

  return null;
};

export const SandpackVideoPlayer: React.FC<SandpackVideoPlayerProps> = ({
  files,
  dependencies = {},
  duration,
  fps,
  aspectRatio,
  sceneAudioData = [],
  interactions = [],
  audioDataUri,
  audioUrl,
  onError,
  onRegenerate
}) => {
  const { width, height } = ASPECT_RATIO_PRESETS[aspectRatio];
  const aspectRatioValue = width / height;
  const [showEditor, setShowEditor] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  // Audio hydration state
  const [isHydrating, setIsHydrating] = useState(true); // Start true to prevent premature rendering
  const [hydratedAudioMap, setHydratedAudioMap] = useState<Record<string, string>>({});
  const [hydratedAudioDataUri, setHydratedAudioDataUri] = useState<string | undefined>(undefined);
  const [hydrationComplete, setHydrationComplete] = useState(false);

  // Build audio URL map from scene data - NO base64 conversion needed now that CORS is fixed!
  // Sandpack iframe can fetch audio directly from Firebase Storage URLs
  useEffect(() => {
    console.log('[SandpackVideoPlayer] Building audio URL map...', {
      sceneAudioDataLength: sceneAudioData.length,
      hasLegacyAudioDataUri: !!audioDataUri,
      hasLegacyAudioUrl: !!audioUrl
    });
    
    // Handle multi-scene audio - just use URLs directly (CORS is now configured)
    if (sceneAudioData.length > 0) {
      const audioMap: Record<string, string> = {};
      
      for (const scene of sceneAudioData) {
        if (scene.audioDataUri) {
          // If pre-hydrated data URI exists, use it
          audioMap[scene.sceneId] = scene.audioDataUri;
          console.log(`[SandpackVideoPlayer] Using pre-hydrated audio for scene ${scene.sceneId}`);
        } else if (scene.audioUrl && scene.audioUrl.trim() !== '') {
          // Use the URL directly - CORS is configured so Sandpack can fetch it
          audioMap[scene.sceneId] = scene.audioUrl;
          console.log(`[SandpackVideoPlayer] ✓ Using audio URL for scene ${scene.sceneId}: ${scene.audioUrl}`);
        } else {
          console.warn(`[SandpackVideoPlayer] Scene ${scene.sceneId} has no audioUrl`);
        }
      }
      
      setHydratedAudioMap(audioMap);
      console.log(`[SandpackVideoPlayer] Audio URL map complete: ${Object.keys(audioMap).length}/${sceneAudioData.length} scenes`);
    }
    // Handle legacy single audio
    else if (audioDataUri) {
      setHydratedAudioDataUri(audioDataUri);
      console.log('[SandpackVideoPlayer] Using provided audioDataUri');
    } else if (audioUrl && audioUrl.trim() !== '') {
      // Use URL directly
      setHydratedAudioDataUri(audioUrl);
      console.log('[SandpackVideoPlayer] Using legacy audio URL directly');
    } else {
      console.log('[SandpackVideoPlayer] No audio data available');
    }
    
    setIsHydrating(false);
    setHydrationComplete(true);
  }, [sceneAudioData, audioDataUri, audioUrl]);

  // Sandpack renders the preview in an iframe. Some browsers require iframe allow=autoplay
  // for audio to be playable. Sandpack v2.20.0 types do not expose iframeProps, so we
  // set the attribute manually.
  useEffect(() => {
    const iframe = containerRef.current?.querySelector('iframe');
    if (!iframe) return;

    const existingAllow = iframe.getAttribute('allow') || '';
    if (!existingAllow.includes('autoplay')) {
      iframe.setAttribute('allow', existingAllow ? `${existingAllow}; autoplay` : 'autoplay');
      console.log('[SandpackVideoPlayer] Set preview iframe allow=autoplay');
    }
  }, [files, showEditor, isFullscreen]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Merge base dependencies with any extra ones from the agent
  // Filter out Remotion packages from external deps to prevent version conflicts
  const finalDependencies = {
    ...BASE_DEPENDENCIES,
    ...filterRemotionDeps(dependencies)
  };

  // Check if files have audio placeholders that need replacing
  const hasAudioPlaceholders = useMemo(() => {
    return Object.values(files).some((content) => {
      return content.includes('__AUDIO_PLACEHOLDER__') || content.includes('__AUDIO_URL_PLACEHOLDER__');
    });
  }, [files]);

  // CRITICAL: Show loading state until hydration is complete
  // This prevents processing files with empty audio map
  if (!hydrationComplete) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-graphite-900 border border-graphite-700 rounded-xl">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-safety-orange border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-cloud-zinc text-sm">Loading audio...</p>
          <p className="text-cloud-zinc/50 text-xs mt-1">
            {sceneAudioData.length > 0 
              ? `Hydrating ${sceneAudioData.length} audio tracks...` 
              : 'Preparing video...'}
          </p>
        </div>
      </div>
    );
  }

  console.log('[SandpackVideoPlayer] Hydration complete, processing files');
  console.log('[SandpackVideoPlayer] Has audio placeholders:', hasAudioPlaceholders);
  console.log('[SandpackVideoPlayer] Hydrated audio map size:', Object.keys(hydratedAudioMap).length);
  console.log('[SandpackVideoPlayer] Legacy audioDataUri available:', !!hydratedAudioDataUri);

  // Entry file for Sandpack - simplified, no separate audio overlay
  // Audio is now embedded in the Remotion composition and syncs with video timeline
  const entryFile = `
console.log('Entry file executing...');
import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

// Force dark background immediately
document.body.style.cssText = 'background:#000;color:#fff;margin:0;overflow:hidden';

// Inject Interactions Data
const INTERACTIONS = ${JSON.stringify(interactions || [])};

// Error display component
const ErrorDisplay = ({ title, message, details }) => (
  <div style={{ color: 'white', fontFamily: 'monospace', padding: '20px', background: '#1a1a2e', height: '100vh', overflow: 'auto' }}>
    <h1 style={{ color: '#ff6b6b', marginBottom: '10px' }}>{title}</h1>
    <p style={{ color: '#ffd93d', marginBottom: '20px' }}>{message}</p>
    {details && <pre style={{ background: '#0f0f1a', padding: '15px', borderRadius: '8px', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '12px', color: '#e0e0e0' }}>{details}</pre>}
  </div>
);

// Loading spinner
const LoadingSpinner = () => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#000' }}>
    <div style={{ width: 40, height: 40, border: '3px solid #333', borderTopColor: '#ff6600', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
    <p style={{ color: '#888', marginTop: 16, fontSize: 14 }}>Loading Video...</p>
    <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
  </div>
);

// Interaction Overlay
const InteractionOverlay = ({ interaction, onComplete }) => {
  if (!interaction) return null;
  
  return (
    <div style={{
      position: 'absolute', 
      inset: 0, 
      zIndex: 1000, 
      background: 'rgba(0,0,0,0.8)', 
      backdropFilter: 'blur(8px)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 40,
      animation: 'fadeIn 0.3s ease-out'
    }}>
      <style>{'@keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }'}</style>
      
      <div style={{
        background: '#0a0a0a',
        border: '1px solid #333',
        borderRadius: 16,
        padding: 32,
        maxWidth: 500,
        width: '100%',
        boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
      }}>
        <h2 style={{ 
          color: '#99FB40', 
          marginBottom: 24, 
          fontSize: 24,
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 600,
          textAlign: 'center'
        }}>
          {interaction.question || 'Quick Question'}
        </h2>
        
        <div style={{ display: 'grid', gap: 12 }}>
          {interaction.options.map(opt => (
            <button 
              key={opt.id}
              onClick={() => onComplete(opt)}
              style={{
                padding: '16px 20px',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid #333',
                color: 'white',
                borderRadius: 12,
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.2s',
                fontSize: 16,
                fontFamily: 'system-ui, sans-serif'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'rgba(153, 251, 64, 0.1)';
                e.currentTarget.style.borderColor = '#99FB40';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                e.currentTarget.style.borderColor = '#333';
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// Error boundary
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) return <ErrorDisplay title="Runtime Error" message={this.state.error?.message} details={this.state.error?.stack} />;
    return this.props.children;
  }
}

// Main App - Audio is handled by custom Audio component injected into VideoScene
const App = () => {
  const [PlayerModule, setPlayerModule] = useState(null);
  const [VideoScene, setVideoScene] = useState(null);
  const [error, setError] = useState(null);
  
  // Interaction State
  const playerRef = React.useRef(null);
  const [activeInteraction, setActiveInteraction] = useState(null);
  const [completedInteractionIds, setCompletedInteractionIds] = useState(new Set());

  useEffect(() => {
    // Lazy load dependencies - DO NOT import 'remotion' directly (causes Audio module resolution error)
    Promise.all([
      import('@remotion/player'),
      import('./VideoScene')
    ]).then(([playerMod, sceneMod]) => {
      const VideoSceneComponent = sceneMod.VideoScene || sceneMod.default;
      if (!VideoSceneComponent) {
        setError('VideoScene component not found');
        return;
      }
      // Wrap scene with div for layout
      const WrappedScene = () => (
        <div style={{ position: 'absolute', inset: 0, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <ErrorBoundary><VideoSceneComponent /></ErrorBoundary>
        </div>
      );
      setPlayerModule(playerMod);
      setVideoScene(() => WrappedScene);
    }).catch(err => {
      console.error('Failed to load modules:', err);
      setError(err.message);
    });
  }, []);

  const handleFrameUpdate = (frame) => {
    if (activeInteraction) return; 
    
    // Check for triggers (within 1 frame tolerance)
    const interaction = INTERACTIONS.find(i => 
      Math.abs(i.triggerFrame - frame) <= 1 && 
      !completedInteractionIds.has(i.id)
    );

    if (interaction && playerRef.current) {
      console.log('Triggering interaction:', interaction.id);
      playerRef.current.pause();
      setActiveInteraction(interaction);
    }
  };

  const handleInteractionComplete = (option) => {
    console.log('Interaction complete:', option);
    
    // Mark as completed
    const newCompleted = new Set(completedInteractionIds);
    if (activeInteraction) newCompleted.add(activeInteraction.id);
    setCompletedInteractionIds(newCompleted);
    setActiveInteraction(null);
    
    if (playerRef.current) {
      if (option.action === 'jump_to_timestamp') {
         // Logic to seek if needed
      }
      playerRef.current.play();
    }
  };

  if (error) return <ErrorDisplay title="Load Error" message={error} />;
  if (!PlayerModule || !VideoScene) return <LoadingSpinner />;

  const { Player } = PlayerModule;

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <ErrorBoundary>
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          <Player
            ref={playerRef}
            component={VideoScene}
            durationInFrames={${duration}}
            fps={${fps}}
            compositionWidth={${width}}
            compositionHeight={${height}}
            style={{ width: '100%', height: '100%' }}
            controls
            loop
            acknowledgeRemotionLicense
            inputProps={{}}
            onFrameUpdate={handleFrameUpdate}
          />
          {activeInteraction && (
            <InteractionOverlay 
              interaction={activeInteraction} 
              onComplete={handleInteractionComplete} 
            />
          )}
        </div>
      </ErrorBoundary>
    </div>
  );
};

const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);
`;

  // HTML file - minimal, let JS handle everything
  const indexHtml = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Video Preview</title>
    <script>
      window.global = window;
      window.process = { env: { NODE_ENV: 'development' } };
      window.setImmediate = window.setImmediate || ((fn) => setTimeout(fn, 0));
      window.clearImmediate = window.clearImmediate || clearTimeout;
    </script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body, #root { width: 100%; height: 100%; background: #000; color: #fff; font-family: system-ui, sans-serif; }
    </style>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

  // Filter out any conflicting files that might confuse Sandpack
  // Also normalize file paths to ensure VideoScene.tsx is properly named
  const safeFiles = Object.entries(files).reduce((acc, [path, content]) => {
    // Remove App.js/tsx, index.js/tsx, main.js/tsx, or package.json if the AI generated them by mistake
    if (!path.match(/(^|\/)(App|index|main)\.(js|tsx|ts|jsx)$/) && !path.endsWith('package.json')) {
      // Normalize path to ensure it starts with /
      let normalizedPath = path.startsWith('/') ? path : `/${path}`;
      acc[normalizedPath] = content;
    }
    return acc;
  }, {} as Record<string, string>);

  // Find the main video file (VideoScene or alternatives) regardless of directory
  let mainFilePath: string | undefined;
  
  // 1. Look for explicit VideoScene anywhere
  mainFilePath = Object.keys(safeFiles).find(path => path.match(/\/VideoScene\.(tsx|ts|jsx|js)$/));

  // 2. If not found, look for common alternatives anywhere
  if (!mainFilePath) {
    const variants = ['Composition', 'Scene', 'Main', 'Video', 'MyVideo'];
    for (const variant of variants) {
      const found = Object.keys(safeFiles).find(path => 
        path.match(new RegExp(`/${variant}\\.(tsx|ts|jsx|js)$`))
      );
      if (found) {
        mainFilePath = found;
        break;
      }
    }
  }

  // 3. Move main file to /VideoScene.tsx
  if (mainFilePath) {
    const content = safeFiles[mainFilePath];
    delete safeFiles[mainFilePath];
    safeFiles['/VideoScene.tsx'] = content;
  }

  // Post-process files to fix common AI mistakes (in all files)
  Object.keys(safeFiles).forEach(path => {
    let content = safeFiles[path];
    let modified = false;

    // CRITICAL: Check file size - reject files over 50KB (likely LLM hallucinating massive data)
    const fileSizeBytes = new Blob([content]).size;
    if (fileSizeBytes > MAX_FILE_SIZE_BYTES) {
      console.error(`[SandpackVideoPlayer] ${path}: File too large (${(fileSizeBytes / 1024).toFixed(1)}KB > ${MAX_FILE_SIZE_BYTES / 1024}KB) - replacing with fallback`);
      // Replace with minimal fallback component
      const componentName = path.replace(/^\//, '').replace(/\.(tsx|ts)$/, '');
      safeFiles[path] = `import React from 'react';
import { useCurrentFrame, interpolate, AbsoluteFill } from 'remotion';

export const ${componentName} = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 30], [0, 1], { extrapolateRight: 'clamp' });
  
  return (
    <AbsoluteFill style={{ background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ opacity, color: '#99FB40', fontSize: 32, fontFamily: 'system-ui', textAlign: 'center' }}>
        ${componentName.replace(/Scene$/, '')}
      </div>
    </AbsoluteFill>
  );
};
`;
      return; // Skip further processing for this file
    }

    // Fix 0: Handle common AI code generation issues in ALL tsx/ts files
    if (path.endsWith('.tsx') || path.endsWith('.ts')) {
      // 0-pre: Strip markdown code blocks
      if (content.includes('```')) {
        content = content.replace(/```(?:tsx?|jsx?|typescript|javascript)?\n?/g, '');
        console.log(`[SandpackVideoPlayer] ${path}: Stripped markdown code fences`);
        modified = true;
      }
      
      // 0-react: Ensure React is imported (needed for our injected hooks)
      if (!content.match(/import\s+React\s+/)) {
        // Check if there are any imports
        if (content.match(/^import/m)) {
            content = content.replace(/^import/m, 'import React from "react";\nimport');
        } else {
            content = 'import React from "react";\n' + content;
        }
        console.log(`[SandpackVideoPlayer] ${path}: Added missing React import`);
        modified = true;
      }

      
      
      // Remove trailing explanatory text after component ends (AI sometimes adds this)
      // Look for pattern: }; followed by newline and text starting with "This is" or similar
      const trailingTextMatch = content.match(/(\};\s*\n)\s*(This is|The above|Here's|Note:|I've|The component|This component|Each |The full)/i);
      if (trailingTextMatch) {
        const cutIndex = content.indexOf(trailingTextMatch[0]) + trailingTextMatch[1].length;
        content = content.slice(0, cutIndex);
        console.log(`[SandpackVideoPlayer] ${path}: Stripped trailing explanatory text`);
        modified = true;
      }
      
      // 0-audio: CRITICAL - Remove ALL Audio imports from remotion to prevent module resolution error
      // Sandpack CANNOT resolve Remotion's internal Audio module (absolute-src.js error)
      // We inject our own custom Audio component instead
      
      // Step 1: Remove ANY import of Audio from remotion (all variations)
      // This MUST happen before any other processing
      if (content.includes('Audio')) {
        // Remove standalone Audio import
        content = content.replace(
          /import\s*\{\s*Audio\s*\}\s*from\s*['"]remotion['"];?\n?/g,
          ''
        );
        
        // Remove Audio from multi-imports (Audio, X or X, Audio)
        content = content.replace(
          /(import\s*\{[^}]*)\bAudio\s*,\s*/g,
          '$1'
        );
        content = content.replace(
          /(import\s*\{[^}]*)\s*,\s*Audio\b/g,
          '$1'
        );
        
        // Also remove Audio import from @remotion packages (just in case)
        content = content.replace(
          /import\s*\{[^}]*Audio[^}]*\}\s*from\s*['"]@remotion\/[^'"]+['"];?\n?/g,
          ''
        );

        // Step 2: Ensure hooks are imported for custom Audio component
        const hasRemotionImport = content.includes("from 'remotion'") || content.includes('from "remotion"');
        
        if (hasRemotionImport) {
          // Add useCurrentFrame if missing
          if (!content.includes('useCurrentFrame')) {
            content = content.replace(
              /import\s*\{([^}]*)\}\s*from\s*['"]remotion['"]/,
              'import { $1, useCurrentFrame } from "remotion"'
            );
          }
          // Add useVideoConfig if missing  
          if (!content.includes('useVideoConfig')) {
            content = content.replace(
              /import\s*\{([^}]*)\}\s*from\s*['"]remotion['"]/,
              'import { $1, useVideoConfig } from "remotion"'
            );
          }
        } else {
          // No remotion import at all - add one
          content = 'import { useCurrentFrame, useVideoConfig, AbsoluteFill, Sequence, interpolate, spring } from "remotion";\n' + content;
        }

        // Add our custom Audio component AFTER imports
        if (!content.includes('// Custom Audio component')) {
          const customAudio = `
// Custom Audio component (Remotion Audio incompatible with Sandpack)
const Audio = ({ src }: { src: string }) => {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeoutRef = React.useRef<any>(null);
  
  // Effect for syncing and playback control (runs every frame)
  React.useEffect(() => {
    if (!audioRef.current || !src || src.includes('PLACEHOLDER')) return;
    
    const audio = audioRef.current;
    const targetTime = frame / fps;
    
    // 1. Sync time if drifted (tightened tolerance to 0.1s)
    if (Math.abs(audio.currentTime - targetTime) > 0.1) {
      audio.currentTime = targetTime;
    }
    
    // 2. Play audio since we are receiving frame updates
    if (audio.paused) {
      // FIX: Prevent duplicate audio playback (Ghost Audio)
      // Check if this same URL is already being played by another element
      if (typeof window !== 'undefined') {
        const w = window as any;
        if (!w.__audioSourceMap) w.__audioSourceMap = {};
        
        const existingAudio = w.__audioSourceMap[src];
        if (existingAudio && existingAudio !== audio) {
          // Found a duplicate/ghost player for this source - pause it!
          console.log('[Audio] Pausing duplicate audio source for:', src);
          existingAudio.pause();
        }
        // Register ourselves as the active player for this source
        w.__audioSourceMap[src] = audio;
      }

      audio.play().catch(() => {});
    }
    
    // 3. Clear existing pause timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    // 4. Set a timeout to pause audio if no new frame is received (video paused)
    // Tolerance: 2.5 frames buffer to prevent stutter
    const timeoutMs = (1000 / fps) * 2.5;
    
    timeoutRef.current = setTimeout(() => {
      if (!audio.paused) {
        audio.pause();
      }
    }, timeoutMs);
    
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [frame, fps, src]);

  // Effect for unmount cleanup only
  React.useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        // Cleanup global map
        if (typeof window !== 'undefined') {
           const w = window as any;
           if (w.__audioSourceMap && w.__audioSourceMap[src] === audioRef.current) {
             delete w.__audioSourceMap[src];
           }
        }
      }
    };
  }, [src]);
  
  if (!src || src.includes('PLACEHOLDER')) return null;
  return <audio ref={audioRef} src={src} preload="auto" style={{ display: 'none' }} />;
};
`;
          // Insert after the last import statement
          const lastImportMatch = content.match(/^(import\s+.+from\s+['"][^'"]+['"];?\s*\n)+/m);
          if (lastImportMatch) {
            const insertPos = lastImportMatch.index! + lastImportMatch[0].length;
            content = content.slice(0, insertPos) + customAudio + content.slice(insertPos);
          } else {
            // No imports found, add at top
            content = customAudio + content;
          }
        }
        console.log(`[SandpackVideoPlayer] ${path}: Replaced Remotion Audio with custom component`);
        modified = true;
      }
      
      // 0-layout: CRITICAL FIX - Ensure AbsoluteFill has proper centering styles
      // AI often forgets to add display:flex and centering, causing content to be in corner
      if (content.includes('<AbsoluteFill')) {
        // Fix AbsoluteFill without proper centering styles
        content = content.replace(
          /<AbsoluteFill\s+style=\{\{\s*background:\s*['"]#000['"]\s*\}\}/g,
          `<AbsoluteFill style={{ background: '#000', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 60 }}`
        );
        // Also fix variations with just background
        content = content.replace(
          /<AbsoluteFill\s+style=\{\{([^}]*?)background:\s*['"]#000['"]([^}]*?)\}\}>/g,
          (match, before, after) => {
            // Check if it already has display: flex
            if (match.includes('display:') || match.includes("display:")) {
              return match; // Already has display, don't modify
            }
            return `<AbsoluteFill style={{${before}background: '#000', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 60${after}}}>`;
          }
        );
        console.log(`[SandpackVideoPlayer] ${path}: Ensured AbsoluteFill has centering styles`);
        modified = true;
      }
      
      // 0a: Remove duplicate fps declarations
      const fpsDeclarationRegex = /const\s*\{\s*fps\s*\}\s*=\s*useVideoConfig\(\);?\s*\n?/g;
      const fpsMatches = content.match(fpsDeclarationRegex);
      if (fpsMatches && fpsMatches.length > 1) {
        let firstFound = false;
        content = content.replace(fpsDeclarationRegex, (match) => {
          if (!firstFound) {
            firstFound = true;
            return match;
          }
          return '';
        });
        console.log(`[SandpackVideoPlayer] ${path}: Removed ${fpsMatches.length - 1} duplicate fps declarations`);
        modified = true;
      }
      
      // 0b: Remove duplicate frame declarations
      const frameDeclarationRegex = /const\s+frame\s*=\s*useCurrentFrame\(\);?\s*\n?/g;
      const frameMatches = content.match(frameDeclarationRegex);
      if (frameMatches && frameMatches.length > 1) {
        let firstFound = false;
        content = content.replace(frameDeclarationRegex, (match) => {
          if (!firstFound) {
            firstFound = true;
            return match;
          }
          return '';
        });
        console.log(`[SandpackVideoPlayer] ${path}: Removed ${frameMatches.length - 1} duplicate frame declarations`);
        modified = true;
      }
      
      // 0c: Fix helper components that use 'frame' without declaring it
      // Pattern: const HelperName = (...) => { ... frame ... } without useCurrentFrame
      // Find arrow function components that use 'frame' but don't have useCurrentFrame inside
      const helperComponentRegex = /const\s+(\w+)\s*=\s*\([^)]*\)\s*=>\s*\{/g;
      let helperMatch;
      
      while ((helperMatch = helperComponentRegex.exec(content)) !== null) {
        const [fullMatch, componentName] = helperMatch;
        const bodyStartPos = helperMatch.index + fullMatch.length;
        
        // Extract the function body (find matching closing brace)
        let braceCount = 1;
        let bodyEndPos = bodyStartPos;
        while (braceCount > 0 && bodyEndPos < content.length) {
          if (content[bodyEndPos] === '{') braceCount++;
          if (content[bodyEndPos] === '}') braceCount--;
          bodyEndPos++;
        }
        const body = content.slice(bodyStartPos, bodyEndPos - 1);
        
        // Check if body uses 'frame' but doesn't have useCurrentFrame
        const usesFrame = /\bframe\b/.test(body) && !/frame\s*[:=]/.test(body.split('\n')[0] || '');
        const hasUseCurrentFrame = /useCurrentFrame\(\)/.test(body);
        const usesFps = /\bfps\b/.test(body);
        const hasUseVideoConfig = /useVideoConfig\(\)/.test(body);
        
        if (usesFrame && !hasUseCurrentFrame) {
          // Need to inject useCurrentFrame AFTER the arrow function opening brace
          let injection = '\n  const frame = useCurrentFrame();';
          if (usesFps && !hasUseVideoConfig) {
            injection += '\n  const { fps } = useVideoConfig();';
          }
          
          // Insert right after the opening { of the arrow function body
          content = content.slice(0, bodyStartPos) + injection + content.slice(bodyStartPos);
          console.log(`[SandpackVideoPlayer] ${path}: Injected hooks into helper component ${componentName}`);
          modified = true;
          // Reset regex since we modified content
          helperComponentRegex.lastIndex = 0;
        }
      }
    }

    // Fix 1: Remove Composition wrapper if present (causes error in Player)
    if (content.includes('<Composition') && content.includes('</Composition>')) {
      content = content
        .replace(/<Composition[^>]*>/g, '<React.Fragment>')
        .replace(/<\/Composition>/g, '</React.Fragment>');
      modified = true;
    }

    // Fix 2: Ensure VideoScene is a named export if this is the main file
    if (path === '/VideoScene.tsx') {
      // First check if VideoScene export already exists
      const hasVideoSceneExport = content.includes('export const VideoScene') || 
                                   content.includes('export { VideoScene }') ||
                                   content.includes('export {VideoScene}');
      
      if (!hasVideoSceneExport) {
        // Try to find what component is being exported or defined
        let componentName: string | null = null;
        
        // Pattern 1: export default ComponentName
        const defaultExportMatch = content.match(/export\s+default\s+(\w+)\s*;?/);
        if (defaultExportMatch) {
          componentName = defaultExportMatch[1];
        }
        
        // Pattern 2: export default function ComponentName
        if (!componentName) {
          const defaultFuncMatch = content.match(/export\s+default\s+function\s+(\w+)/);
          if (defaultFuncMatch) {
            componentName = defaultFuncMatch[1];
          }
        }
        
        // Pattern 3: const ComponentName = ... (look for main component)
        if (!componentName) {
          const constMatch = content.match(/const\s+(\w+)\s*=\s*\([^)]*\)\s*=>\s*\{[\s\S]*<AbsoluteFill/);
          if (constMatch) {
            componentName = constMatch[1];
          }
        }
        
        // Pattern 4: Just find any exported const component
        if (!componentName) {
          const exportConstMatch = content.match(/export\s+const\s+(\w+)\s*[:=]/);
          if (exportConstMatch && exportConstMatch[1] !== 'VideoScene') {
            componentName = exportConstMatch[1];
          }
        }
        
        if (componentName && componentName !== 'VideoScene') {
          // Add VideoScene alias export
          content += `\n\n// Auto-generated export alias\nexport const VideoScene = ${componentName};\n`;
          console.log(`[SandpackVideoPlayer] ${path}: Added VideoScene export alias for ${componentName}`);
          modified = true;
        } else if (!componentName) {
          // Last resort: wrap everything in a VideoScene component
          console.warn(`[SandpackVideoPlayer] ${path}: Could not find component to export as VideoScene`);
        }
      }

      // Fix 3: Add fps parameter to spring() calls that are missing it
      // This is a critical fix for Remotion runtime errors
      if (content.includes('spring(') && !content.includes('useVideoConfig')) {
        // Add useVideoConfig import if missing
        if (!content.includes('useVideoConfig')) {
          content = content.replace(
            /from ['"]remotion['"]/,
            (match) => match.replace(/['"]$/, ', useVideoConfig$&')
          );
        }
        // Add fps extraction at component top
        const componentMatch = content.match(/(export const VideoScene[^{]*{)/);
        if (componentMatch) {
          content = content.replace(
            componentMatch[0],
            `${componentMatch[0]}\n  const { fps } = useVideoConfig();`
          );
        }
        modified = true;
      }
      
      // Fix 4: Add fps to spring() calls that don't have it
      if (content.includes('spring({') && content.includes('useVideoConfig')) {
        // Match spring calls without fps parameter
        content = content.replace(
          /spring\(\{\s*(?!fps)([^}]+)\}/g,
          (match, params) => `spring({ fps, ${params}}`
        );
        modified = true;
      }
      
      // Fix 5: Replace legacy audio placeholder with actual base64 data URI
      if (content.includes('__AUDIO_URL_PLACEHOLDER__')) {
        if (hydratedAudioDataUri) {
          console.log('[SandpackVideoPlayer] Replacing legacy audio placeholder with data URI (length:', hydratedAudioDataUri.length, ')');
          content = content.replace(/__AUDIO_URL_PLACEHOLDER__/g, hydratedAudioDataUri);
          modified = true;
        } else {
          console.warn('[SandpackVideoPlayer] Legacy audio placeholder found but no audioDataUri provided!');
        }
      }
    }
    
    // Fix 6: Replace multi-scene audio placeholders with actual data URIs
    // Format: __AUDIO_PLACEHOLDER__{sceneId}__
    // If no data URI available, REMOVE the entire <Audio> or <Sequence> containing it
    if (content.includes('__AUDIO_PLACEHOLDER__')) {
      // First, try to replace placeholders with actual data URIs
      const placeholderRegex = /__AUDIO_PLACEHOLDER__([^_]+)__/g;
      let match;
      const processedPlaceholders = new Set<string>();
      
      // Collect all placeholders first to avoid regex issues during replacement
      const allMatches: Array<{full: string, sceneId: string}> = [];
      while ((match = placeholderRegex.exec(content)) !== null) {
        if (!processedPlaceholders.has(match[0])) {
          allMatches.push({ full: match[0], sceneId: match[1] });
          processedPlaceholders.add(match[0]);
        }
      }
      
      for (const { full, sceneId } of allMatches) {
        const dataUri = hydratedAudioMap[sceneId];
        if (dataUri) {
          content = content.replace(new RegExp(full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), dataUri);
          console.log(`[SandpackVideoPlayer] Replaced audio placeholder for scene ${sceneId}`);
          modified = true;
        } else {
          console.warn(`[SandpackVideoPlayer] No audio data for scene ${sceneId}, removing Audio elements`);
          // Remove entire <Audio src="__AUDIO_PLACEHOLDER__sceneId__" /> elements
          const audioElementRegex = new RegExp(`<Audio[^>]*src=["']${full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*/?>`, 'g');
          content = content.replace(audioElementRegex, '{/* Audio removed - no data */}');
          // Also remove any Sequence wrappers that only contain this audio
          const sequenceWithAudioRegex = new RegExp(`<Sequence[^>]*>[\\s\\n]*<Audio[^>]*src=["']${full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*/?>\\s*</Sequence>`, 'g');
          content = content.replace(sequenceWithAudioRegex, '{/* Audio sequence removed - no data */}');
          modified = true;
        }
      }
    }

    if (modified) {
      safeFiles[path] = content;
    }
  });

  // Ensure /VideoScene.tsx exists as a fallback if everything failed
  if (!safeFiles['/VideoScene.tsx']) {
    safeFiles['/VideoScene.tsx'] = `
      import React from 'react';
      import { AbsoluteFill } from 'remotion';
      
      export const VideoScene = () => {
        return (
          <AbsoluteFill style={{ backgroundColor: 'black', alignItems: 'center', justifyContent: 'center' }}>
            <h1 style={{ color: 'white' }}>Video generation failed to produce a valid component.</h1>
          </AbsoluteFill>
        );
      };
    `;
  }

  const allFiles = {
    ...safeFiles,
    '/index.tsx': { code: entryFile, hidden: true },
    '/public/index.html': { code: indexHtml, hidden: true }, // Standard React template location
    '/package.json': {
      code: JSON.stringify({
        name: "virtual-studio",
        main: "/index.tsx",
        dependencies: finalDependencies,
        browserslist: [">0.2%", "not dead", "not op_mini all"]
      }),
      hidden: true
    },
    '/App.js': { code: '', hidden: true }, 
  };


  return (
    <div 
      ref={containerRef}
      className={`w-full h-full flex flex-col bg-graphite-900 rounded-xl border border-graphite-700 overflow-hidden relative group ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-none' : ''
      }`}
    >
      {/* Controls Container - Top Right */}
      <div className="absolute top-4 right-4 z-50 flex items-center gap-2">
        {/* Regenerate Button */}
        {onRegenerate && (
          <button
            onClick={onRegenerate}
            className="bg-safety-orange/90 hover:bg-safety-orange text-graphite-900 px-3 py-2 rounded-lg font-medium text-sm transition-colors backdrop-blur-sm flex items-center gap-2"
            title="Regenerate Video"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Regenerate
          </button>
        )}

        {/* Editor Toggle Button */}
        <button
          onClick={() => setShowEditor(!showEditor)}
          className="bg-graphite-800/80 hover:bg-graphite-700 text-cloud-zinc p-2 rounded-lg border border-graphite-600 transition-colors backdrop-blur-sm"
          title={showEditor ? "Hide Code" : "Show Code"}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {showEditor ? (
              <path d="M18 6L6 18M6 6l12 12" />
            ) : (
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            )}
          </svg>
        </button>

        {/* Fullscreen Button */}
        <button
          onClick={toggleFullscreen}
          className="bg-graphite-800/80 hover:bg-graphite-700 text-cloud-zinc p-2 rounded-lg border border-graphite-600 transition-colors backdrop-blur-sm"
          title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {isFullscreen ? (
              <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
            ) : (
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            )}
          </svg>
        </button>
      </div>

      <SandpackProvider
        template="react"
        files={allFiles}
        customSetup={{
          dependencies: finalDependencies,
          entry: "/index.tsx"
        }}
        theme="dark"
        options={{
          skipEval: false,
          classes: {
            "sp-wrapper": "h-full w-full block",
            "sp-layout": "h-full w-full flex flex-col md:flex-row",
            "sp-preview": "h-full w-full flex-1",
            "sp-preview-iframe": "h-full w-full",
          }
        }}
      >
        <style>{`
          .sp-wrapper { height: 100% !important; width: 100% !important; }
          .sp-layout { height: 100% !important; width: 100% !important; }
          .sp-preview { height: 100% !important; display: flex !important; }
          .sp-preview-iframe { height: 100% !important; width: 100% !important; border: none !important; }
          .sp-stack { height: 100% !important; }
        `}</style>
        <SandpackLayout style={{ height: '100%', width: '100%' }}>
          {/* File Explorer & Code Editor */}
          {showEditor && (
            <div className="flex flex-col w-full md:w-1/3 border-b md:border-b-0 md:border-r border-graphite-700 h-1/2 md:h-full bg-graphite-900">
               <div className="h-1/3 border-b border-graphite-700 overflow-auto">
                  <SandpackFileExplorer />
               </div>
               <div className="flex-1 overflow-auto">
                  <SandpackCodeEditor showTabs={false} showLineNumbers={true} showInlineErrors={true} wrapContent={true} />
               </div>
            </div>
          )}
          
          {/* Preview / Player */}
          <div className="flex-1 h-full relative bg-black w-full">
             <SandpackPreview 
               showNavigator={false}
               showOpenInCodeSandbox={false}
               showRefreshButton={true}
               style={{ height: '100%', width: '100%' }}
             />
             <VideoPlayerController duration={duration} fps={fps} aspectRatio={aspectRatio} />
          </div>
        </SandpackLayout>
      </SandpackProvider>
    </div>
  );
};

export default SandpackVideoPlayer;
