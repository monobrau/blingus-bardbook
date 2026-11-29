/**
 * Blingus FM Karaoke Player
 * Real karaoke player with synced lyrics, transport controls, and guide vocal mixing
 */
window.BlingusFMPlayer = (function () {
  'use strict';

  const MANIFEST_URL = '/data/karaoke/blingus-fm/manifest.json';
  const BASE_PATH = '/data/karaoke/blingus-fm/';
  
  let manifest = [];
  let currentTrack = null;
  let instrumentalAudio = null;
  let instrumentalBackupsAudio = null;
  let vocalsAudio = null;
  let lyrics = [];
  let words = null;
  let currentLineIndex = -1;
  let isPlaying = false;
  let guideVocalVolume = 0; // 0-100, default 0 (true karaoke)
  let backupSingersEnabled = true; // default ON when available
  let syncInterval = null;
  let isFullscreen = false;

  // DOM elements (initialized on demand)
  let playerModal, playerContent, playerTitle, playerClose;
  let trackInfo, transportControls, lyricsContainer, lyricsScroller;
  let playBtn, pauseBtn, stopBtn, rewindBtn, ffBtn;
  let seekBar, currentTimeLabel, totalTimeLabel;
  let guideVocalSlider, guideVocalLabel, fullscreenBtn;
  let backupSingersToggle, backupSingersContainer;
  let missingAudioMessage;

  function toast(msg) {
    if (window.UIUtils && window.UIUtils.showToast) {
      window.UIUtils.showToast(msg);
    } else {
      console.log('[BlingusFM]', msg);
    }
  }

  function formatTime(seconds) {
    if (!seconds && seconds !== 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  function parseLRC(lrcText) {
    const lines = [];
    const lrcLines = lrcText.split(/\r?\n/);
    
    for (const line of lrcLines) {
      const match = line.match(/^\[(\d+):(\d+)\.(\d+)\](.*)$/);
      if (match) {
        const minutes = parseInt(match[1], 10);
        const seconds = parseInt(match[2], 10);
        const centiseconds = parseInt(match[3], 10);
        const text = match[4];
        const time = minutes * 60 + seconds + centiseconds / 100;
        lines.push({ time, text });
      }
    }
    
    return lines.sort((a, b) => a.time - b.time);
  }

  async function loadManifest() {
    try {
      const res = await fetch(MANIFEST_URL);
      if (!res.ok) throw new Error('Manifest not found');
      manifest = await res.json();
      return true;
    } catch (e) {
      console.error('Failed to load Blingus FM manifest:', e);
      return false;
    }
  }

  async function loadTrackData(track) {
    const trackPath = BASE_PATH + track.dir + '/';
    
    try {
      // Load lyrics
      const lrcRes = await fetch(trackPath + 'lyrics.lrc');
      if (!lrcRes.ok) throw new Error('Lyrics not found');
      const lrcText = await lrcRes.text();
      lyrics = parseLRC(lrcText);
      
      // Load words if available
      if (track.hasWords) {
        try {
          const wordsRes = await fetch(trackPath + 'words.json');
          if (wordsRes.ok) {
            words = await wordsRes.json();
          }
        } catch (e) {
          words = null;
        }
      } else {
        words = null;
      }
      
      return true;
    } catch (e) {
      console.error('Failed to load track data:', e);
      return false;
    }
  }

  function checkAudioFiles(track) {
    const trackPath = BASE_PATH + track.dir + '/';
    
    return new Promise((resolve) => {
      const instrumental = new Audio();
      const vocals = new Audio();
      
      let instrumentalOk = false;
      let vocalsOk = false;
      let checked = 0;
      
      function checkComplete() {
        checked++;
        if (checked === 2) {
          resolve(instrumentalOk && vocalsOk);
        }
      }
      
      instrumental.addEventListener('canplay', () => {
        instrumentalOk = true;
        checkComplete();
      }, { once: true });
      
      instrumental.addEventListener('error', () => {
        checkComplete();
      }, { once: true });
      
      vocals.addEventListener('canplay', () => {
        vocalsOk = true;
        checkComplete();
      }, { once: true });
      
      vocals.addEventListener('error', () => {
        checkComplete();
      }, { once: true });
      
      instrumental.src = trackPath + 'instrumental.mp3';
      vocals.src = trackPath + 'vocals.mp3';
    });
  }

  function initPlayerElements() {
    if (playerModal) return; // Already initialized
    
    playerModal = document.getElementById('blingusFMPlayerModal');
    if (!playerModal) {
      createPlayerModal();
    }
    
    playerModal = document.getElementById('blingusFMPlayerModal');
    playerContent = document.getElementById('blingusFMPlayerContent');
    playerTitle = document.getElementById('blingusFMPlayerTitle');
    playerClose = document.getElementById('blingusFMPlayerClose');
    trackInfo = document.getElementById('blingusFMTrackInfo');
    transportControls = document.getElementById('blingusFMTransportControls');
    lyricsContainer = document.getElementById('blingusFMLyricsContainer');
    lyricsScroller = document.getElementById('blingusFMLyricsScroller');
    playBtn = document.getElementById('blingusFMPlayBtn');
    pauseBtn = document.getElementById('blingusFMPauseBtn');
    stopBtn = document.getElementById('blingusFMStopBtn');
    rewindBtn = document.getElementById('blingusFMRewindBtn');
    ffBtn = document.getElementById('blingusFMFFBtn');
    seekBar = document.getElementById('blingusFMSeekBar');
    currentTimeLabel = document.getElementById('blingusFMCurrentTime');
    totalTimeLabel = document.getElementById('blingusFMTotalTime');
    guideVocalSlider = document.getElementById('blingusFMGuideVocalSlider');
    guideVocalLabel = document.getElementById('blingusFMGuideVocalLabel');
    fullscreenBtn = document.getElementById('blingusFMFullscreenBtn');
    backupSingersToggle = document.getElementById('blingusFMBackupSingersToggle');
    backupSingersContainer = document.getElementById('blingusFMBackupSingersContainer');
    missingAudioMessage = document.getElementById('blingusFMMissingAudio');
    
    setupEventListeners();
  }

  function createPlayerModal() {
    const modal = document.createElement('div');
    modal.id = 'blingusFMPlayerModal';
    modal.className = 'modal blingus-fm-player-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-labelledby', 'blingusFMPlayerTitle');
    modal.setAttribute('aria-hidden', 'true');
    
    modal.innerHTML = `
      <div id="blingusFMPlayerContent" class="modal__content blingus-fm-player">
        <div class="modal__header blingus-fm-player__header">
          <h2 id="blingusFMPlayerTitle">🎤 Blingus FM</h2>
          <button class="modal__close" id="blingusFMPlayerClose" aria-label="Close">&times;</button>
        </div>
        <div class="modal__body blingus-fm-player__body">
          <div id="blingusFMMissingAudio" class="blingus-fm-missing-audio" hidden>
            <p>⚠️ Audio files not yet available</p>
            <p>Lyrics preview mode — audio will be added when production is complete.</p>
          </div>
          <div id="blingusFMTrackInfo" class="blingus-fm-track-info"></div>
          <div id="blingusFMTransportControls" class="blingus-fm-transport">
            <div class="blingus-fm-transport__buttons">
              <button id="blingusFMStopBtn" class="btn btn--transport" title="Stop (back to start)" aria-label="Stop">⏹️</button>
              <button id="blingusFMRewindBtn" class="btn btn--transport" title="Rewind 10s (←)" aria-label="Rewind 10 seconds">⏪</button>
              <button id="blingusFMPlayBtn" class="btn btn--transport btn--transport-primary" title="Play (Space)" aria-label="Play">▶️</button>
              <button id="blingusFMPauseBtn" class="btn btn--transport btn--transport-primary" title="Pause (Space)" aria-label="Pause" hidden>⏸️</button>
              <button id="blingusFMFFBtn" class="btn btn--transport" title="Fast-forward 10s (→)" aria-label="Fast-forward 10 seconds">⏩</button>
              <button id="blingusFMFullscreenBtn" class="btn btn--transport" title="Fullscreen mode" aria-label="Toggle fullscreen">⛶</button>
            </div>
            <div class="blingus-fm-transport__seek">
              <span id="blingusFMCurrentTime" class="blingus-fm-time">0:00</span>
              <input type="range" id="blingusFMSeekBar" class="blingus-fm-seekbar" min="0" max="100" value="0" step="0.1" aria-label="Seek position" />
              <span id="blingusFMTotalTime" class="blingus-fm-time">0:00</span>
            </div>
            <div class="blingus-fm-transport__guide-vocal">
              <label for="blingusFMGuideVocalSlider">
                <span id="blingusFMGuideVocalLabel">Guide Vocal: 0%</span>
              </label>
              <input type="range" id="blingusFMGuideVocalSlider" class="blingus-fm-guide-vocal-slider" min="0" max="100" value="0" step="1" aria-label="Guide vocal volume" />
            </div>
            <div id="blingusFMBackupSingersContainer" class="blingus-fm-transport__backup-singers" hidden>
              <label class="blingus-fm-backup-singers-label">
                <input type="checkbox" id="blingusFMBackupSingersToggle" checked />
                <span>Backup singers</span>
              </label>
            </div>
          </div>
          <div id="blingusFMLyricsContainer" class="blingus-fm-lyrics-container">
            <div id="blingusFMLyricsScroller" class="blingus-fm-lyrics-scroller"></div>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
  }

  function setupEventListeners() {
    if (!playerModal) return;
    
    playerClose.addEventListener('click', closePlayer);
    playerModal.addEventListener('click', (e) => {
      if (e.target === playerModal) closePlayer();
    });
    
    playBtn.addEventListener('click', play);
    pauseBtn.addEventListener('click', pause);
    stopBtn.addEventListener('click', stop);
    rewindBtn.addEventListener('click', () => seek(-10));
    ffBtn.addEventListener('click', () => seek(10));
    
    seekBar.addEventListener('input', handleSeekBarInput);
    seekBar.addEventListener('change', handleSeekBarChange);
    
    guideVocalSlider.addEventListener('input', handleGuideVocalChange);
    
    if (backupSingersToggle) {
      backupSingersToggle.addEventListener('change', handleBackupSingersToggle);
    }
    
    fullscreenBtn.addEventListener('click', toggleFullscreen);
    
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyPress);
    
    // Fullscreen change events
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
  }

  function handleKeyPress(e) {
    if (!playerModal || playerModal.getAttribute('aria-hidden') === 'true') return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    switch(e.key) {
      case ' ':
        e.preventDefault();
        if (isPlaying) pause();
        else play();
        break;
      case 'ArrowLeft':
        e.preventDefault();
        seek(-10);
        break;
      case 'ArrowRight':
        e.preventDefault();
        seek(10);
        break;
      case 'Escape':
        if (isFullscreen) {
          exitFullscreen();
        } else {
          closePlayer();
        }
        break;
    }
  }

  function handleSeekBarInput(e) {
    const activeInstrumental = getActiveInstrumental();
    if (!activeInstrumental) return;
    const time = (e.target.value / 100) * activeInstrumental.duration;
    updateCurrentTime(time);
  }

  function handleSeekBarChange(e) {
    const activeInstrumental = getActiveInstrumental();
    if (!activeInstrumental) return;
    const time = (e.target.value / 100) * activeInstrumental.duration;
    seekTo(time);
  }

  function handleGuideVocalChange(e) {
    guideVocalVolume = parseInt(e.target.value, 10);
    guideVocalLabel.textContent = `Guide Vocal: ${guideVocalVolume}%`;
    
    if (vocalsAudio) {
      vocalsAudio.volume = guideVocalVolume / 100;
    }
    
    // Update backup singers toggle state based on guide vocal
    updateBackupSingersToggleState();
  }

  function handleBackupSingersToggle(e) {
    backupSingersEnabled = e.target.checked;
    
    // Save preference to localStorage
    try {
      localStorage.setItem('blingusFM_backupSingersEnabled', backupSingersEnabled ? '1' : '0');
    } catch (err) {
      console.warn('Could not save backup singers preference:', err);
    }
    
    // Switch instrumental track without interrupting playback
    switchInstrumentalTrack();
  }

  function updateBackupSingersToggleState() {
    if (!backupSingersContainer || !backupSingersToggle) return;
    
    // Disable toggle when guide vocal is active (> 0)
    const shouldDisable = guideVocalVolume > 0;
    backupSingersToggle.disabled = shouldDisable;
    
    if (shouldDisable) {
      backupSingersContainer.classList.add('blingus-fm-backup-singers--disabled');
      backupSingersContainer.title = 'Use dry instrumental with guide vocal to avoid doubling backups';
    } else {
      backupSingersContainer.classList.remove('blingus-fm-backup-singers--disabled');
      backupSingersContainer.title = '';
    }
    
    // Switch to dry instrumental when guide vocal is active
    if (shouldDisable && instrumentalAudio && instrumentalBackupsAudio) {
      switchInstrumentalTrack(true); // force dry
    } else if (!shouldDisable && instrumentalAudio && instrumentalBackupsAudio) {
      switchInstrumentalTrack(); // respect toggle
    }
  }

  function switchInstrumentalTrack(forceDry = false) {
    if (!instrumentalAudio || !instrumentalBackupsAudio) return;
    
    // Determine which track should be active
    const useBackups = !forceDry && backupSingersEnabled && guideVocalVolume === 0;
    const activeAudio = useBackups ? instrumentalBackupsAudio : instrumentalAudio;
    const inactiveAudio = useBackups ? instrumentalAudio : instrumentalBackupsAudio;
    
    // If already on the correct track, nothing to do
    if (!inactiveAudio.paused || activeAudio.paused === isPlaying) {
      // Already correct
      if (isPlaying && activeAudio.paused) {
        // Need to start the correct one
        const targetTime = inactiveAudio.currentTime;
        activeAudio.currentTime = targetTime;
        inactiveAudio.pause();
        activeAudio.play().catch(e => console.error('Failed to switch track:', e));
      } else if (!isPlaying) {
        // Both should be paused
        inactiveAudio.pause();
      }
      return;
    }
    
    // Store current state
    const wasPlaying = isPlaying;
    const currentTime = inactiveAudio.currentTime;
    
    // Pause the inactive track
    inactiveAudio.pause();
    
    // Sync and play/pause the active track
    activeAudio.currentTime = currentTime;
    
    if (wasPlaying) {
      activeAudio.play().catch(e => {
        console.error('Failed to play switched track:', e);
        toast('Failed to switch track');
      });
    }
  }

  function handleFullscreenChange() {
    isFullscreen = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (playerContent) {
      playerContent.classList.toggle('blingus-fm-player--fullscreen', isFullscreen);
    }
  }

  async function openPlayer(track) {
    initPlayerElements();
    
    currentTrack = track;
    playerTitle.textContent = `🎤 ${track.title}`;
    trackInfo.textContent = `Track ${track.trackNumber} • ${formatTime(track.durationSec)}`;
    
    // Load track data
    const dataLoaded = await loadTrackData(track);
    if (!dataLoaded) {
      toast('Failed to load track lyrics');
      return;
    }
    
    // Check if audio files exist
    const audioAvailable = await checkAudioFiles(track);
    
    if (!audioAvailable) {
      // Show lyrics-only mode
      missingAudioMessage.hidden = false;
      transportControls.hidden = true;
      renderLyrics();
      showModal();
      return;
    }
    
    missingAudioMessage.hidden = true;
    transportControls.hidden = false;
    
    // Initialize audio elements
    const trackPath = BASE_PATH + track.dir + '/';
    
    instrumentalAudio = new Audio(trackPath + 'instrumental.mp3');
    vocalsAudio = new Audio(trackPath + 'vocals.mp3');
    
    // Initialize backup singers track if available
    if (track.instrumentalWithBackups) {
      instrumentalBackupsAudio = new Audio(trackPath + track.instrumentalWithBackups);
      instrumentalBackupsAudio.volume = 1.0;
      instrumentalBackupsAudio.addEventListener('ended', handlePlaybackEnded);
      instrumentalBackupsAudio.addEventListener('timeupdate', syncPlayback);
      
      // Load saved preference
      try {
        const saved = localStorage.getItem('blingusFM_backupSingersEnabled');
        if (saved !== null) {
          backupSingersEnabled = saved === '1';
        }
      } catch (err) {
        console.warn('Could not load backup singers preference:', err);
      }
      
      // Show backup singers control
      if (backupSingersContainer) {
        backupSingersContainer.hidden = false;
        if (backupSingersToggle) {
          backupSingersToggle.checked = backupSingersEnabled;
        }
      }
      
      instrumentalBackupsAudio.load();
    } else {
      instrumentalBackupsAudio = null;
      if (backupSingersContainer) {
        backupSingersContainer.hidden = true;
      }
    }
    
    instrumentalAudio.volume = 1.0;
    vocalsAudio.volume = guideVocalVolume / 100;
    
    instrumentalAudio.addEventListener('loadedmetadata', () => {
      totalTimeLabel.textContent = formatTime(instrumentalAudio.duration);
      seekBar.max = 100;
    });
    
    instrumentalAudio.addEventListener('ended', handlePlaybackEnded);
    instrumentalAudio.addEventListener('timeupdate', syncPlayback);
    
    // Update backup singers toggle state
    updateBackupSingersToggleState();
    
    renderLyrics();
    showModal();
    
    // Preload all tracks
    instrumentalAudio.load();
    vocalsAudio.load();
  }

  function showModal() {
    playerModal.classList.add('show');
    playerModal.setAttribute('aria-hidden', 'false');
  }

  function closePlayer() {
    stop();
    
    if (playerModal) {
      playerModal.classList.remove('show');
      playerModal.setAttribute('aria-hidden', 'true');
    }
    
    if (isFullscreen) {
      exitFullscreen();
    }
    
    if (instrumentalAudio) {
      instrumentalAudio.src = '';
      instrumentalAudio = null;
    }
    
    if (instrumentalBackupsAudio) {
      instrumentalBackupsAudio.src = '';
      instrumentalBackupsAudio = null;
    }
    
    if (vocalsAudio) {
      vocalsAudio.src = '';
      vocalsAudio = null;
    }
    
    lyrics = [];
    words = null;
    currentLineIndex = -1;
    currentTrack = null;
  }

  function play() {
    if (!instrumentalAudio || !vocalsAudio) return;
    
    // Determine which instrumental track to use
    const useBackups = backupSingersEnabled && guideVocalVolume === 0 && instrumentalBackupsAudio;
    const activeInstrumental = useBackups ? instrumentalBackupsAudio : instrumentalAudio;
    const inactiveInstrumental = useBackups ? instrumentalAudio : instrumentalBackupsAudio;
    
    // Sync all audio elements before playing
    if (Math.abs(activeInstrumental.currentTime - vocalsAudio.currentTime) > 0.1) {
      vocalsAudio.currentTime = activeInstrumental.currentTime;
    }
    
    // Ensure inactive instrumental is paused and synced
    if (inactiveInstrumental) {
      inactiveInstrumental.pause();
      inactiveInstrumental.currentTime = activeInstrumental.currentTime;
    }
    
    activeInstrumental.play().catch(e => {
      console.error('Failed to play instrumental:', e);
      toast('Failed to play audio');
    });
    
    vocalsAudio.play().catch(e => {
      console.error('Failed to play vocals:', e);
    });
    
    isPlaying = true;
    playBtn.hidden = true;
    pauseBtn.hidden = false;
    
    startSyncInterval();
  }

  function pause() {
    if (!instrumentalAudio || !vocalsAudio) return;
    
    instrumentalAudio.pause();
    vocalsAudio.pause();
    if (instrumentalBackupsAudio) {
      instrumentalBackupsAudio.pause();
    }
    
    isPlaying = false;
    playBtn.hidden = false;
    pauseBtn.hidden = true;
    
    stopSyncInterval();
  }

  function getActiveInstrumental() {
    // Returns the currently active instrumental track
    // Same rule as play(): backups when enabled, guide vocal off, and backups exist
    if (backupSingersEnabled && guideVocalVolume === 0 && instrumentalBackupsAudio) {
      return instrumentalBackupsAudio;
    }
    return instrumentalAudio;
  }

  function stop() {
    pause();
    
    if (instrumentalAudio) {
      instrumentalAudio.currentTime = 0;
    }
    if (instrumentalBackupsAudio) {
      instrumentalBackupsAudio.currentTime = 0;
    }
    if (vocalsAudio) {
      vocalsAudio.currentTime = 0;
    }
    
    seekBar.value = 0;
    currentTimeLabel.textContent = '0:00';
    currentLineIndex = -1;
    updateLyricsHighlight();
  }

  function seek(deltaSeconds) {
    const activeInstrumental = getActiveInstrumental();
    if (!activeInstrumental) return;
    
    const newTime = Math.max(0, Math.min(activeInstrumental.duration, activeInstrumental.currentTime + deltaSeconds));
    seekTo(newTime);
  }

  function seekTo(time) {
    if (!instrumentalAudio || !vocalsAudio) return;
    
    const wasPlaying = isPlaying;
    if (wasPlaying) pause();
    
    // Set currentTime on ALL tracks so inactive tracks never go stale
    instrumentalAudio.currentTime = time;
    if (instrumentalBackupsAudio) {
      instrumentalBackupsAudio.currentTime = time;
    }
    vocalsAudio.currentTime = time;
    
    updateCurrentTime(time);
    updateLyricsHighlight();
    
    if (wasPlaying) {
      setTimeout(() => play(), 50);
    }
  }

  function updateCurrentTime(time) {
    currentTimeLabel.textContent = formatTime(time);
    const activeInstrumental = getActiveInstrumental();
    if (activeInstrumental && activeInstrumental.duration) {
      seekBar.value = (time / activeInstrumental.duration) * 100;
    }
  }

  function syncPlayback() {
    const activeInstrumental = getActiveInstrumental();
    if (!activeInstrumental || !vocalsAudio) return;
    
    const currentTime = activeInstrumental.currentTime;
    updateCurrentTime(currentTime);
    updateLyricsHighlight();
    
    // Keep vocals in sync with active instrumental
    const drift = Math.abs(vocalsAudio.currentTime - currentTime);
    if (drift > 0.3) {
      vocalsAudio.currentTime = currentTime;
    }
    
    // Keep inactive instrumental synced to prevent staleness
    const inactiveInstrumental = activeInstrumental === instrumentalAudio ? instrumentalBackupsAudio : instrumentalAudio;
    if (inactiveInstrumental) {
      const inactiveDrift = Math.abs(inactiveInstrumental.currentTime - currentTime);
      if (inactiveDrift > 0.3) {
        inactiveInstrumental.currentTime = currentTime;
      }
    }
  }

  function startSyncInterval() {
    stopSyncInterval();
    syncInterval = setInterval(syncPlayback, 100);
  }

  function stopSyncInterval() {
    if (syncInterval) {
      clearInterval(syncInterval);
      syncInterval = null;
    }
  }

  function handlePlaybackEnded() {
    stop();
  }

  function renderLyrics() {
    if (!lyricsScroller) return;
    
    lyricsScroller.innerHTML = '';
    
    lyrics.forEach((line, index) => {
      const lineEl = document.createElement('div');
      lineEl.className = 'blingus-fm-lyric-line';
      lineEl.dataset.index = index;
      lineEl.dataset.time = line.time;
      
      // Check if line is spoken/optional (in parentheses)
      const isSpoken = line.text.match(/^\(.*\)$/);
      if (isSpoken) {
        lineEl.classList.add('blingus-fm-lyric-line--spoken');
      }
      
      // Check for section markers [Chorus], [Verse], etc.
      const isSection = line.text.match(/^\[.*\]$/);
      if (isSection) {
        lineEl.classList.add('blingus-fm-lyric-line--section');
      }
      
      // If we have per-word timing for this line, render words individually
      if (words && words[index] && words[index].words) {
        const lineWords = words[index].words;
        lineWords.forEach((wordData, wordIndex) => {
          const wordSpan = document.createElement('span');
          wordSpan.className = 'blingus-fm-lyric-word';
          wordSpan.dataset.wordIndex = wordIndex;
          wordSpan.dataset.startTime = wordData.start;
          wordSpan.dataset.endTime = wordData.end;
          wordSpan.textContent = wordData.w;
          lineEl.appendChild(wordSpan);
          
          // Add space after word (unless it ends with punctuation that connects)
          if (wordIndex < lineWords.length - 1 && !wordData.w.match(/[-']$/)) {
            lineEl.appendChild(document.createTextNode(' '));
          }
        });
      } else {
        // No per-word timing, just render the line text
        lineEl.textContent = line.text;
      }
      
      // Make clickable for seeking
      lineEl.addEventListener('click', () => {
        const activeInstrumental = getActiveInstrumental();
        if (activeInstrumental) {
          seekTo(line.time);
        }
      });
      
      lyricsScroller.appendChild(lineEl);
    });
  }

  function updateLyricsHighlight() {
    const activeInstrumental = getActiveInstrumental();
    if (!activeInstrumental || lyrics.length === 0) return;
    
    const currentTime = activeInstrumental.currentTime;
    
    // Find current line
    let newLineIndex = -1;
    for (let i = lyrics.length - 1; i >= 0; i--) {
      if (currentTime >= lyrics[i].time) {
        newLineIndex = i;
        break;
      }
    }
    
    if (newLineIndex !== currentLineIndex) {
      currentLineIndex = newLineIndex;
      
      // Update highlights
      const lines = lyricsScroller.querySelectorAll('.blingus-fm-lyric-line');
      lines.forEach((line, index) => {
        line.classList.remove('blingus-fm-lyric-line--current', 'blingus-fm-lyric-line--previous', 'blingus-fm-lyric-line--next');
        
        if (index === currentLineIndex) {
          line.classList.add('blingus-fm-lyric-line--current');
        } else if (index === currentLineIndex - 1) {
          line.classList.add('blingus-fm-lyric-line--previous');
        } else if (index === currentLineIndex + 1) {
          line.classList.add('blingus-fm-lyric-line--next');
        }
      });
      
      // Auto-scroll to current line
      if (currentLineIndex >= 0 && lines[currentLineIndex]) {
        lines[currentLineIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    
    // Update per-word highlighting if available
    if (words && currentLineIndex >= 0) {
      const currentLine = lyricsScroller.querySelectorAll('.blingus-fm-lyric-line')[currentLineIndex];
      if (currentLine) {
        const wordSpans = currentLine.querySelectorAll('.blingus-fm-lyric-word');
        wordSpans.forEach(span => {
          const startTime = parseFloat(span.dataset.startTime);
          const endTime = parseFloat(span.dataset.endTime);
          
          if (currentTime >= startTime && currentTime < endTime) {
            span.classList.add('blingus-fm-lyric-word--current');
          } else {
            span.classList.remove('blingus-fm-lyric-word--current');
          }
        });
      }
    }
  }

  function toggleFullscreen() {
    if (!isFullscreen) {
      enterFullscreen();
    } else {
      exitFullscreen();
    }
  }

  function enterFullscreen() {
    const elem = playerContent || playerModal;
    if (!elem) return;
    
    if (elem.requestFullscreen) {
      elem.requestFullscreen();
    } else if (elem.webkitRequestFullscreen) {
      elem.webkitRequestFullscreen();
    }
  }

  function exitFullscreen() {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  }

  async function getManifest() {
    if (manifest.length === 0) {
      await loadManifest();
    }
    return manifest;
  }

  function init() {
    loadManifest();
  }

  // Initialize on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    getManifest,
    openPlayer,
    closePlayer,
    isPlaying: () => isPlaying,
  };
})();
