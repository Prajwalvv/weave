// ============================================
// RYLVO - Sync Timeline Generator Agent
// Creates frame-accurate sync timeline from audio data
// AUDIO-FIRST PIPELINE: Runs after voice, before video
// ============================================

import { AudioData, SyncPoint, WordTimestamp } from '../types';

const FPS = 30;

export interface SyncTimeline {
  totalFrames: number;
  totalDuration: number;
  fps: number;
  segments: TimelineSegment[];
  keyframes: Keyframe[];
}

export interface TimelineSegment {
  id: string;
  startFrame: number;
  endFrame: number;
  startTime: number;
  endTime: number;
  type: 'intro' | 'content' | 'example' | 'summary' | 'transition';
  narration: string;
  visualElements: VisualElement[];
}

export interface VisualElement {
  id: string;
  type: 'text' | 'image' | 'code' | 'shape' | 'animation';
  content: string;
  enterFrame: number;
  exitFrame: number;
  animation: {
    enter: string;
    exit: string;
    duration: number;
  };
  position: {
    x: number | 'center';
    y: number | 'center';
  };
  style?: Record<string, string | number>;
}

export interface Keyframe {
  frame: number;
  time: number;
  actions: KeyframeAction[];
}

export interface KeyframeAction {
  elementId: string;
  property: string;
  value: number | string;
  easing?: string;
}

export function generateSyncTimeline(
  script: string,
  audioData: AudioData
): SyncTimeline {
  const segments = generateSegments(script, audioData);
  const keyframes = generateKeyframes(audioData.syncPoints, segments);

  return {
    totalFrames: audioData.durationInFrames,
    totalDuration: audioData.duration,
    fps: FPS,
    segments,
    keyframes,
  };
}

function generateSegments(script: string, audioData: AudioData): TimelineSegment[] {
  const segments: TimelineSegment[] = [];
  const sentences = script.split(/[.!?]+/).filter(s => s.trim().length > 0);
  
  if (sentences.length === 0) return segments;

  const framesPerSentence = Math.floor(audioData.durationInFrames / sentences.length);
  let currentFrame = 0;
  let segmentId = 0;

  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i].trim();
    const startFrame = currentFrame;
    const endFrame = Math.min(currentFrame + framesPerSentence, audioData.durationInFrames);
    
    // Determine segment type based on position and content
    let type: TimelineSegment['type'] = 'content';
    if (i === 0) {
      type = 'intro';
    } else if (i === sentences.length - 1) {
      type = 'summary';
    } else if (sentence.toLowerCase().includes('example') || 
               sentence.toLowerCase().includes('let\'s look') ||
               sentence.toLowerCase().includes('for instance')) {
      type = 'example';
    }

    // Generate visual elements for this segment
    const visualElements = generateVisualElements(sentence, startFrame, endFrame, segmentId);

    segments.push({
      id: `segment-${segmentId}`,
      startFrame,
      endFrame,
      startTime: (startFrame / FPS) * 1000,
      endTime: (endFrame / FPS) * 1000,
      type,
      narration: sentence,
      visualElements,
    });

    currentFrame = endFrame;
    segmentId++;
  }

  return segments;
}

function generateVisualElements(
  narration: string,
  startFrame: number,
  endFrame: number,
  segmentId: number
): VisualElement[] {
  const elements: VisualElement[] = [];
  const duration = endFrame - startFrame;
  
  // Always add the main text element
  elements.push({
    id: `text-${segmentId}`,
    type: 'text',
    content: extractKeyPhrase(narration),
    enterFrame: startFrame + 5, // Slight delay for anticipation
    exitFrame: endFrame - 5,
    animation: {
      enter: 'fade_in',
      exit: 'fade_out',
      duration: 15,
    },
    position: { x: 'center', y: 'center' },
    style: {
      fontSize: 48,
      fontWeight: 600,
    },
  });

  // Add code block if narration mentions code
  if (hasCodeReference(narration)) {
    elements.push({
      id: `code-${segmentId}`,
      type: 'code',
      content: extractCodeContext(narration),
      enterFrame: startFrame + 15,
      exitFrame: endFrame - 10,
      animation: {
        enter: 'slide_in',
        exit: 'slide_out',
        duration: 20,
      },
      position: { x: 'center', y: 400 },
      style: {
        fontSize: 16,
        fontFamily: 'monospace',
      },
    });
  }

  // Add image placeholder if narration mentions visual
  if (hasVisualReference(narration)) {
    elements.push({
      id: `image-${segmentId}`,
      type: 'image',
      content: `visual-${segmentId}`,
      enterFrame: startFrame + 10,
      exitFrame: endFrame - 5,
      animation: {
        enter: 'zoom_in',
        exit: 'fade_out',
        duration: 20,
      },
      position: { x: 'center', y: 300 },
    });
  }

  return elements;
}

