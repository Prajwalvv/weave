// ============================================
// RYLVO - Corrector Agent
// Automatically fixes code issues detected by EvaluatorAgent
// Uses LLM for complex fixes, deterministic transforms for simple ones
// ============================================

import { BaseAgent, AgentContext } from './BaseAgent';
import { ValidationResult, ValidationError } from './EvaluatorAgent';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export interface CorrectionResult {
  success: boolean;
  correctedCode: string;
  fixesApplied: string[];
  remainingErrors: ValidationError[];
}

export class CorrectorAgent extends BaseAgent {
  constructor(context: AgentContext = {}) {
    super('CorrectorAgent', context);
  }

  async correctCode(
    code: string,
    validationResult: ValidationResult,
    componentName: string
  ): Promise<CorrectionResult> {
    this.reportProgress('correction', 0, 1, `Fixing ${validationResult.errors.length} issues...`);

    let correctedCode = code;
    const fixesApplied: string[] = [];
    const remainingErrors: ValidationError[] = [];

    // First pass: Apply deterministic fixes
    for (const error of validationResult.errors) {
      const result = this.applyDeterministicFix(correctedCode, error);
      if (result.fixed) {
        correctedCode = result.code;
        fixesApplied.push(`[Deterministic] ${error.message}`);
      } else {
        remainingErrors.push(error);
      }
    }

    // Second pass: Use LLM for complex fixes if needed
    if (remainingErrors.length > 0) {
      try {
        const llmResult = await this.applyLLMFix(correctedCode, remainingErrors, componentName);
        if (llmResult.success) {
          correctedCode = llmResult.code;
          for (const error of remainingErrors) {
            fixesApplied.push(`[LLM] ${error.message}`);
          }
          remainingErrors.length = 0; // Clear remaining errors
        }
      } catch (error) {
        console.error('[CorrectorAgent] LLM fix failed:', error);
        // Keep remaining errors as-is
      }
    }

    this.reportProgress('correction', 1, 1, 
      remainingErrors.length === 0 ? 'All issues fixed' : `${remainingErrors.length} issues remain`
    );

    return {
      success: remainingErrors.length === 0,
      correctedCode,
      fixesApplied,
      remainingErrors,
    };
  }

  private applyDeterministicFix(code: string, error: ValidationError): { fixed: boolean; code: string } {
    let fixed = code;

    switch (error.type) {
      case 'syntax':
        // Fix Python f-strings in template literals
        if (error.message.includes('Python f-string')) {
          fixed = this.fixPythonFStrings(code);
          return { fixed: fixed !== code, code: fixed };
        }
        break;

      case 'import':
        // Fix missing fps/useVideoConfig
        if (error.message.includes('spring()') && error.message.includes('useVideoConfig')) {
          fixed = this.addUseVideoConfig(code);
          return { fixed: fixed !== code, code: fixed };
        }
        
        // Fix missing Remotion imports
        if (error.message.includes('Missing Remotion imports')) {
          fixed = this.addRemotionImports(code);
          return { fixed: fixed !== code, code: fixed };
        }
        break;

      case 'hook':
        // Fix missing useCurrentFrame
        if (error.message.includes('useCurrentFrame')) {
          fixed = this.addUseCurrentFrame(code);
          return { fixed: fixed !== code, code: fixed };
        }
        break;

      case 'runtime':
        // Fix spring() without fps
        if (error.message.includes('spring()') && error.message.includes('fps')) {
          fixed = this.fixSpringFps(code);
          return { fixed: fixed !== code, code: fixed };
        }
        break;

      case 'export':
        // Fix missing named export
        if (error.message.includes('named export')) {
          // This is complex, defer to LLM
          return { fixed: false, code };
        }
        break;
    }

    return { fixed: false, code };
  }

