// ============================================
// RYLVO - Video Agent
// Specialized agent for React/Remotion component generation
// ============================================

import { BaseAgent, AgentContext } from './BaseAgent';
import { Scene } from '../course-builder/types';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export interface ComponentCode {
  componentCode: string;
  componentName: string;
}

// RYLVO Design System - HIGH ENERGY / KINETIC / DARK MODE
const THEME = {
  background: '#050505', // Almost black
  accent: '#B0FB5D',     // Toxic Lime (High Visibility)
  primary: '#FFFFFF',
  secondary: '#888888',
};

const SCENE_TYPE_VISUAL_GUIDELINES = {
  // 1. THE HOOK (0-5s) - "Something changed."
  hype_intro: {
    background: '#050505',
    elements: ['MASSIVE typography', 'strobe effects', 'rapid keyword flashing'],
    style: 'Apple-style kinetic text. Fast. Aggressive. No narration needed.',
    icon: 'lightning bolt or mega-phone SVG (filled)',
  },
  // 2. THE REVEAL (5-15s) - "Here is the new feature."
  feature_reveal: {
    background: '#080808',
    elements: ['floating product UI', 'glassmorphism cards', 'glow gradients'],
    style: 'Sleek tech demo. Smooth camera pans. 3D perspective tilts.',
    icon: 'star or sparkle SVG',
  },
  // 3. THE FIX (15-25s) - "We fixed the bug."
  problem_solution: {
    background: '#050505',
    elements: ['red error terminal -> green success', 'shattering glass effect', 'checkmark explosion'],
    style: 'High contrast. Before/After split screen. Satisfying resolution.',
    icon: 'wrench or shield SVG',
  },
  // 4. THE STATS (25-30s) - "It is faster."
  metric_flash: {
    background: '#000000',
    elements: ['counting up numbers', 'bar charts growing rapidly', 'speedometer'],
    style: 'Big data visualization. Monospace fonts. Neon aesthetic.',
    icon: 'trending up graph SVG',
  },
  // 5. THE OUTRO (30s) - "Update now."
  cta_outro: {
    background: '#000000',
    elements: ['logo pulse', 'command line install text', 'social icons'],
    style: 'Clean brand finish. Glitch effect on text.',
    icon: 'download or heart SVG',
  },
  // Legacy support (mapped to new styles)
  introduction: { /* maps to hype_intro */
    background: '#050505',
    elements: ['MASSIVE typography', 'strobe effects', 'rapid keyword flashing'],
    style: 'Apple-style kinetic text. Fast. Aggressive.',
    icon: 'lightning bolt',
  },
  concept: { /* maps to feature_reveal */
    background: '#080808',
    elements: ['floating product UI', 'glassmorphism cards'],
    style: 'Sleek tech demo. 3D perspective.',
    icon: 'star',
  }, 
  example: { /* maps to problem_solution */
     background: '#050505',
     elements: ['terminal code scanning', 'syntax highlighting'],
     style: 'Cyberpunk terminal aesthetic.',
     icon: 'code',
  },
  practice: { /* maps to metric_flash */
     background: '#000000',
     elements: ['checklist completion', 'progress bars'],
     style: 'Gamified UI elements.',
     icon: 'target',
  },
  summary: { /* maps to cta_outro */
     background: '#000000',
     elements: ['logo pulse', 'install command'],
     style: 'Clean brand finish.',
     icon: 'download',
  }
};

export class VideoAgent extends BaseAgent {
  constructor(context: AgentContext = {}) {
    super('VideoAgent', context);
  }

  async generateSceneComponent(
    scene: Scene,
    sectionTitle: string,
    audioUrl?: string
  ): Promise<ComponentCode> {
    this.reportProgress('video', 0, 1, `Generating HYPE component: ${scene.title}`);

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error('OpenRouter API key not configured');
    }