function generateKeyframes(
  syncPoints: SyncPoint[],
  segments: TimelineSegment[]
): Keyframe[] {
  const keyframes: Keyframe[] = [];
  const keyframeMap = new Map<number, KeyframeAction[]>();

  // Add keyframes from sync points
  for (const syncPoint of syncPoints) {
    const frame = syncPoint.frame;
    if (!keyframeMap.has(frame)) {
      keyframeMap.set(frame, []);
    }
    
    keyframeMap.get(frame)!.push({
      elementId: syncPoint.action.target,
      property: 'opacity',
      value: 1,
      easing: 'ease-out',
    });
  }

  // Add keyframes for segment transitions
  for (const segment of segments) {
    // Enter keyframe
    if (!keyframeMap.has(segment.startFrame)) {
      keyframeMap.set(segment.startFrame, []);
    }
    
    for (const element of segment.visualElements) {
      keyframeMap.get(segment.startFrame)!.push({
        elementId: element.id,
        property: 'enter',
        value: 1,
        easing: 'ease-in-out',
      });
    }

    // Exit keyframe
    if (!keyframeMap.has(segment.endFrame)) {
      keyframeMap.set(segment.endFrame, []);
    }
    
    for (const element of segment.visualElements) {
      keyframeMap.get(segment.endFrame)!.push({
        elementId: element.id,
        property: 'exit',
        value: 0,
        easing: 'ease-in',
      });
    }
  }

  // Convert map to sorted array
  for (const [frame, actions] of keyframeMap) {
    keyframes.push({
      frame,
      time: (frame / FPS) * 1000,
      actions,
    });
  }

  return keyframes.sort((a, b) => a.frame - b.frame);
}

function extractKeyPhrase(narration: string): string {
  // Extract the most important 3-6 words
  const words = narration.split(/\s+/);
  if (words.length <= 6) return narration;
  
  // Find important words (capitalize, longer words)
  const importantWords = words.filter(w => 
    w.length > 4 || w[0] === w[0].toUpperCase()
  );
  
  if (importantWords.length >= 3) {
    return importantWords.slice(0, 5).join(' ');
  }
  
  return words.slice(0, 5).join(' ') + '...';
}

function hasCodeReference(text: string): boolean {
  const codeKeywords = ['code', 'function', 'import', 'export', 'const', 'let', 'var', 
                        'component', 'class', 'method', 'syntax', 'programming'];
  const lowerText = text.toLowerCase();
  return codeKeywords.some(keyword => lowerText.includes(keyword));
}

function hasVisualReference(text: string): boolean {
  const visualKeywords = ['look', 'see', 'show', 'diagram', 'image', 'picture', 
                          'illustration', 'example', 'visual', 'display'];
  const lowerText = text.toLowerCase();
  return visualKeywords.some(keyword => lowerText.includes(keyword));
}

function extractCodeContext(narration: string): string {
  // Generate placeholder code based on context
  if (narration.toLowerCase().includes('import')) {
    return "import React from 'react';";
  }
  if (narration.toLowerCase().includes('component')) {
    return "function Component() {\n  return <div>...</div>;\n}";
  }
  if (narration.toLowerCase().includes('function')) {
    return "function example() {\n  // code here\n}";
  }
  return "// Code example";
}
