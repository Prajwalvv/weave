// ============================================
// RYLVO - Base Agent Class
// Foundation for all specialized agents
// ============================================

export interface AgentContext {
  courseId?: string;
  userId?: string;
  progressCallback?: (progress: AgentProgress) => void;
  errorHandler?: (error: AgentError) => void;
}

export interface AgentProgress {
  agentName: string;
  stage: string;
  progress: number;
  total: number;
  message: string;
}

export interface AgentError {
  agentName: string;
  error: Error;
  context: any;
  recoverable: boolean;
}

export abstract class BaseAgent {
  protected name: string;
  protected context: AgentContext;

  constructor(name: string, context: AgentContext = {}) {
    this.name = name;
    this.context = context;
  }

  protected reportProgress(stage: string, progress: number, total: number, message: string) {
    if (this.context.progressCallback) {
      this.context.progressCallback({
        agentName: this.name,
        stage,
        progress,
        total,
        message,
      });
    }
  }

  protected handleError(error: Error, context: any, recoverable: boolean = false) {
    const agentError: AgentError = {
      agentName: this.name,
      error,
      context,
      recoverable,
    };

    if (this.context.errorHandler) {
      this.context.errorHandler(agentError);
    }

    if (!recoverable) {
      throw error;
    }
  }

  protected async retry<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    delayMs: number = 1000
  ): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        console.warn(`[${this.name}] Attempt ${attempt}/${maxRetries} failed:`, error);

        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, delayMs * attempt));
        }
      }
    }

    throw lastError;
  }
}
