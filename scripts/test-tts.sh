#!/bin/bash

echo "🎙️  Testing TTS System"
echo "===================="
echo ""

# Test 1: Check TTS status
echo "1. Checking TTS status..."
curl -s http://localhost:3000/api/tts?action=status | jq '.'
echo ""

# Test 2: List available voices
echo "2. Listing available voices..."
curl -s http://localhost:3000/api/tts?action=voices | jq '.voices[] | {name: .name, language: .language, gender: .gender, provider: .provider}' | head -20
echo ""

# Test 3: Generate speech
echo "3. Generating test speech..."
curl -X POST http://localhost:3000/api/tts \
  -H "Content-Type: application/json" \
  -d '{"text": "Hello! This is a test of the Rylvo text to speech system. It sounds pretty good, right?", "voice": "en-US-Neural2-J", "speed": 1.0}' \
  --output test-output.mp3

if [ -f test-output.mp3 ]; then
  SIZE=$(wc -c < test-output.mp3)
  echo "✓ Audio generated successfully! ($SIZE bytes)"
  echo "  Saved to: test-output.mp3"
  echo ""
  echo "Play it with: afplay test-output.mp3"
else
  echo "✗ Failed to generate audio"
fi

echo ""
echo "===================="
echo "Test complete!"
