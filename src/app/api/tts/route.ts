import { NextRequest, NextResponse } from 'next/server';
import { getTTSManager } from '@/lib/tts';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, voice, speed, pitch } = body;

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: 'Text is required and must be a string' },
        { status: 400 }
      );
    }

    if (text.length > 5000) {
      return NextResponse.json(
        { error: 'Text must be less than 5000 characters' },
        { status: 400 }
      );
    }

    const ttsManager = getTTSManager();
    
    const result = await ttsManager.synthesize(text, {
      voice,
      speed: speed ? parseFloat(speed) : undefined,
      pitch: pitch ? parseFloat(pitch) : undefined,
    });

    return new NextResponse(new Uint8Array(result.audioContent), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': result.audioContent.length.toString(),
        'X-Character-Count': result.characterCount.toString(),
        'X-Duration-Ms': result.duration.toString(),
        'X-Provider': result.provider,
      },
    });
  } catch (error) {
    console.error('TTS API error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to generate speech',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    const ttsManager = getTTSManager();

    if (action === 'voices') {
      const voices = await ttsManager.listVoices();
      return NextResponse.json({ voices });
    }

    if (action === 'status') {
      const status = await ttsManager.getStatus();
      return NextResponse.json(status);
    }

    return NextResponse.json(
      { error: 'Invalid action. Use ?action=voices or ?action=status' },
      { status: 400 }
    );
  } catch (error) {
    console.error('TTS API error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to process request',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
