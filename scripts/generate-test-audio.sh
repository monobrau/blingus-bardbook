#!/bin/bash
# Generate test audio files for Blingus FM player development
# Requires ffmpeg

set -euo pipefail

TRACK_DIR="data/karaoke/blingus-fm/28-treasure-haul"

# Note: Audio files are gitignored - this script creates test files for local development only

if [ ! -d "$TRACK_DIR" ]; then
  echo "Error: Track directory not found: $TRACK_DIR"
  exit 1
fi

echo "Generating test audio files for Blingus FM player..."
echo "These are silent 175-second files for testing only."
echo ""

# Generate instrumental (silent, 175 seconds)
if [ ! -f "$TRACK_DIR/instrumental.mp3" ]; then
  echo "Creating instrumental.mp3 (silent 175s)..."
  ffmpeg -f lavfi -i anullsrc=r=44100:cl=stereo -t 175 -q:a 9 -acodec libmp3lame "$TRACK_DIR/instrumental.mp3" -y
  echo "✓ Created instrumental.mp3"
else
  echo "⊙ instrumental.mp3 already exists"
fi

# Generate vocals (silent, 175 seconds)
if [ ! -f "$TRACK_DIR/vocals.mp3" ]; then
  echo "Creating vocals.mp3 (silent 175s)..."
  ffmpeg -f lavfi -i anullsrc=r=44100:cl=stereo -t 175 -q:a 9 -acodec libmp3lame "$TRACK_DIR/vocals.mp3" -y
  echo "✓ Created vocals.mp3"
else
  echo "⊙ vocals.mp3 already exists"
fi

echo ""
echo "✅ Test audio files ready!"
echo ""
echo "To test the player:"
echo "  1. Start a local web server (e.g., 'python3 -m http.server 8000')"
echo "  2. Open http://localhost:8000/ in your browser"
echo "  3. Navigate to the Spells tab (Karaoke tab)"
echo "  4. Click 'Open Karaoke Player' on the Treasure Haul track"
echo ""
echo "Note: These are silent files for UI/sync testing only."
echo "Replace with real audio files for production."