  private fixPythonFStrings(code: string): string {
    // Find template literals containing Python code and escape ${} patterns
    return code.replace(/`([\s\S]*?)`/g, (match, content) => {
      const hasPythonCode = /\b(print\s*\(|def |import |from |class |\.predict\(|\.fit\()/.test(content);
      if (!hasPythonCode) return match;
      
      // Escape unescaped ${} patterns
      const escaped = content.replace(/(?<!\\)\$\{/g, '\\${');
      return '`' + escaped + '`';
    });
  }

  private addUseVideoConfig(code: string): string {
    // Add useVideoConfig to imports if not present
    if (!code.includes('useVideoConfig')) {
      code = code.replace(
        /import\s+{([^}]+)}\s+from\s+['"]remotion['"]/,
        (match, imports) => {
          return `import { ${imports.trim()}, useVideoConfig } from 'remotion'`;
        }
      );
    }

    // Add fps extraction if not present
    if (!code.includes('const { fps }') && !code.includes('const {fps}')) {
      const frameMatch = code.match(/const frame = useCurrentFrame\(\);/);
      if (frameMatch) {
        code = code.replace(
          'const frame = useCurrentFrame();',
          'const frame = useCurrentFrame();\n  const { fps } = useVideoConfig();'
        );
      }
    }

    return code;
  }

  private addRemotionImports(code: string): string {
    const requiredImports = ['useCurrentFrame', 'AbsoluteFill', 'Sequence'];
    const existingImportMatch = code.match(/import\s+{([^}]+)}\s+from\s+['"]remotion['"]/);
    
    if (existingImportMatch) {
      const existingImports = existingImportMatch[1].split(',').map(s => s.trim());
      const missingImports = requiredImports.filter(i => !existingImports.includes(i));
      
      if (missingImports.length > 0) {
        const newImports = [...existingImports, ...missingImports].join(', ');
        code = code.replace(existingImportMatch[0], `import { ${newImports} } from 'remotion'`);
      }
    } else {
      // No Remotion import found, add one at the top
      const importStatement = `import { ${requiredImports.join(', ')} } from 'remotion';\n`;
      code = importStatement + code;
    }

    return code;
  }

  private addUseCurrentFrame(code: string): string {
    // Check if already has useCurrentFrame
    if (code.includes('useCurrentFrame()')) {
      return code;
    }

    // Find the component function and add useCurrentFrame
    const componentMatch = code.match(/export const \w+ = \([^)]*\)\s*=>\s*{/);
    if (componentMatch) {
      const insertPoint = code.indexOf(componentMatch[0]) + componentMatch[0].length;
      code = code.slice(0, insertPoint) + 
             '\n  const frame = useCurrentFrame();' + 
             code.slice(insertPoint);
    }

    return code;
  }

  private fixSpringFps(code: string): string {
    // First ensure fps is available
    code = this.addUseVideoConfig(code);

    // Add fps to spring calls that don't have it
    code = code.replace(/spring\(\{\s*(?!fps)([^}]+)\}/g, (match, params) => {
      // Check if fps is already in params
      if (params.includes('fps')) return match;
      return `spring({ fps, ${params.trim()} }`;
    });

    return code;
  }

  private async applyLLMFix(
    code: string,
    errors: ValidationError[],
    componentName: string
  ): Promise<{ success: boolean; code: string }> {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error('OpenRouter API key not configured');
    }

    const errorDescriptions = errors.map(e => 
      `- ${e.type.toUpperCase()}: ${e.message}${e.fixSuggestion ? ` (Suggestion: ${e.fixSuggestion})` : ''}`
    ).join('\n');

    const prompt = `You are a code correction expert. Fix the following React/Remotion component code.

ERRORS TO FIX:
${errorDescriptions}

ORIGINAL CODE:
\`\`\`tsx
${code}
\`\`\`

REQUIREMENTS:
1. Fix ALL listed errors
2. Maintain the same functionality and visual output
3. Keep the component name as "${componentName}"
4. Use named export: export const ${componentName}
5. Ensure all imports are at the top
6. Ensure hooks are called at the top level of the component
7. Use #000000 for background and #99FB40 for accent color

Return ONLY the corrected TypeScript/React code. No explanations, no markdown code blocks.`;

    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-Title': 'Rylvo Corrector Agent',
      },
      body: JSON.stringify({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3, // Lower temperature for more deterministic fixes
        max_tokens: 4000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${error}`);
    }

    const data = await response.json();
    let correctedCode = data.choices[0]?.message?.content;

    if (!correctedCode) {
      throw new Error('No content in API response');
    }

    // Clean up markdown code blocks if present
    correctedCode = correctedCode.trim();
    if (correctedCode.startsWith('```typescript') || correctedCode.startsWith('```tsx')) {
      correctedCode = correctedCode.replace(/```(?:typescript|tsx)\n?/g, '').replace(/```\n?$/g, '');
    } else if (correctedCode.startsWith('```')) {
      correctedCode = correctedCode.replace(/```\n?/g, '').replace(/```\n?$/g, '');
    }

    return { success: true, code: correctedCode };
  }

  async correctComposition(
    files: Record<string, string>,
    validationResult: ValidationResult
  ): Promise<{ success: boolean; files: Record<string, string>; fixesApplied: string[] }> {
    const correctedFiles: Record<string, string> = { ...files };
    const allFixesApplied: string[] = [];
    let allSuccess = true;

    // Group errors by file
    const errorsByFile = new Map<string, ValidationError[]>();
    for (const error of validationResult.errors) {
      const fileMatch = error.message.match(/^\[([^\]]+)\]/);
      const filename = fileMatch ? fileMatch[1] : '/VideoScene.tsx';
      const cleanError = {
        ...error,
        message: error.message.replace(/^\[[^\]]+\]\s*/, ''),
      };
      
      if (!errorsByFile.has(filename)) {
        errorsByFile.set(filename, []);
      }
      errorsByFile.get(filename)!.push(cleanError);
    }

    // Fix each file
    for (const [filename, errors] of errorsByFile) {
      const code = correctedFiles[filename];
      if (!code) continue;

      const componentName = filename.replace(/^\//, '').replace(/\.tsx$/, '');
      const result = await this.correctCode(code, { 
        valid: false, 
        errors, 
        warnings: [], 
        fixable: true 
      }, componentName);

      correctedFiles[filename] = result.correctedCode;
      allFixesApplied.push(...result.fixesApplied.map(f => `[${filename}] ${f}`));
      
      if (!result.success) {
        allSuccess = false;
      }
    }

    return {
      success: allSuccess,
      files: correctedFiles,
      fixesApplied: allFixesApplied,
    };
  }
}
