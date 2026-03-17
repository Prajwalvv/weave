#!/usr/bin/env python3
"""
Local Coqui TTS Server for Development
Provides a simple REST API for text-to-speech synthesis using Coqui TTS
"""

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import io
import os
import sys

try:
    from TTS.api import TTS
except ImportError:
    print("Error: TTS library not found. Please install it:")
    print("pip install TTS")
    sys.exit(1)

app = Flask(__name__)
CORS(app)

# Initialize TTS model
print("Loading Coqui TTS model...")
try:
    # Using a fast, lightweight model for quick responses
    tts = TTS(model_name="tts_models/en/ljspeech/tacotron2-DDC", progress_bar=False)
    print("✓ TTS model loaded successfully!")
except Exception as e:
    print(f"Error loading TTS model: {e}")
    print("Trying alternative model...")
    try:
        tts = TTS(model_name="tts_models/en/ljspeech/fast_pitch", progress_bar=False)
        print("✓ Alternative TTS model loaded successfully!")
    except Exception as e2:
        print(f"Error loading alternative model: {e2}")
        sys.exit(1)

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({"status": "healthy", "model": tts.model_name}), 200

@app.route('/api/tts', methods=['POST'])
def synthesize():
    """Generate speech from text"""
    try:
        data = request.get_json()
        
        if not data or 'text' not in data:
            return jsonify({"error": "Text is required"}), 400
        
        text = data['text']
        
        if len(text) > 5000:
            return jsonify({"error": "Text too long (max 5000 characters)"}), 400
        
        # Generate speech
        print(f"Generating speech for: {text[:50]}...")
        
        # Create temporary file
        output_path = "/tmp/tts_output.wav"
        tts.tts_to_file(text=text, file_path=output_path)
        
        # Read the file and return as response
        with open(output_path, 'rb') as f:
            audio_data = f.read()
        
        # Clean up
        if os.path.exists(output_path):
            os.remove(output_path)
        
        print(f"✓ Generated {len(audio_data)} bytes of audio")
        
        return send_file(
            io.BytesIO(audio_data),
            mimetype='audio/wav',
            as_attachment=False
        )
        
    except Exception as e:
        print(f"Error generating speech: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/voices', methods=['GET'])
def list_voices():
    """List available voices"""
    return jsonify({
        "voices": [
            {
                "id": "default",
                "name": "Default Voice",
                "language": "en",
                "gender": "neutral",
                "provider": "coqui"
            }
        ]
    }), 200

if __name__ == '__main__':
    print("\n" + "="*50)
    print("🎙️  Coqui TTS Server Starting...")
    print("="*50)
    print(f"Model: {tts.model_name}")
    print("Server: http://localhost:5002")
    print("Health check: http://localhost:5002/health")
    print("\nPress Ctrl+C to stop the server")
    print("="*50 + "\n")
    
    app.run(host='0.0.0.0', port=5002, debug=False)
