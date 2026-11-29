# Karaoke Setup

This covers both the YouTube karaoke feature (search/download/play) and the Blingus FM original tracks player (synced lyrics, guide vocals, transport controls).

## YouTube Karaoke (Local Download + Playback)

Downloads karaoke tracks to your homelab server and plays them locally in the browser — no YouTube iframe embed required.

## Requirements

- **PHP 8.x** with `proc_open` enabled (not disabled in `disable_functions`)
- **yt-dlp** — [https://github.com/yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp)
- **ffmpeg** — required by yt-dlp for merging streams

### Install on Ubuntu (blingus host)

```bash
sudo apt update
sudo apt install -y ffmpeg python3-pip
sudo pip3 install -U yt-dlp
# or: sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && sudo chmod a+rx /usr/local/bin/yt-dlp

yt-dlp --version
```

### Environment variables (optional)

| Variable | Default | Purpose |
|----------|---------|---------|
| `BLINGUS_API_KEY` | (none) | Same key as `api/blingus-data.php` |
| `YTDLP_PATH` | `yt-dlp` | Path to yt-dlp binary |
| `FFMPEG_PATH` | `ffmpeg` | Path to ffmpeg |

## Storage

Downloaded files are saved to:

```
data/karaoke/{videoId}.mp4
```

This directory is gitignored. Ensure the web server user can write to `data/karaoke/`.

```bash
mkdir -p data/karaoke
chown -R www-data:www-data data/
chmod -R 755 data/
```

## API endpoints

Base: `/api/karaoke.php`

| Action | Method | Params | Description |
|--------|--------|--------|-------------|
| `ping` | GET | — | Check if yt-dlp is available |
| `search` | GET | `song`, `artist` or `q` | Search YouTube for karaoke videos |
| `download` | POST | `{ "videoId": "..." }` | Download video to server |
| `exists` | GET | `id` | Check if video is already downloaded |
| `stream` | GET | `id` | Stream video with Range support |

If `BLINGUS_API_KEY` is set, pass `Authorization: Bearer YOUR_KEY` or `?key=YOUR_KEY` on requests (including stream URLs).

## Nginx timeouts

Karaoke downloads can take several minutes. Increase timeouts for `/api/`:

```nginx
location /api/ {
    fastcgi_read_timeout 900;
    fastcgi_send_timeout 900;
    # ... existing php block ...
}
```

See [NGINX_CONFIG.md](NGINX_CONFIG.md) for the full site block.

## Docker

Use the included `docker-compose.yml` for a reproducible stack with yt-dlp preinstalled.

## Legal / usage

- For **personal homelab use** at your table only
- Do not redistribute downloaded videos
- Respect copyright and YouTube Terms of Service
- You select each video manually — no automatic bulk downloading

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "yt-dlp is not installed" | Install yt-dlp; set `YTDLP_PATH` if nonstandard |
| Download timeout | Increase PHP `max_execution_time` and nginx `fastcgi_read_timeout` |
| 401 on stream | Add API key to stream URL or disable auth for homelab LAN |
| Video not found after download | Check `data/karaoke/` permissions and disk space |

Test ping:

```bash
curl "https://blingus.knospe.org/api/karaoke.php?action=ping"
```

---

## Blingus FM Original Tracks (Synced Karaoke Player)

The Blingus FM player provides a proper karaoke experience for original parody tracks with:
- Synced line-by-line lyrics highlighting
- Transport controls (play/pause/stop/seek/±10s)
- Guide vocal volume slider (0-100%, default 0% for true karaoke)
- Clickable lyrics for seeking
- Fullscreen mode for TV viewing
- Mobile-friendly interface

### Asset Format

Tracks are stored in `data/karaoke/blingus-fm/` with the following structure:

```
data/karaoke/blingus-fm/
├── manifest.json                    # Track catalog
└── {dir}/                           # e.g., 28-treasure-haul/
    ├── instrumental.mp3             # Backing track (no vocals)
    ├── vocals.mp3                   # Vocal stem for guide vocal
    ├── lyrics.lrc                   # Standard LRC format with [mm:ss.cc] timestamps
    └── words.json                   # (Optional) Per-word timing for word-level highlight
```

#### manifest.json Format

```json
[
  {
    "id": "treasure-haul",
    "title": "Treasure Haul",
    "trackNumber": 28,
    "durationSec": 175,
    "dir": "28-treasure-haul",
    "hasWords": false
  }
]
```

#### LRC Format (lyrics.lrc)

Standard LRC format with timestamps:

```
[00:00.00][Intro – finger snaps]
[00:03.00]
[00:12.00][Chorus – all]
[00:14.00]Treasure haul, treasure haul
[00:17.00]Fifty-two thousand in platinum, y'all
```

- Lines in parentheses `(spoken line)` are styled as spoken/optional
- Section markers `[Chorus]`, `[Verse]` are styled as headers
- Timestamps use `[mm:ss.cc]` format (minutes:seconds.centiseconds)

#### words.json Format (Optional)

For per-word highlighting:

```json
[
  {
    "line": 0,
    "words": [
      { "w": "Treasure", "start": 14.0, "end": 14.5 },
      { "w": "haul", "start": 14.5, "end": 15.0 }
    ]
  }
]
```

### Adding New Tracks

1. Create a directory under `data/karaoke/blingus-fm/{trackNumber}-{slug}/`
2. Place audio files: `instrumental.mp3`, `vocals.mp3`
3. Create `lyrics.lrc` with line timestamps
4. (Optional) Create `words.json` for word-level highlighting
5. Add entry to `manifest.json`

**Note:** Audio files (`.mp3`) are gitignored. Only commit manifest.json, .lrc, and .json files.

### Syncing to Server

Use the ship script to deploy:

```bash
# From repo root
rsync -avz --progress data/karaoke/blingus-fm/ user@server:/var/www/html/data/karaoke/blingus-fm/
```

Or extend `scripts/_ship-karaoke.sh` to include Blingus FM assets:

```bash
# In scripts/_ship-karaoke.sh, add:
rsync -avz --exclude='*.mp3' data/karaoke/blingus-fm/manifest.json "$DEST:$ROOT/data/karaoke/blingus-fm/"
rsync -avz data/karaoke/blingus-fm/*/*.lrc "$DEST:$ROOT/data/karaoke/blingus-fm/"
rsync -avz data/karaoke/blingus-fm/*/*.json "$DEST:$ROOT/data/karaoke/blingus-fm/"
# Audio files shipped separately via secure transfer
```

### Player Features

- **Keyboard shortcuts:**
  - `Space`: Play/pause
  - `←`: Rewind 10 seconds
  - `→`: Fast-forward 10 seconds
  - `Esc`: Close player (or exit fullscreen)
  
- **Guide Vocal:** Slider from 0-100%. At 0%, only instrumental plays (true karaoke). Higher values mix in the vocal stem for practice.

- **Fullscreen Mode:** Click ⛶ button or use browser fullscreen API. Optimized for TV/projector use with large text.

- **Syncing:** Both audio tracks (instrumental + vocals) are kept in sync during playback and after seeking. Drift is auto-corrected if it exceeds 300ms.

### Graceful Degradation

If audio files are missing (not yet produced), the player shows:
- A clear "Audio files not yet available" message
- Lyrics in preview mode (no transport controls)
- Track still visible in catalog

This allows committing lyrics/metadata before audio production is complete.
