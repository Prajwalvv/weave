// ============================================
// RYLVO - Base Scene Component
// Foundation for all scene types
// ============================================

import React, { CSSProperties } from 'react';
import { AbsoluteFill, Audio, useCurrentFrame, useVideoConfig, interpolate, spring } from 'remotion';

export interface BaseSceneProps {
  audioUrl?: string;
  background?: string | CSSProperties;
  children?: React.ReactNode;
  fadeIn?: boolean;
  fadeOut?: boolean;
}

export const BaseScene: React.FC<BaseSceneProps> = ({
  audioUrl,
  background = '#000',
  children,
  fadeIn = true,
  fadeOut = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Fade in animation (first 15 frames)
  const opacity = fadeIn
    ? interpolate(frame, [0, 15], [0, 1], { extrapolateRight: 'clamp' })
    : 1;

  // Fade out animation (last 15 frames)
  const fadeOutOpacity = fadeOut
    ? interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: 'clamp' })
    : 1;

  const finalOpacity = Math.min(opacity, fadeOutOpacity);

  const backgroundStyle: CSSProperties = typeof background === 'string'
    ? { background }
    : background;

  return (
    <AbsoluteFill style={{ ...backgroundStyle, opacity: finalOpacity }}>
      {audioUrl && <Audio src={audioUrl} />}
      {children}
    </AbsoluteFill>
  );
};