    // Default to legacy mapping if new type not found
    const guidelines = SCENE_TYPE_VISUAL_GUIDELINES[scene.type] || SCENE_TYPE_VISUAL_GUIDELINES['feature_reveal'];
    
    // ... existing setup ...
    const componentName = `${scene.type.charAt(0).toUpperCase() + scene.type.slice(1)}Scene`;
    const actualDuration = scene.audio?.durationInFrames || scene.duration;
    const durationSeconds = (actualDuration / 30).toFixed(1);

    // Pre-calculate audio tag
    const audioTag = audioUrl 
      ? '<Audio src="__AUDIO_PLACEHOLDER__' + scene.id + '__" />' 
      : 'No audio';

    const prompt = this.buildPrompt(sectionTitle, scene, actualDuration, durationSeconds, guidelines, componentName, audioTag);

    try {
      const componentCode = await this.retry(async () => {
        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            'X-Title': 'Rylvo Video Agent',
          },
          body: JSON.stringify({
            model: 'anthropic/claude-3.5-sonnet',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
            max_tokens: 2000, // REDUCED: Prevent massive code generation (was 3000)
          }),
        });

        if (!response.ok) {
          const error = await response.text();
          throw new Error(`OpenRouter API error: ${error}`);
        }

        const data = await response.json();
        let code = data.choices[0]?.message?.content;

        if (!code) {
          throw new Error('No content in API response');
        }

        // Clean up markdown code blocks
        code = code.trim();
        if (code.startsWith('```typescript') || code.startsWith('```tsx')) {
          code = code.replace(/```(?:typescript|tsx)\n?/g, '').replace(/```\n?$/g, '');
        } else if (code.startsWith('```')) {
          code = code.replace(/```\n?/g, '').replace(/```\n?$/g, '');
        }

