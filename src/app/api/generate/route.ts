// ============================================
// RYLVO - Course Generation API Route
// ============================================

import { NextRequest, NextResponse } from 'next/server';
import { MultiAgentOrchestrator } from '@/lib/course-builder/MultiAgentOrchestrator';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { topic, level = 'beginner', detailLevel = 'standard', goals = [] } = body;

    if (!topic || typeof topic !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid topic' },
        { status: 400 }
      );
    }

    if (topic.length > 500) {
      return NextResponse.json(
        { error: 'Topic too long (max 500 characters)' },
        { status: 400 }
      );
    }

    // Check for API key
    if (!process.env.OPENROUTER_API_KEY) {
      return NextResponse.json(
        { error: 'OpenRouter API key not configured. Add OPENROUTER_API_KEY to .env.local' },
        { status: 500 }
      );
    }

    // Generate course structure (fast mode) using multi-agent system
    const orchestrator = new MultiAgentOrchestrator(undefined, true);
    const result = await orchestrator.generateCourse({
      topic,
      level: level as 'beginner' | 'intermediate' | 'advanced',
      detailLevel: detailLevel as 'quick' | 'standard' | 'comprehensive' | 'deep-dive',
      goals: Array.isArray(goals) ? goals : [],
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      );
    }

    // Return the complete course structure
    return NextResponse.json({
      success: true,
      course: result.structure,
      progress: result.progress,
    });
  } catch (error) {
    console.error('Generation error:', error);

    // Handle specific error types
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'Failed to parse AI response', details: error.message },
        { status: 500 }
      );
    }

    if (error instanceof Error) {
      // Rate limit errors
      if (error.message.includes('rate')) {
        return NextResponse.json(
          { error: 'Rate limit exceeded. Please try again in a moment.' },
          { status: 429 }
        );
      }

      // API key errors
      if (error.message.includes('API key') || error.message.includes('authentication')) {
        return NextResponse.json(
          { error: 'API authentication failed' },
          { status: 401 }
        );
      }

      return NextResponse.json(
        { error: 'Generation failed', details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}
