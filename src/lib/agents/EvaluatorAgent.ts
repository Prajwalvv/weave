// ============================================
// RYLVO - Evaluator Agent
// Validates generated code before rendering to catch errors early
// ============================================

import { BaseAgent, AgentContext } from './BaseAgent';

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
  fixable: boolean;
}

export interface ValidationError {
  type: 'syntax' | 'import' | 'export' | 'hook' | 'runtime' | 'style' | 'size';
  message: string;
  line?: number;
  column?: number;
  fixSuggestion?: string;
}

// Maximum code size in characters (~50KB) - anything larger is LLM hallucinating
const MAX_CODE_SIZE = 50000;

export class EvaluatorAgent extends BaseAgent {
  constructor(context: AgentContext = {}) {
    super('EvaluatorAgent', context);
  }

  async validateCode(code: string, componentName: string): Promise<ValidationResult> {
    this.reportProgress('validation', 0, 1, `Validating ${componentName}...`);

    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    // CRITICAL: Check code size first - reject oversized code immediately
    if (code.length > MAX_CODE_SIZE) {
      errors.push({
        type: 'size',
        message: `Code is too large (${(code.length / 1024).toFixed(1)}KB > ${(MAX_CODE_SIZE / 1024).toFixed(1)}KB limit)`,
        fixSuggestion: 'Regenerate with simpler visuals - avoid embedding large data or excessive code',
      });
      // Don't bother with other checks for oversized code
      return { valid: false, errors, warnings, fixable: false };
    }

    // Run all validation checks
    this.checkSyntax(code, errors);
    this.checkImports(code, errors, warnings);
    this.checkExports(code, componentName, errors);
    this.checkHooks(code, errors);
    this.checkRemotionPatterns(code, errors, warnings);
    this.checkPythonFStrings(code, errors);
    this.checkStyleIssues(code, warnings);

    const fixable = errors.every(e => e.fixSuggestion !== undefined);

    this.reportProgress('validation', 1, 1, 
      errors.length === 0 ? 'Validation passed' : `Found ${errors.length} issues`
    );

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      fixable,
    };
  }

  private checkSyntax(code: string, errors: ValidationError[]) {
    // Check for unbalanced braces/brackets
    const braceCount = (code.match(/{/g) || []).length - (code.match(/}/g) || []).length;
    const bracketCount = (code.match(/\[/g) || []).length - (code.match(/\]/g) || []).length;
    const parenCount = (code.match(/\(/g) || []).length - (code.match(/\)/g) || []).length;

    if (braceCount !== 0) {
      errors.push({
        type: 'syntax',
        message: `Unbalanced braces: ${braceCount > 0 ? 'missing }' : 'extra }'}`,
        fixSuggestion: braceCount > 0 ? 'Add missing closing brace }' : 'Remove extra closing brace }',
      });
    }

    if (bracketCount !== 0) {
      errors.push({
        type: 'syntax',
        message: `Unbalanced brackets: ${bracketCount > 0 ? 'missing ]' : 'extra ]'}`,
        fixSuggestion: bracketCount > 0 ? 'Add missing closing bracket ]' : 'Remove extra closing bracket ]',
      });
    }

    if (parenCount !== 0) {
      errors.push({
        type: 'syntax',
        message: `Unbalanced parentheses: ${parenCount > 0 ? 'missing )' : 'extra )'}`,
        fixSuggestion: parenCount > 0 ? 'Add missing closing parenthesis )' : 'Remove extra closing parenthesis )',
      });
    }

    // Check for common syntax errors
    if (code.includes('const const ') || code.includes('let let ')) {
      errors.push({
        type: 'syntax',
        message: 'Duplicate variable declaration keyword',
        fixSuggestion: 'Remove duplicate const/let keyword',
      });
    }

    // Check for unterminated template literals with Python f-strings
    const templateLiteralMatches = code.match(/`[^`]*$/gm);
    if (templateLiteralMatches) {
      errors.push({
        type: 'syntax',
        message: 'Unterminated template literal',
        fixSuggestion: 'Add closing backtick ` to template literal',
      });
    }
  }

  private checkImports(code: string, errors: ValidationError[], warnings: string[]) {
    // Check for required Remotion imports
    const requiredImports = ['useCurrentFrame', 'AbsoluteFill'];
    const importLine = code.match(/import\s+{([^}]+)}\s+from\s+['"]remotion['"]/);
    
    if (!importLine) {
      errors.push({
        type: 'import',
        message: 'Missing Remotion imports',
        fixSuggestion: "Add: import { useCurrentFrame, AbsoluteFill } from 'remotion';",
      });
    } else {
      const imports = importLine[1];
      for (const required of requiredImports) {
        if (!imports.includes(required)) {
          warnings.push(`Missing recommended import: ${required}`);
        }
      }
    }

    // Check for spring() usage without fps import
    if (code.includes('spring(') && !code.includes('useVideoConfig')) {
      errors.push({
        type: 'import',
        message: 'spring() used but useVideoConfig not imported (needed for fps)',
        fixSuggestion: 'Add useVideoConfig to imports and extract fps',
      });
    }

    // Check for imports in wrong location (not at top)
    const lines = code.split('\n');
    let foundNonImport = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('import') && !trimmed.startsWith('//') && !trimmed.startsWith('/*')) {
        foundNonImport = true;
      }
      if (foundNonImport && trimmed.startsWith('import')) {
        errors.push({
          type: 'import',
          message: 'Import statement found after non-import code',
          fixSuggestion: 'Move all imports to the top of the file',
        });
        break;
      }
    }
  }

  private checkExports(code: string, componentName: string, errors: ValidationError[]) {
    // Check for named export
    if (!code.includes('export const')) {
      errors.push({
        type: 'export',
        message: 'Component must use named export',
        fixSuggestion: `Change to: export const ${componentName} = ...`,
      });
    }

    // Check for correct component name export
    const exportMatch = code.match(/export\s+const\s+(\w+)/);
    if (exportMatch && exportMatch[1] !== componentName) {
      errors.push({
        type: 'export',
        message: `Export name "${exportMatch[1]}" doesn't match expected "${componentName}"`,
        fixSuggestion: `Rename export to: export const ${componentName}`,
      });
    }
  }

  private checkHooks(code: string, errors: ValidationError[]) {
    // Check for hooks inside loops or conditions
    const hookPatterns = ['useCurrentFrame', 'useVideoConfig', 'useState', 'useEffect', 'useMemo'];
    
    for (const hook of hookPatterns) {
      // Check if hook is called inside a loop
      const loopHookPattern = new RegExp(`(for|while|do)\\s*\\([^)]*\\)\\s*{[^}]*${hook}`, 's');
      if (loopHookPattern.test(code)) {
        errors.push({
          type: 'hook',
          message: `${hook} called inside a loop - hooks must be called at top level`,
          fixSuggestion: `Move ${hook} call outside of the loop`,
        });
      }

      // Check if hook is called inside a condition
      const conditionHookPattern = new RegExp(`if\\s*\\([^)]*\\)\\s*{[^}]*${hook}`, 's');
      if (conditionHookPattern.test(code)) {
        errors.push({
          type: 'hook',
          message: `${hook} called inside a condition - hooks must be called at top level`,
          fixSuggestion: `Move ${hook} call outside of the condition`,
        });
      }
    }

    // Check for useCurrentFrame usage
    if (!code.includes('useCurrentFrame')) {
      errors.push({
        type: 'hook',
        message: 'Component should use useCurrentFrame for animations',
        fixSuggestion: 'Add: const frame = useCurrentFrame();',
      });
    }
  }

  private checkRemotionPatterns(code: string, errors: ValidationError[], warnings: string[]) {
    // Check for spring() without fps
    const springCalls = code.match(/spring\(\{[^}]+\}/g) || [];
    for (const call of springCalls) {
      if (!call.includes('fps')) {
        errors.push({
          type: 'runtime',
          message: 'spring() call missing fps parameter',
          fixSuggestion: 'Add fps parameter: spring({ fps, ... })',
        });
        break; // Only report once
      }
    }

    // Check for interpolate() with invalid input range
    if (code.includes('interpolate(') && !code.includes('extrapolateLeft') && !code.includes('extrapolateRight')) {
      warnings.push('Consider adding extrapolateLeft/Right: "clamp" to interpolate() calls');
    }

    // Check for AbsoluteFill usage
    if (!code.includes('AbsoluteFill')) {
      warnings.push('Consider using AbsoluteFill for proper layout');
    }
  }

  private checkPythonFStrings(code: string, errors: ValidationError[]) {
    // Check for unescaped Python f-strings in template literals
    // Pattern: template literal containing Python code with ${} that's not escaped
    const templateLiterals = code.match(/`[\s\S]*?`/g) || [];
    
    for (const literal of templateLiterals) {
      // Check if it contains Python patterns
      const hasPython = /\b(print\s*\(|def |import |from |\.predict\(|\.fit\()/.test(literal);
      if (!hasPython) continue;

      // Check for unescaped ${} (not preceded by \)
      const unescapedFString = /(?<!\\)\$\{[^}]+\}/.test(literal);
      if (unescapedFString) {
        errors.push({
          type: 'syntax',
          message: 'Unescaped Python f-string ${} in template literal will cause JS syntax error',
          fixSuggestion: 'Escape $ as \\$ in Python f-strings inside template literals',
        });
        break;
      }
    }
  }

  private checkStyleIssues(code: string, warnings: string[]) {
    // Check for hardcoded colors that don't match theme
    const nonThemeColors = code.match(/#[0-9a-fA-F]{6}/g) || [];
    const allowedColors = ['#000000', '#99FB40', '#000', '#99fb40'];
    
    for (const color of nonThemeColors) {
      if (!allowedColors.includes(color.toLowerCase())) {
        warnings.push(`Non-theme color detected: ${color}. Use #000000 or #99FB40`);
      }
    }

    // Check for emoji usage
    const emojiPattern = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u;
    if (emojiPattern.test(code)) {
      warnings.push('Emoji detected - use SVG icons instead for consistent rendering');
    }
  }

  async validateComposition(files: Record<string, string>): Promise<ValidationResult> {
    const allErrors: ValidationError[] = [];
    const allWarnings: string[] = [];

    for (const [filename, code] of Object.entries(files)) {
      const componentName = filename.replace(/^\//, '').replace(/\.tsx$/, '');
      const result = await this.validateCode(code, componentName);
      
      // Prefix errors with filename
      for (const error of result.errors) {
        allErrors.push({
          ...error,
          message: `[${filename}] ${error.message}`,
        });
      }
      
      for (const warning of result.warnings) {
        allWarnings.push(`[${filename}] ${warning}`);
      }
    }

    return {
      valid: allErrors.length === 0,
      errors: allErrors,
      warnings: allWarnings,
      fixable: allErrors.every(e => e.fixSuggestion !== undefined),
    };
  }
}