        return code;
      });

      const validatedCode = this.fixCommonIssues(componentCode);

      this.reportProgress('video', 1, 1, 'Component generated successfully');
      return {
        componentCode: validatedCode,
        componentName,
      };
    } catch (error) {
      this.handleError(error as Error, { scene, sectionTitle }, false);
      throw error;
    }
  }

  private buildPrompt(
    sectionTitle: string,
    scene: Scene,
    actualDuration: number,
    durationSeconds: string,
    guidelines: typeof SCENE_TYPE_VISUAL_GUIDELINES[keyof typeof SCENE_TYPE_VISUAL_GUIDELINES],
    componentName: string,
    audioTag: string
  ): string {
    const lines = [
      'You are an expert at creating visually rich educational video components using React and Remotion.',
      '',
      '=== STRICT DESIGN SYSTEM ===',
      'BACKGROUND: Always #000000 (pure black)',
      'ACCENT: #99FB40 (bright green) - ALL text, icons, borders',
      'SECONDARY TEXT: rgba(255, 255, 255, 0.5) - only for subtle labels',
      'NO OTHER COLORS!',
      'NO EMOJIS - Never use emoji characters. Use SVG icons only.',
      'NO GLOW EFFECTS - Do NOT use box-shadow, text-shadow, or blur. SOLID colors only.',
      '',
      '=== SCREEN BOUNDARIES (CRITICAL) ===',
      "- Use overflow: 'hidden' on ALL containers",
      '- Keep content within safe margins (40-60px from edges)',
      '- Never animate elements off-screen',
      "- Use maxWidth: '90%' and maxHeight: '90%' for content areas",
      '',
      '=== ANIMATION STRATEGY (HYBRID) ===',
      '1. **DEFAULT: SVG & CSS (Native)**',
      '   - Use for: Diagrams, text, lists, code, 2D icons.',
      "   - Tools: absolute positioning, 'remotion' springs, SVG paths.",
      '   - Style: "Doodle" / "Technical Sketch" aesthetic using #99FB40 stroke.',
      '',
      '2. **COMPLEX 2D: Lottie (JSON)**',
      '   - Use for: Characters, intricate illustrations, complex motion.',
      '   - Tools: @remotion/lottie.',
      '   - Note: Use a placeholder Lottie URL if needed, or stick to SVG if no JSON is available.',
      '',
      '3. **3D SCENES: React Three Fiber (R3F)**',
      '   - Use ONLY if the topic is spatial/3D (e.g., "Perspective", "Volume", "Architecture").',
      '   - Tools: @react-three/fiber, @react-three/drei.',
      '   - Setup: Wrap in <ThreeCanvas width={width} height={height}><Scene /></ThreeCanvas>',
      '   - Note: You must define the ThreeCanvas component if you use it (see template).',
      '',
      '=== SCENE CONTEXT ===',
      'Section: ' + sectionTitle,
      'Scene: ' + scene.title,
      'Type: ' + scene.type,
      'Duration: ' + actualDuration + ' frames (' + durationSeconds + 's at 30fps)',
      '',
      'Script to visualize:',
      '"' + scene.script + '"',
      '',
      '=== VISUAL REQUIREMENTS FOR ' + scene.type.toUpperCase() + ' ===',
      'Elements: ' + guidelines.elements.join(', '),
      'Style: ' + guidelines.style,
      'Icon: ' + guidelines.icon,
      '',
      '=== DO NOT JUST SHOW TEXT! CREATE VISUALS ===',
      '1. SVG ICONS - Draw simple icons inline (circles, arrows, checkmarks, code brackets)',
      '   Example: <svg viewBox="0 0 24 24" style={{width:48,height:48}}><circle cx="12" cy="12" r="10" stroke="#99FB40" fill="none" strokeWidth="2"/></svg>',
      '',
      '2. ANIMATED ELEMENTS - Everything should move purposefully',
      '   - Icons: scale in with spring(), pulse with sin wave',
      '   - Text: fade in word-by-word or character-by-character',
      '   - Lines/connectors: draw themselves with interpolate()',
      '',
      '3. TIMING - Sync visuals to narration',
      '   - Break script into segments, show visuals for each',
      '   - Text appears 100ms BEFORE spoken',
      '   - Use Sequence for timed sections',
      '',
      '=== AUDIO ===',
      audioTag,
      '',
      '=== COMPONENT TEMPLATE ===',
      "import React from 'react';",
      "import { useCurrentFrame, useVideoConfig, interpolate, spring, AbsoluteFill, Sequence, Audio } from 'remotion';",
      "import { Lottie } from '@remotion/lottie'; // If needed",
      "import { Canvas } from '@react-three/fiber'; // If needed",
      "import { Center, Text3D } from '@react-three/drei'; // If needed",
      '',
      '// Standard Animated Icon',
      'const Icon = ({ delay = 0, children }: { delay?: number; children: React.ReactNode }) => {',
      '  const frame = useCurrentFrame();',
      '  const { fps } = useVideoConfig();',
      '  const scale = spring({ fps, frame: frame - delay, from: 0, to: 1, config: { damping: 12 } });',
      '  return (',
      '    <div style={{',
      "      transform: 'scale(' + scale + ')',",
      "      color: '#99FB40'",
      '    }}>',
      '      {children}',
      '    </div>',
      '  );',
      '};',
      '',
      '// Typed Text',
      'const TypedText = ({ text, startFrame }: { text: string; startFrame: number }) => {',
      '  const frame = useCurrentFrame();',
      '  const chars = Math.floor((frame - startFrame) / 2);',
      "  return <span style={{ color: '#99FB40' }}>{text.slice(0, Math.max(0, chars))}</span>;",
      '};',
      '',
      'export const ' + componentName + ' = ({ audioUrl }: { audioUrl?: string }) => {',
      '  const frame = useCurrentFrame();',
      '  const { fps, durationInFrames, width, height } = useVideoConfig();',
      '',
      '  return (',
      "    <AbsoluteFill style={{ background: '#000', fontFamily: 'system-ui' }}>",
      '      {audioUrl && <Audio src={audioUrl} />}',
      '',
      '      {/* CONTENT HERE */}',
      '    </AbsoluteFill>',
      '  );',
      '};',
      '',
      '=== CRITICAL: CODE SIZE LIMIT ===',
      'Your component MUST be under 2000 tokens / ~50KB. DO NOT:',
      '- Embed large data arrays or JSON objects',
      '- Include lengthy code examples (show max 5-10 lines)',
      '- Generate repetitive animation sequences',
      '- Create excessive SVG paths or complex shapes',
      'Keep it SIMPLE - use animations and minimal text, not walls of content.',
      '',
      '=== CRITICAL: CODE STRINGS WITH PYTHON ===',
      'When showing Python code examples in template literals, ESCAPE the $ in f-strings:',
      'WRONG: `print(f"Value: ${x:.2f}")` - JS will try to interpolate ${x:.2f}',
      'RIGHT: `print(f"Value: \\${x:.2f}")` - Escaped, renders as ${x:.2f}',
      '',
      '=== VALIDATION CHECKLIST (verify before outputting) ===',
      '[ ] Code is UNDER 150 lines total',
      '[ ] NO Audio import from remotion (we inject custom Audio)',
      '[ ] Background is #000000',
      '[ ] All text/icons are #99FB40',
      '[ ] fps extracted from useVideoConfig()',
      '[ ] All spring() calls have fps parameter',
      '[ ] Animations are synced to script timing',
      '[ ] Visual icons/elements represent the content (not just text boxes)',
      '[ ] Named export: export const ' + componentName,
      '[ ] If using Three.js, wrap in <Canvas> with clear background',
      '[ ] Python f-strings in code examples have \\$ not $',
      '',
      'Generate ONLY the TypeScript/React code. No JSON, no markdown.',
    ];
    return lines.join('\n');
  }

  fixCommonIssues(code: string): string {
    let fixed = code;

    // Ensure fps is extracted from useVideoConfig
    if (fixed.includes('spring(') && !fixed.includes('const { fps } = useVideoConfig()')) {
      const insertPoint = fixed.indexOf('const frame = useCurrentFrame();');
      if (insertPoint !== -1) {
        fixed = fixed.slice(0, insertPoint + 'const frame = useCurrentFrame();'.length) +
                '\n  const { fps } = useVideoConfig();' +
                fixed.slice(insertPoint + 'const frame = useCurrentFrame();'.length);
      }
    }

    // Add fps to spring calls that don't have it
    fixed = fixed.replace(/spring\(\{\s*(?!fps)([^}]+)\}/g, (match, params) => {
      return `spring({ fps, ${params}}`;
    });

    // Fix Python f-string syntax inside JS template literals
    // The issue: Python f-strings like ${var} conflict with JS template literal ${} syntax
    // Example: print(f"Price: ${price[0]:,.2f}") - the ${} is Python, not JS
    // Solution: Escape $ to \$ inside template literals that contain Python code
    fixed = fixed.replace(/`([\s\S]*?)`/g, (match, content) => {
      // Check if this looks like it contains Python code (print, def, import, etc.)
      const hasPythonCode = /\b(print\s*\(|def |import |from |class |if |for |while |elif |else:|\.predict\(|\.fit\()/.test(content);
      if (!hasPythonCode) return match;
      
      // Escape ALL ${...} patterns inside Python code blocks
      // Python f-strings use ${} which conflicts with JS template literals
      const escaped = content.replace(/\$\{/g, '\\${');
      return '`' + escaped + '`';
    });

    return fixed;
  }

  async validateComponent(code: string): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!code.includes('export const')) {
      errors.push('Component must use named export');
    }

    if (!code.includes('useCurrentFrame')) {
      errors.push('Component should use useCurrentFrame hook');
    }

    if (code.includes('spring(') && !code.includes('fps')) {
      errors.push('spring() calls must include fps parameter');
    }

    if (!code.includes('AbsoluteFill')) {
      errors.push('Component should use AbsoluteFill for layout');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
