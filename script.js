(function(){
  // Debug mode: enable via URL parameter ?debug=true or hostname is localhost
  const DEBUG = new URLSearchParams(window.location.search).has('debug') ||
                window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1';

  const pickWithVariety = window.SharedUtils?.pickWithVariety
    || ((pool) => (pool?.length ? pool[Math.floor(Math.random() * pool.length)] : null));
  const pickFromPool = window.SharedUtils?.pickFromPool
    || ((pool) => (pool?.length ? pool[Math.floor(Math.random() * pool.length)] : null));
  
  // Debug logging helper
  const debugLog = (...args) => {
    if (DEBUG) console.log(...args);
  };
  
  // Data loaded from js/data/*.js files into window.BlingusData
  const {
    spells, adultSpells, bardic, mockery, characterActions,
    criticalHits, criticalFailures, skillChecks, songs,
  } = window.BlingusData;
  // Curated generator pools retired — Claude Outcomes owns battle cries / insults / etc.
  const battleCries = [];
  const insults = [];
  const compliments = [];
  const introductions = [];

  const $ = (sel, root = document) => root.querySelector(sel);
  const content = $('#content');
  
  // Safe DOM manipulation helpers to prevent XSS
  /**
   * Safely clears an element's content
   * @param {HTMLElement} element - Element to clear
   */
  function clearElement(element) {
    if (element) {
      while (element.firstChild) {
        element.removeChild(element.firstChild);
      }
    }
  }
  
  /**
   * Safely sets text content on an element
   * @param {HTMLElement} element - Element to set text on
   * @param {string} text - Text content (will be escaped)
   */
  function setTextContent(element, text) {
    if (element) {
      element.textContent = text;
    }
  }
  
  /**
   * Creates a safe text node
   * @param {string} text - Text content
   * @returns {Text} Text node
   */
  function createTextNode(text) {
    return document.createTextNode(text);
  }
  
  // Debug helper function - can be called from console (only in debug mode)
  if (DEBUG) {
    window.debugGenerators = function() {
      debugLog('=== Generator Debug Info ===');
      const userGens = loadUserGenerators();
      const deleted = loadDeletedGeneratorDefaults();
      const edited = loadEditedDefaults();
      debugLog('User generators:', userGens);
      debugLog('Deleted defaults:', deleted);
      debugLog('Edited defaults:', edited);
      return { userGens, deleted, edited };
    };
  }
  
  // Clear all Blingus data - can be called from console
  window.clearBlingusData = function() {
    if (confirm('Clear ALL Blingus data? This will delete custom items, history, and all customizations. This cannot be undone!')) {
      const keys = [
        'blingusFavoritesV1',
        userItemsKey,
        deletedDefaultsKey,
        historyKey,
        generatorsKey,
        editedDefaultsKey,
        deletedGeneratorDefaultsKey,
        darkModeKey
      ];
      keys.forEach(key => localStorage.removeItem(key));
      debugLog('✓ Cleared all Blingus data');
      showToast('All data cleared. Reloading...');
      setTimeout(() => location.reload(), RELOAD_DELAY_MS);
    }
  };
  
  const sectionSelect = $('#sectionSelect');
  const categorySelect = $('#categorySelect');
  const searchInput = $('#searchInput');
  const clearBtn = $('#clearBtn');
  const toast = $('#toast');
  const addEditBtn = $('#addEditBtn');
  const editModal = $('#editModal');
  const editText = $('#editText');
  const editSong = $('#editSong');
  const editArtist = $('#editArtist');
  // const editAdult = $('#editAdult'); // Removed: adult content UI removed
  const editYoutube = $('#editYoutube');
  const editStartTime = $('#editStartTime');
  const youtubeFields = $('#youtubeFields');
  const testYoutubeBtn = $('#testYoutubeBtn');
  const saveEditBtn = $('#saveEditBtn');
  const cancelEditBtn = $('#cancelEditBtn');
  const deleteEditBtn = $('#deleteEditBtn');
  const modalTitle = $('#modalTitle');
  const songLabel = $('#songLabel');
  const artistLabel = $('#artistLabel');
  const correctSongBtn = $('#correctSongBtn');
  const correctArtistBtn = $('#correctArtistBtn');
  const creditCorrectStatus = $('#creditCorrectStatus');
  const parodyAiFields = $('#parodyAiFields');
  const editParodyGuidance = $('#editParodyGuidance');
  const generateParodyBtn = $('#generateParodyBtn');
  const refreshParodyBtn = $('#refreshParodyBtn');
  const parodyAiStatus = $('#parodyAiStatus');
  const parodyAiReview = $('#parodyAiReview');
  const keepParodyBtn = $('#keepParodyBtn');
  const editParodyBtn = $('#editParodyBtn');
  const speakParodyBtn = $('#speakParodyBtn');
  // const adultLabel = $('#adultLabel'); // Removed: adult content UI removed
  const modalClose = $('.modal__close', editModal);
  const youtubePlayerModal = $('#youtubePlayerModal');
  const youtubePlayerFrame = $('#youtubePlayerFrame');
  const youtubePlayerTitle = $('#youtubePlayerTitle');
  const youtubePlayerClose = $('#youtubePlayerClose');
  const youtubePlayerCloseBtn = $('#youtubePlayerCloseBtn');
  const youtubeFallback = $('#youtubeFallback');
  const youtubeOpenTabBtn = $('#youtubeOpenTabBtn');
  const youtubeSuggestion = $('#youtubeSuggestion');
  const youtubeSuggestionText = $('#youtubeSuggestionText');
  const youtubeSearchBtn = $('#youtubeSearchBtn');
  const localKaraokeStatus = $('#localKaraokeStatus');
  const generatorModal = $('#generatorModal');
  const generatorTitle = $('#generatorTitle');
  const generatorText = $('#generatorText');
  const generatorCopyBtn = $('#generatorCopyBtn');
  const generatorCloseBtn = $('#generatorCloseBtn');
  const generatorModalClose = $('#generatorModalClose');
  const historyModal = $('#historyModal');
  const historyList = $('#historyList');
  const historyModalClose = $('#historyModalClose');
  const historyCloseBtn = $('#historyCloseBtn');
  const manageGeneratorsBtn = $('#manageGeneratorsBtn');
  const generatorManageModal = $('#generatorManageModal');
  const generatorManageTitle = $('#generatorManageTitle');
  const generatorManageClose = $('#generatorManageClose');
  const generatorManageCloseBtn = $('#generatorManageCloseBtn');
  const generatorTypeSelect = $('#generatorTypeSelect');
  const generatorsList = $('#generatorsList');
  const addGeneratorBtn = $('#addGeneratorBtn');
  const generatorEditModal = $('#generatorEditModal');
  const generatorEditTitle = $('#generatorEditTitle');
  const generatorEditClose = $('#generatorEditClose');
  const generatorEditText = $('#generatorEditText');
  const saveGeneratorBtn = $('#saveGeneratorBtn');
  const cancelGeneratorBtn = $('#cancelGeneratorBtn');
  const deleteGeneratorBtn = $('#deleteGeneratorBtn');

  // ============================================================================
  // CONSTANTS CONFIGURATION
  // ============================================================================
  
  /**
   * Application constants - all magic numbers and strings centralized here
   */
  const CONFIG = {
    // Timing constants (in milliseconds)
    TIMING: {
      MAX_HISTORY_ITEMS: 10,
      AUTO_SAVE_DEBOUNCE_MS: 500,
      AUTO_SAVE_TOAST_INTERVAL_MS: 10000,
      AUTO_SAVE_TOAST_DURATION_MS: 1500,
      RELOAD_DELAY_MS: 1000,
      TOAST_DURATION_MS: 5000,
      ERROR_TOAST_DURATION_MS: 3000,
      TOAST_AUTO_HIDE_DURATION_MS: 1200,
      RENDER_DELAY_MS: 100
    },
    
    // Storage configuration
    STORAGE: {
      DATA_FILENAME: 'blingus-data.json',
      DATA_DIR_NAME: 'data',
      API_ENDPOINT: '/api/blingus-data.php',
      // API key for server authentication (set via localStorage or environment)
      // To use: localStorage.setItem('blingusApiKey', 'your-key-here')
      API_KEY: localStorage.getItem('blingusApiKey') || null
    },
    
    // Safety limits
    LIMITS: {
      MAX_DELETED_DEFAULTS: 1000, // Safety threshold for corruption detection
      MAX_DATA_SIZE_MB: 10 // Maximum data size for server uploads
    },
    
    // CSS class names (for consistency)
    CLASSES: {
      CARD: 'card',
      CARD_HIGHLIGHTED: 'highlighted',
      CARD_ACTION: 'action-card',
      CARD_COPY: 'card__copy',
      CARD_EDIT: 'card__edit',
      CARD_META: 'card__meta',
      CARD_CHIP: 'card__chip',
      MODAL: 'modal',
      MODAL_SHOW: 'show',
      DARK_MODE: 'dark-mode'
    }
  };
  
  // Extract timing constants for backward compatibility
  const MAX_HISTORY_ITEMS = CONFIG.TIMING.MAX_HISTORY_ITEMS;
  const AUTO_SAVE_DEBOUNCE_MS = CONFIG.TIMING.AUTO_SAVE_DEBOUNCE_MS;
  const AUTO_SAVE_TOAST_INTERVAL_MS = CONFIG.TIMING.AUTO_SAVE_TOAST_INTERVAL_MS;
  const AUTO_SAVE_TOAST_DURATION_MS = CONFIG.TIMING.AUTO_SAVE_TOAST_DURATION_MS;
  const RELOAD_DELAY_MS = CONFIG.TIMING.RELOAD_DELAY_MS;
  const TOAST_DURATION_MS = CONFIG.TIMING.TOAST_DURATION_MS;
  const MAX_DELETED_DEFAULTS = CONFIG.LIMITS.MAX_DELETED_DEFAULTS;
  const ERROR_TOAST_DURATION_MS = CONFIG.TIMING.ERROR_TOAST_DURATION_MS;
  const TOAST_AUTO_HIDE_DURATION_MS = CONFIG.TIMING.TOAST_AUTO_HIDE_DURATION_MS;
  const RENDER_DELAY_MS = CONFIG.TIMING.RENDER_DELAY_MS;
  
  // ============================================================================
  // INPUT VALIDATION
  // ============================================================================
  
  /**
   * Validates text input (sanitizes and checks length)
   * @param {string} text - Text to validate
   * @param {number} maxLength - Maximum allowed length
   * @param {string} fieldName - Name of the field for error messages
   * @returns {Object} {valid: boolean, value: string, error: string|null}
   */
  function validateTextInput(text, maxLength = 10000, fieldName = 'Text') {
    if (typeof text !== 'string') {
      return { valid: false, value: '', error: `${fieldName} must be a string` };
    }
    
    const trimmed = text.trim();
    
    if (trimmed.length === 0) {
      return { valid: false, value: '', error: `${fieldName} cannot be empty` };
    }
    
    if (trimmed.length > maxLength) {
      return { 
        valid: false, 
        value: trimmed, 
        error: `${fieldName} is too long (max ${maxLength} characters)` 
      };
    }
    
    // Basic XSS prevention - remove script tags and dangerous attributes
    const sanitized = trimmed
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '');
    
    return { valid: true, value: sanitized, error: null };
  }
  
  /**
   * Validates YouTube URL or video ID
   * @param {string} url - YouTube URL or video ID
   * @returns {Object} {valid: boolean, videoId: string|null, error: string|null}
   */
  function validateYouTubeUrl(url) {
    if (!url || typeof url !== 'string') {
      return { valid: false, videoId: null, error: 'YouTube URL is required' };
    }
    
    const trimmed = url.trim();
    if (trimmed.length === 0) {
      return { valid: true, videoId: null, error: null }; // Optional field
    }
    
    // Extract video ID from various YouTube URL formats
    let videoId = null;
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
      /^([a-zA-Z0-9_-]{11})$/ // Direct video ID
    ];
    
    for (const pattern of patterns) {
      const match = trimmed.match(pattern);
      if (match) {
        videoId = match[1];
        break;
      }
    }
    
    if (!videoId) {
      return { valid: false, videoId: null, error: 'Invalid YouTube URL or video ID format' };
    }
    
    return { valid: true, videoId, error: null };
  }
  
  /**
   * Validates time format (seconds or mm:ss)
   * @param {string} time - Time string to validate
   * @returns {Object} {valid: boolean, seconds: number|null, error: string|null}
   */
  function validateTimeFormat(time) {
    if (!time || typeof time !== 'string') {
      return { valid: true, seconds: null, error: null }; // Optional field
    }
    
    const trimmed = time.trim();
    if (trimmed.length === 0) {
      return { valid: true, seconds: null, error: null };
    }
    
    // Try to parse as mm:ss format
    const mmssMatch = trimmed.match(/^(\d+):(\d{2})$/);
    if (mmssMatch) {
      const minutes = parseInt(mmssMatch[1], 10);
      const seconds = parseInt(mmssMatch[2], 10);
      if (seconds >= 60) {
        return { valid: false, seconds: null, error: 'Seconds must be less than 60' };
      }
      return { valid: true, seconds: minutes * 60 + seconds, error: null };
    }
    
    // Try to parse as plain seconds
    const seconds = parseInt(trimmed, 10);
    if (isNaN(seconds) || seconds < 0) {
      return { valid: false, seconds: null, error: 'Invalid time format. Use seconds (e.g., 30) or mm:ss (e.g., 1:30)' };
    }
    
    return { valid: true, seconds, error: null };
  }
  
  // ============================================================================
  // ERROR HANDLING
  // ============================================================================
  
  /**
   * Centralized error handler
   * @param {string} context - Context where error occurred
   * @param {Error|string} error - Error object or message
   * @param {string|null} userMessage - User-friendly error message
   */
  function handleError(context, error, userMessage = null) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`[${context}]`, error);
    
    if (userMessage) {
      showToast(userMessage, ERROR_TOAST_DURATION_MS);
    } else if (errorMessage) {
      showToast(`Error: ${errorMessage}`, ERROR_TOAST_DURATION_MS);
    }
  }
  
  // Common merge logic helper: merges defaults with user items, filtering deletions and applying edits
  function mergeItems(defaultItems, userItems, deletedIds, editedDefaults, getIdFn) {
    // Filter out deleted items and apply edits
    const filteredDefaults = defaultItems.map((item, index) => {
      const itemId = getIdFn(item, index);
      // Check if deleted
      if (deletedIds.includes(itemId)) {
        debugLog('Filtering out deleted item:', itemId, item);
        return null;
      }
      // Check if edited
      if (editedDefaults && editedDefaults[itemId]) {
        return editedDefaults[itemId];
      }
      return item;
    }).filter(item => item !== null);
    
    // Ensure userItems is an array
    const userArray = Array.isArray(userItems) ? userItems : [];
    
    return [...filteredDefaults, ...userArray];
  }
  
  // localStorage keys
  const userItemsKey = 'blingusUserItemsV1';
  const deletedDefaultsKey = 'blingusDeletedDefaultsV1';
  const historyKey = 'blingusHistoryV1';
  const darkModeKey = 'blingusDarkModeV1';
  const generatorsKey = 'blingusGeneratorsV1';
  const editedDefaultsKey = 'blingusEditedDefaultsV1';
  const deletedGeneratorDefaultsKey = 'blingusDeletedGeneratorDefaultsV1';
  const partyMembersKey = 'blingusPartyMembersV1';
  const DEFAULT_PARTY_MEMBERS = [
    'Blingus',
    'Brawn O\'Neil',
    'Puck Pinewhistle',
    'Vadania Amakiir',
    'Bo',
  ];
  
  // File-based storage - auto-detect server vs local
  let dataDirectoryHandle = null;
  const DATA_FILENAME = CONFIG.STORAGE.DATA_FILENAME;
  const DATA_DIR_NAME = CONFIG.STORAGE.DATA_DIR_NAME;
  const API_ENDPOINT = CONFIG.STORAGE.API_ENDPOINT;
  
  // Debug: Log the endpoint being used
  debugLog('API Endpoint:', API_ENDPOINT);
  debugLog('Full API URL:', window.location.origin + API_ENDPOINT);
  
  // Detect if running on a web server (not localhost)
  const isLocalhost = window.location.hostname === 'localhost' || 
                     window.location.hostname === '127.0.0.1' ||
                     window.location.protocol === 'file:';
  const isOnServer = !isLocalhost && (window.location.protocol === 'http:' || window.location.protocol === 'https:');
  
  // Check if File System Access API is supported (for local use)
  const fileSystemSupported = 'showDirectoryPicker' in window;
  
  // Check if PHP API is available (even on localhost)
  // This allows server storage to work even when accessing via localhost
  let phpApiAvailable = false;
  async function checkPhpApiAvailability() {
    if (window.location.protocol === 'file:') {
      return false; // Can't use PHP API with file:// protocol
    }
    try {
      const response = await fetch(API_ENDPOINT + '?action=load', createFetchOptions('GET'));
      // If we get a response (even 404/error), PHP is available
      // 404 means PHP is working but no data file exists yet
      // Network errors mean PHP is not available
      phpApiAvailable = response.status !== 0 && !response.type.includes('opaque');
      return phpApiAvailable;
    } catch (error) {
      // Network error or CORS issue - PHP API not available
      phpApiAvailable = false;
      return false;
    }
  }
  
  debugLog('Storage mode detection:', {
    isLocalhost,
    isOnServer,
    protocol: window.location.protocol,
    hostname: window.location.hostname,
    fileSystemSupported,
    phpApiAvailable: 'checking...'
  });
  
  // Initialize file storage - detect mode and load data
  async function initFileStorage() {
    // Check if PHP API is available (even on localhost)
    const phpAvailable = await checkPhpApiAvailability();
    
    debugLog('Storage mode detection (after PHP check):', {
      isLocalhost,
      isOnServer,
      phpApiAvailable: phpAvailable,
      willUseServerStorage: phpAvailable || isOnServer
    });
    
    // Update file storage button UI now that we know PHP availability
    setupFileStorageButton();
    
    // Use server storage if PHP API is available OR if we're on a remote server
    if (phpAvailable || isOnServer) {
      // On server: use server-side API
      return await loadDataFromServer();
    } else {
      // Local: try File System Access API
      if (!fileSystemSupported) {
        return false;
      }
      
      try {
        // Try to get saved directory handle from IndexedDB
        const savedHandle = await getSavedDirectoryHandle();
        if (savedHandle) {
          dataDirectoryHandle = savedHandle;
          return await loadDataFromFile();
        }
        
        return false;
      } catch (error) {
        return false;
      }
    }
  }
  
  /**
   * Creates fetch options with authentication if API key is configured
   * @param {string} method - HTTP method (GET, POST, etc.)
   * @param {Object} body - Request body (will be JSON stringified)
   * @param {Object} additionalHeaders - Additional headers to include
   * @returns {Object} Fetch options object
   */
  function createFetchOptions(method, body = null, additionalHeaders = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...additionalHeaders
    };
    
    // Add API key if configured
    if (CONFIG.STORAGE.API_KEY) {
      headers['Authorization'] = `Bearer ${CONFIG.STORAGE.API_KEY}`;
    }
    
    const options = {
      method,
      headers
    };
    
    if (body !== null) {
      options.body = JSON.stringify(body);
    }
    
    return options;
  }
  
  // Server-side storage functions
  async function saveDataToServer() {
    // Use server storage if PHP API is available OR if we're on a remote server
    if (!phpApiAvailable && !isOnServer) return false;
    
    try {
      const data = getAllUserData();
      
      // Validate data can be serialized
      try {
        JSON.stringify(data);
      } catch (e) {
        console.error('Error serializing data:', e);
        throw new Error('Data contains invalid values that cannot be serialized: ' + e.message);
      }
      
      const requestBody = {
        action: 'save',
        data: data
      };
      
      debugLog('Attempting to save to server:', {
        endpoint: API_ENDPOINT,
        fullUrl: window.location.origin + API_ENDPOINT,
        method: 'POST',
        bodySize: JSON.stringify(requestBody).length
      });
      
      // Large saves go in small pieces so a strict proxy cannot stall them (see ChunkedPost).
      const saveOptions = createFetchOptions('POST', requestBody);
      const response = window.ChunkedPost
        ? await window.ChunkedPost.post(API_ENDPOINT, saveOptions.body, saveOptions.headers)
        : await fetch(API_ENDPOINT, saveOptions);
      
      debugLog('Response received:', {
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries())
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          return true;
        } else {
          console.error('Server returned error:', result.error || result.message);
          throw new Error(result.error || result.message || 'Unknown server error');
        }
      } else {
        let errorText = '';
        let errorMessage = '';
        try {
          errorText = await response.text();
          console.error('Server error response:', errorText);
          try {
            const errorJson = JSON.parse(errorText);
            if (errorJson.error) {
              errorMessage = errorJson.error;
            } else if (errorJson.message) {
              errorMessage = errorJson.message;
            }
          } catch (e) {
            // Not JSON, use raw text
            errorMessage = errorText || response.statusText;
          }
        } catch (e) {
          errorMessage = response.statusText;
        }
        
        console.error('HTTP error:', response.status, response.statusText);
        console.error('Error message:', errorMessage);
        console.error('Full error text:', errorText);
        
        if (response.status === 400) {
          console.error('400 Bad Request Details:', {
            url: window.location.origin + API_ENDPOINT,
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            bodySize: JSON.stringify(requestBody).length,
            errorMessage: errorMessage
          });
          throw new Error(`400 Bad Request: ${errorMessage || 'Invalid request format. Check server logs for details.'}`);
        }
        if (response.status === 405) {
          console.error('405 Error Details:', {
            url: window.location.origin + API_ENDPOINT,
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            bodySize: JSON.stringify(requestBody).length
          });
          throw new Error('405 Method Not Allowed - Server/web server is blocking POST requests. Check nginx/apache configuration or PHP setup.');
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}${errorMessage ? ' - ' + errorMessage : ''}`);
      }
    } catch (error) {
      console.error('Error saving to server:', error);
      console.error('API endpoint:', API_ENDPOINT);
      console.error('Full URL:', window.location.origin + API_ENDPOINT);
      throw error; // Re-throw to show actual error message
    }
  }
  
  function applyLoadedCharacter(data) {
    const api = window.CharacterSheet;
    if (!api?.setFromData) return false;
    const who = api.getActiveId?.() || api.lockedCharacterId?.() || 'blingus';
    const pack = data && data.characters;
    if (pack && pack[who] && (!api.acceptsRemoteSheet || api.acceptsRemoteSheet(pack[who]))) {
      api.setFromData(pack[who]);
      return true;
    }
    if (data && data.character && (!api.acceptsRemoteSheet || api.acceptsRemoteSheet(data.character))) {
      api.setFromData(data.character);
      return true;
    }
    return false;
  }

  function applyLoadedPersonality(data) {
    if (!data || !window.OutcomeGenerate?.setPersonality) return false;
    const who = window.OutcomeGenerate.personalityId?.()
      || window.CharacterSheet?.getActiveId?.()
      || window.CharacterSheet?.lockedCharacterId?.()
      || 'blingus';
    const map = data.personalities && typeof data.personalities === 'object' ? data.personalities : null;
    const fromMap = map && typeof map[who] === 'string' ? map[who] : '';
    const shared = typeof data.personality === 'string' ? data.personality : '';
    const incoming = fromMap || (who === 'blingus' ? shared : '');
    if (!incoming.trim()) return false;
    const owner = window.OutcomeGenerate.personalityOwner?.(incoming);
    if (owner && owner !== who) return false;
    window.OutcomeGenerate.setPersonality(incoming);
    return true;
  }

  async function loadDataFromServer() {
    // Use server storage if PHP API is available OR if we're on a remote server
    if (!phpApiAvailable && !isOnServer) return false;
    
    try {
      const response = await fetch(API_ENDPOINT + '?action=load', createFetchOptions('GET'));
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data) {
          // Apply loaded data to localStorage
          const data = result.data;
          if (data.userItems !== undefined) localStorage.setItem(userItemsKey, JSON.stringify(data.userItems));
          if (data.deletedDefaults !== undefined) localStorage.setItem(deletedDefaultsKey, JSON.stringify(data.deletedDefaults));
          if (data.history !== undefined) localStorage.setItem(historyKey, JSON.stringify(data.history));
          if (data.generators !== undefined) {
            // Normalize generators structure
            let generators = data.generators;
            if (typeof generators === 'object' && generators !== null) {
              generators = {
                battleCries: Array.isArray(generators.battleCries) ? generators.battleCries : [],
                insults: Array.isArray(generators.insults) ? generators.insults : [],
                compliments: Array.isArray(generators.compliments) ? generators.compliments : [],
                introductions: Array.isArray(generators.introductions) ? generators.introductions : []
              };
            } else {
              generators = { battleCries: [], insults: [], compliments: [], introductions: [] };
            }
            localStorage.setItem(generatorsKey, JSON.stringify(generators));
          }
          if (data.editedGeneratorDefaults !== undefined) localStorage.setItem(editedDefaultsKey, JSON.stringify(data.editedGeneratorDefaults));
          if (data.deletedGeneratorDefaults !== undefined) localStorage.setItem(deletedGeneratorDefaultsKey, JSON.stringify(data.deletedGeneratorDefaults));
          if (data.darkMode !== undefined) localStorage.setItem(darkModeKey, data.darkMode ? 'true' : 'false');
          if (data.partyMembers !== undefined) localStorage.setItem(partyMembersKey, JSON.stringify(data.partyMembers));
          if (data.workflowCatalog && window.WorkflowCatalog?.importState) {
            window.WorkflowCatalog.importState(data.workflowCatalog);
          }
          applyLoadedCharacter(data);
          applyLoadedPersonality(data);
          if (window.OutcomeGenerate?.importMood && (data.mood !== undefined || data.moodCustom !== undefined)) {
            window.OutcomeGenerate.importMood(data.mood, data.moodCustom);
          } else if (data.mood !== undefined && window.OutcomeGenerate?.setMood) {
            window.OutcomeGenerate.setMood(data.mood);
          }
          if (data.rating !== undefined && window.OutcomeGenerate?.setRating) {
            window.OutcomeGenerate.setRating(data.rating);
          }
          if (data.humor !== undefined && window.OutcomeGenerate?.setHumor) {
            window.OutcomeGenerate.setHumor(data.humor);
          }
          
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Error loading from server:', error);
      return false;
    }
  }
  
  // Prompt user to select data directory
  async function promptForDataDirectory() {
    try {
      const handle = await window.showDirectoryPicker({
        mode: 'readwrite',
        startIn: 'documents'
      });
      
      // Check if 'data' subdirectory exists, create if not
      try {
        dataDirectoryHandle = await handle.getDirectoryHandle(DATA_DIR_NAME, { create: true });
      } catch (e) {
        // If we can't create subdirectory, use the selected directory directly
        dataDirectoryHandle = handle;
      }
      
      // Save handle for future use
      await saveDirectoryHandle(dataDirectoryHandle);
      showToast('✓ Data directory selected');
      return true;
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Error selecting directory:', error);
      }
      return false;
    }
  }
  
  // Save directory handle to IndexedDB
  async function saveDirectoryHandle(handle) {
    try {
      const db = await openDB();
      const transaction = db.transaction(['handles'], 'readwrite');
      const store = transaction.objectStore('handles');
      await store.put({ id: 'dataDir', handle: handle });
    } catch (error) {
      console.error('Error saving directory handle:', error);
    }
  }
  
  // Get saved directory handle from IndexedDB
  async function getSavedDirectoryHandle() {
    try {
      const db = await openDB();
      const transaction = db.transaction(['handles'], 'readonly');
      const store = transaction.objectStore('handles');
      const result = await store.get('dataDir');
      return result ? result.handle : null;
    } catch (error) {
      console.error('Error getting directory handle:', error);
      return null;
    }
  }
  
  // Open IndexedDB for storing file handles
  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('blingusFileStorage', 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('handles')) {
          db.createObjectStore('handles', { keyPath: 'id' });
        }
      };
    });
  }
  
  // Get all user data
  function getAllUserData() {
    return {
      // Default content (complete datasets)
      defaultSpells: spells,
      defaultAdultSpells: adultSpells,
      defaultBardic: bardic,
      defaultMockery: mockery,
      defaultActions: characterActions,
      defaultCriticalHits: criticalHits,
      defaultCriticalFailures: criticalFailures,
      defaultSkillChecks: skillChecks,
      // User preferences
      darkMode: localStorage.getItem(darkModeKey) === 'true',
      
      // User-added content
      userItems: JSON.parse(localStorage.getItem(userItemsKey) || '{}'),
      
      // Default item modifications (edits and deletions)
      deletedDefaults: JSON.parse(localStorage.getItem(deletedDefaultsKey) || '{}'),
      
      // Usage history
      history: JSON.parse(localStorage.getItem(historyKey) || '[]'),

      // Party roster for Outcomes targeting
      partyMembers: loadPartyMembers(),

      character: (window.CharacterSheet?.getActiveId?.() || 'blingus') === 'blingus'
        ? (window.CharacterSheet?.get?.() || null)
        : undefined,
      characters: (function () {
        const who = window.CharacterSheet?.getActiveId?.() || 'blingus';
        const sheet = window.CharacterSheet?.get?.();
        return sheet ? { [who]: sheet } : null;
      })(),
      personality: (window.CharacterSheet?.getActiveId?.() || 'blingus') === 'blingus'
        ? (window.OutcomeGenerate?.getPersonality?.() || null)
        : undefined,
      personalities: (function () {
        const who = window.OutcomeGenerate?.personalityId?.()
          || window.CharacterSheet?.getActiveId?.()
          || 'blingus';
        const text = window.OutcomeGenerate?.getPersonality?.();
        return text ? { [who]: text } : null;
      })(),
      mood: window.OutcomeGenerate?.getMood?.() || null,
      moodCustom: window.OutcomeGenerate?.getCustomMoodText?.() || '',
      rating: window.OutcomeGenerate?.getRating?.() || null,
      humor: window.OutcomeGenerate?.getHumor?.() || null,
      workflowCatalog: window.WorkflowCatalog?.exportState?.() || null,
      
      // Metadata
      version: '1.5',
      timestamp: new Date().toISOString(),
      exportNote: 'Complete export including character sheet, personality, mood, rating, party, and history.'
    };
  }
  
  // Save data to file
  async function saveDataToFile() {
    if (!dataDirectoryHandle) {
      // Fallback to localStorage (already happens automatically)
      return false;
    }
    
    try {
      const data = getAllUserData();
      const json = JSON.stringify(data, null, 2);
      
      // Get or create the data file
      const fileHandle = await dataDirectoryHandle.getFileHandle(DATA_FILENAME, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(json);
      await writable.close();
      
      return true;
    } catch (error) {
      // If permission lost, clear handle
      if (error.name === 'NotAllowedError' || error.name === 'NotFoundError') {
        dataDirectoryHandle = null;
      }
      return false;
    }
  }
  
  // Load data from file
  async function loadDataFromFile() {
    if (!dataDirectoryHandle) {
      return false;
    }
    
    try {
      const fileHandle = await dataDirectoryHandle.getFileHandle(DATA_FILENAME);
      const file = await fileHandle.getFile();
      const text = await file.text();
      const data = JSON.parse(text);
      
      // Apply loaded data to localStorage
      if (data.userItems !== undefined) localStorage.setItem(userItemsKey, JSON.stringify(data.userItems));
      if (data.deletedDefaults !== undefined) localStorage.setItem(deletedDefaultsKey, JSON.stringify(data.deletedDefaults));
      if (data.history !== undefined) localStorage.setItem(historyKey, JSON.stringify(data.history));
      if (data.voicePresets !== undefined) localStorage.setItem(voicePresetsKey, JSON.stringify(data.voicePresets));
      if (data.generators !== undefined) {
        // Normalize generators structure
        let generators = data.generators;
        if (typeof generators === 'object' && generators !== null) {
          generators = {
            battleCries: Array.isArray(generators.battleCries) ? generators.battleCries : [],
            insults: Array.isArray(generators.insults) ? generators.insults : [],
            compliments: Array.isArray(generators.compliments) ? generators.compliments : [],
            introductions: Array.isArray(generators.introductions) ? generators.introductions : []
          };
        } else {
          generators = { battleCries: [], insults: [], compliments: [], introductions: [] };
        }
        localStorage.setItem(generatorsKey, JSON.stringify(generators));
      }
      if (data.editedGeneratorDefaults !== undefined) localStorage.setItem(editedDefaultsKey, JSON.stringify(data.editedGeneratorDefaults));
      if (data.deletedGeneratorDefaults !== undefined) localStorage.setItem(deletedGeneratorDefaultsKey, JSON.stringify(data.deletedGeneratorDefaults));
      if (data.darkMode !== undefined) localStorage.setItem(darkModeKey, data.darkMode ? 'true' : 'false');
      if (data.partyMembers !== undefined) localStorage.setItem(partyMembersKey, JSON.stringify(data.partyMembers));
      if (data.workflowCatalog && window.WorkflowCatalog?.importState) {
        window.WorkflowCatalog.importState(data.workflowCatalog);
      }
      applyLoadedCharacter(data);
      applyLoadedPersonality(data);
      if (window.OutcomeGenerate?.importMood && (data.mood !== undefined || data.moodCustom !== undefined)) {
        window.OutcomeGenerate.importMood(data.mood, data.moodCustom);
      } else if (data.mood !== undefined && window.OutcomeGenerate?.setMood) {
        window.OutcomeGenerate.setMood(data.mood);
      }
      if (data.rating !== undefined && window.OutcomeGenerate?.setRating) {
        window.OutcomeGenerate.setRating(data.rating);
      }
      if (data.humor !== undefined && window.OutcomeGenerate?.setHumor) {
        window.OutcomeGenerate.setHumor(data.humor);
      }
      
      return true;
    } catch (error) {
      return false;
    }
  }
  
  // Debounced auto-save (works for both file and server)
  let fileSaveTimeout = null;
  let isSavingToServer = false;
  let lastAutoSaveToast = 0;
  function scheduleFileSave() {
    if (fileSaveTimeout) clearTimeout(fileSaveTimeout);
    fileSaveTimeout = setTimeout(async () => {
      if (phpApiAvailable || isOnServer) {
        if (!isSavingToServer) {
          isSavingToServer = true;
          try {
            const success = await saveDataToServer();
            if (success) {
              // Only show toast occasionally (every 10 seconds max) to avoid spam
              const now = Date.now();
              if (now - lastAutoSaveToast > AUTO_SAVE_TOAST_INTERVAL_MS) {
                showToast('💾 Auto-saved', AUTO_SAVE_TOAST_DURATION_MS);
                lastAutoSaveToast = now;
              }
            }
          } catch (error) {
            console.error('Auto-save failed:', error);
            showToast('⚠️ Auto-save failed', ERROR_TOAST_DURATION_MS);
          } finally {
            isSavingToServer = false;
          }
        }
      } else if (dataDirectoryHandle) {
        saveDataToFile();
      }
    }, AUTO_SAVE_DEBOUNCE_MS); // Wait after last change for faster feedback
  }

  window.addEventListener('workflow-catalog-change', () => {
    scheduleFileSave();
  });
  window.addEventListener('blingus-character-change', () => {
    scheduleFileSave();
  });
  
  // Load user items from localStorage
  function loadUserItems() {
    try {
      const raw = localStorage.getItem(userItemsKey);
      const defaultStructure = { spells: {}, adultSpells: {}, bardic: {}, classLines: {}, mockery: {}, actions: {}, criticalHits: {}, criticalFailures: {}, skillChecks: {}, songs: {} };
      if (!raw) {
        return defaultStructure;
      }
      const parsed = JSON.parse(raw);
      // Ensure all sections exist (in case data is incomplete)
      return {
        spells: parsed.spells || {},
        adultSpells: parsed.adultSpells || {},
        bardic: parsed.bardic || {},
        classLines: parsed.classLines || {},
        mockery: parsed.mockery || {},
        actions: parsed.actions || {},
        criticalHits: parsed.criticalHits || {},
        criticalFailures: parsed.criticalFailures || {},
        skillChecks: parsed.skillChecks || {},
        songs: parsed.songs || {}
      };
    } catch(e) {
      console.error('Error loading user items:', e);
      return { spells: {}, adultSpells: {}, bardic: {}, classLines: {}, mockery: {}, actions: {}, criticalHits: {}, criticalFailures: {}, skillChecks: {}, songs: {} };
    }
  }
  
  // Load deleted defaults from localStorage
  function loadDeletedDefaults() {
    try {
      const raw = localStorage.getItem(deletedDefaultsKey);
      if (!raw) {
        return { spells: {}, adultSpells: {}, bardic: {}, classLines: {}, mockery: {}, actions: {}, criticalHits: {}, criticalFailures: {}, skillChecks: {}, songs: {} };
      }
      const parsed = JSON.parse(raw);
      // Ensure structure is correct
      return {
        spells: parsed.spells || {},
        adultSpells: parsed.adultSpells || {},
        bardic: parsed.bardic || {},
        classLines: parsed.classLines || {},
        mockery: parsed.mockery || {},
        actions: parsed.actions || {},
        criticalHits: parsed.criticalHits || {},
        criticalFailures: parsed.criticalFailures || {},
        songs: parsed.songs || {}
      };
    } catch(e) {
      console.error('Error loading deleted defaults:', e);
      return { spells: {}, adultSpells: {}, bardic: {}, mockery: {}, actions: {}, criticalHits: {}, criticalFailures: {} };
    }
  }
  
  // Save user items to localStorage
  function saveUserItems(userItems) {
    try {
      localStorage.setItem(userItemsKey, JSON.stringify(userItems));
      scheduleFileSave();
    } catch(e) {
      handleError('saveUserItems', e, 'Failed to save user items');
    }
  }
  
  // Save deleted defaults to localStorage
  function saveDeletedDefaults(deletedDefaults) {
    try {
      localStorage.setItem(deletedDefaultsKey, JSON.stringify(deletedDefaults));
      scheduleFileSave();
    } catch(e) {
      handleError('saveDeletedDefaults', e, 'Failed to save deleted defaults');
    }
  }

  // Load user generators from localStorage
  function loadUserGenerators() {
    try {
      const raw = localStorage.getItem(generatorsKey);
      let parsed = raw ? JSON.parse(raw) : { battleCries: [], insults: [], compliments: [], introductions: [] };
      
      // Ensure structure is correct - each type should be an array
      if (!parsed.battleCries || !Array.isArray(parsed.battleCries)) {
        parsed.battleCries = [];
      }
      if (!parsed.insults || !Array.isArray(parsed.insults)) {
        parsed.insults = [];
      }
      if (!parsed.compliments || !Array.isArray(parsed.compliments)) {
        parsed.compliments = [];
      }
      if (!parsed.introductions || !Array.isArray(parsed.introductions)) {
        parsed.introductions = [];
      }
      
      // Filter out any non-string values (cleanup)
      parsed.battleCries = parsed.battleCries.filter(item => typeof item === 'string');
      parsed.insults = parsed.insults.filter(item => typeof item === 'string');
      parsed.compliments = parsed.compliments.filter(item => typeof item === 'string');
      parsed.introductions = parsed.introductions.filter(item => typeof item === 'string');
      
      return parsed;
    } catch(e) {
      console.error('Error loading generators:', e);
      return { battleCries: [], insults: [], compliments: [], introductions: [] };
    }
  }

  // Save user generators to localStorage
  function saveUserGenerators(userGenerators) {
    try {
      localStorage.setItem(generatorsKey, JSON.stringify(userGenerators));
      scheduleFileSave();
    } catch(e) {
      console.error('Failed to save generators:', e);
    }
  }

  // Load edited defaults
  function loadEditedDefaults() {
    try {
      const raw = localStorage.getItem(editedDefaultsKey);
      return raw ? JSON.parse(raw) : { battleCries: {}, insults: {}, compliments: {} };
    } catch(e) {
      return { battleCries: {}, insults: {}, compliments: {} };
    }
  }

  // Save edited defaults
  function saveEditedDefaults(editedDefaults) {
    try {
      localStorage.setItem(editedDefaultsKey, JSON.stringify(editedDefaults));
      scheduleFileSave();
    } catch(e) {
      console.error('Failed to save edited defaults:', e);
    }
  }

  // Load deleted defaults
  function loadDeletedGeneratorDefaults() {
    try {
      const raw = localStorage.getItem(deletedGeneratorDefaultsKey);
      const result = raw ? JSON.parse(raw) : { battleCries: [], insults: [], compliments: [] };
      // Ensure all types exist
      if (!result.battleCries) result.battleCries = [];
      if (!result.insults) result.insults = [];
      if (!result.compliments) result.compliments = [];
      debugLog('loadDeletedGeneratorDefaults:', result);
      return result;
    } catch(e) {
      console.error('Error loading deleted generator defaults:', e);
      return { battleCries: [], insults: [], compliments: [] };
    }
  }

  // Save deleted defaults
  function saveDeletedGeneratorDefaults(deletedDefaults) {
    try {
      localStorage.setItem(deletedGeneratorDefaultsKey, JSON.stringify(deletedDefaults));
      scheduleFileSave();
    } catch(e) {
      console.error('Failed to save deleted generator defaults:', e);
    }
  }

  // Get merged generators (defaults + user-added, respecting edits and deletions)
  function loadPartyMembers() {
    try {
      const raw = localStorage.getItem(partyMembersKey);
      if (!raw) return DEFAULT_PARTY_MEMBERS.slice();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return DEFAULT_PARTY_MEMBERS.slice();
      const cleaned = parsed
        .filter((n) => typeof n === 'string')
        .map((n) => n.trim())
        .filter(Boolean);
      const migrated = migratePartyRoster(cleaned.length ? cleaned : DEFAULT_PARTY_MEMBERS.slice());
      if (JSON.stringify(migrated) !== JSON.stringify(cleaned)) {
        try { localStorage.setItem(partyMembersKey, JSON.stringify(migrated)); } catch (e) { /* ignore */ }
      }
      return migrated;
    } catch (e) {
      return DEFAULT_PARTY_MEMBERS.slice();
    }
  }

  /**
   * Canonical name is Vadania Amakiir; table nicknames (Vandan, Van Damme)
   * collapse to that so the roster stays one person.
   */
  function migratePartyRoster(members) {
    const out = [];
    let needsVadania = false;
    members.forEach((name) => {
      const key = name.toLowerCase();
      if (
        key === 'vandan'
        || key === 'van damme'
        || key === 'vandamme'
        || key === 'vadania'
      ) {
        needsVadania = true;
        return;
      }
      if (key === 'vadania amakiir') {
        needsVadania = true;
        return;
      }
      out.push(name);
    });
    if (needsVadania && !out.some((n) => n.toLowerCase() === 'vadania amakiir')) {
      out.push('Vadania Amakiir');
    }
    return out.length ? out : DEFAULT_PARTY_MEMBERS.slice();
  }

  function savePartyMembers(members) {
    const cleaned = (Array.isArray(members) ? members : [])
      .filter((n) => typeof n === 'string')
      .map((n) => n.trim())
      .filter(Boolean);
    const unique = [];
    const seen = new Set();
    cleaned.forEach((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      unique.push(name);
    });
    localStorage.setItem(partyMembersKey, JSON.stringify(unique));
    scheduleFileSave();
    return unique;
  }

  function addPartyMember(name) {
    const trimmed = String(name || '').trim();
    if (!trimmed) return loadPartyMembers();
    const members = loadPartyMembers();
    if (members.some((m) => m.toLowerCase() === trimmed.toLowerCase())) {
      return members;
    }
    members.push(trimmed);
    return savePartyMembers(members);
  }

  function removePartyMember(name) {
    const key = String(name || '').trim().toLowerCase();
    const members = loadPartyMembers().filter((m) => m.toLowerCase() !== key);
    return savePartyMembers(members.length ? members : DEFAULT_PARTY_MEMBERS.slice());
  }

  function formatDirectedLine(name, line) {
    return name + ':\n' + line;
  }

  function pickIntroductionForName(name, pool) {
    const needle = String(name || '').trim().toLowerCase();
    if (!needle) return null;
    const tokens = needle.split(/\s+/).filter(Boolean);
    const first = tokens[0] || needle;
    const matches = pool.filter((line) => {
      const lower = String(line).toLowerCase();
      return lower.includes(needle) || lower.includes(first);
    });
    if (!matches.length) return null;
    return matches[Math.floor(Math.random() * matches.length)];
  }

  function getMergedGenerators(type) {
    const defaults = {
      battleCries: battleCries,
      insults: insults,
      compliments: compliments,
      introductions: introductions
    };
    const userAdded = loadUserGenerators();
    const editedDefaults = loadEditedDefaults();
    const deletedDefaults = loadDeletedGeneratorDefaults();
    
    debugLog('getMergedGenerators for', type);
    debugLog('Deleted defaults:', deletedDefaults[type]);
    debugLog('User added:', userAdded[type]);
    
    // Use common merge logic
    const getIdFn = (item, index) => `${type}_${index}`;
    const merged = mergeItems(
      defaults[type] || [],
      userAdded[type] || [],
      deletedDefaults[type] || [],
      editedDefaults[type],
      getIdFn
    );
    
    debugLog('Merged list length:', merged.length);
    debugLog('User added items:', userAdded[type]);
    return merged;
  }
  
  // Generate unique ID for an item
  function getItemId(section, item) {
    if (section === 'actions' || section === 'criticalHits' || section === 'criticalFailures' || section === 'skillChecks') {
      return typeof item === 'string' ? item : '';
    }
    return `${item.t}|${item.s}|${item.a}|${item.adult ? '1' : '0'}`;
  }

  function legacySpellCategories(category) {
    if (category === 'Enlarge' || category === 'Reduce') return ['Enlarge/Reduce'];
    return [];
  }

  function collectUserCategoryItems(section, category) {
    const out = [];
    const seen = new Set();
    const idSection = section === 'adultSpells' ? 'spells' : section;
    [category].concat(legacySpellCategories(category)).forEach((cat) => {
      const list = userItems[section]?.[cat];
      if (!Array.isArray(list)) return;
      list.forEach((item) => {
        if (!item) return;
        const id = getItemId(idSection, item);
        if (seen.has(id)) return;
        seen.add(id);
        out.push(item);
      });
    });
    return out;
  }

  function collectDeletedIds(section, category) {
    const out = [];
    [category].concat(legacySpellCategories(category)).forEach((cat) => {
      const list = deletedDefaults[section]?.[cat];
      if (!Array.isArray(list)) return;
      list.forEach((id) => {
        if (!out.includes(id)) out.push(id);
      });
    });
    return out;
  }

  function migrateEnlargeReduceUserData() {
    const legacy = 'Enlarge/Reduce';
    let changedItems = false;
    let changedDeleted = false;
    ['spells', 'adultSpells'].forEach((section) => {
      const list = userItems[section] && userItems[section][legacy];
      if (Array.isArray(list) && list.length) {
        if (!userItems[section].Enlarge) userItems[section].Enlarge = [];
        list.forEach((item) => {
          if (!item) return;
          const exists = userItems[section].Enlarge.some((x) =>
            x && x.t === item.t && x.s === item.s && x.a === item.a
          );
          if (!exists) userItems[section].Enlarge.push(item);
        });
        delete userItems[section][legacy];
        changedItems = true;
      }
      const del = deletedDefaults[section] && deletedDefaults[section][legacy];
      if (Array.isArray(del) && del.length) {
        if (!deletedDefaults[section].Enlarge) deletedDefaults[section].Enlarge = [];
        del.forEach((id) => {
          if (!deletedDefaults[section].Enlarge.includes(id)) {
            deletedDefaults[section].Enlarge.push(id);
          }
        });
        delete deletedDefaults[section][legacy];
        changedDeleted = true;
      }
    });
    const bardicAliases = {
      'Combat Inspiration - Damage': 'Cutting Words - Damage',
      'Combat Inspiration - AC/Defense': 'Cutting Words - Attack',
    };
    Object.keys(bardicAliases).forEach((legacy) => {
      const dest = bardicAliases[legacy];
      const list = userItems.bardic && userItems.bardic[legacy];
      if (Array.isArray(list) && list.length) {
        if (!userItems.bardic[dest]) userItems.bardic[dest] = [];
        list.forEach((item) => {
          if (!item) return;
          const exists = userItems.bardic[dest].some((x) =>
            x && x.t === item.t && x.s === item.s && x.a === item.a
          );
          if (!exists) userItems.bardic[dest].push(item);
        });
        delete userItems.bardic[legacy];
        changedItems = true;
      }
      const del = deletedDefaults.bardic && deletedDefaults.bardic[legacy];
      if (Array.isArray(del) && del.length) {
        if (!deletedDefaults.bardic[dest]) deletedDefaults.bardic[dest] = [];
        del.forEach((id) => {
          if (!deletedDefaults.bardic[dest].includes(id)) {
            deletedDefaults.bardic[dest].push(id);
          }
        });
        delete deletedDefaults.bardic[legacy];
        changedDeleted = true;
      }
    });
    if (changedItems) saveUserItems(userItems);
    if (changedDeleted) saveDeletedDefaults(deletedDefaults);
  }
  
  let userItems = loadUserItems();
  let deletedDefaults = loadDeletedDefaults();
  
  // Debug: Log user items on load
  debugLog('Loaded user items:', userItems);
  debugLog('Loaded deleted defaults:', deletedDefaults);
  
  // Safety check: Clear deletedDefaults if it seems corrupted (has non-array values)
  let needsReset = false;
  for (const section in deletedDefaults) {
    if (deletedDefaults[section] && typeof deletedDefaults[section] === 'object') {
      for (const category in deletedDefaults[section]) {
        if (!Array.isArray(deletedDefaults[section][category])) {
          console.warn(`Found corrupted deletedDefaults entry: ${section}/${category}`);
          needsReset = true;
        }
      }
    } else if (deletedDefaults[section] && typeof deletedDefaults[section] !== 'object') {
      console.warn(`Found non-object deletedDefaults section: ${section}`);
      needsReset = true;
    }
  }
  
  // Also check if deletedDefaults has excessive entries (likely corrupted)
  const totalDeleted = Object.values(deletedDefaults).reduce((sum, section) => {
    if (typeof section === 'object') {
      return sum + Object.values(section).reduce((s, cat) => s + (Array.isArray(cat) ? cat.length : 0), 0);
    }
    return sum;
  }, 0);
  
  if (totalDeleted > MAX_DELETED_DEFAULTS) {
    console.warn(`Found excessive deleted defaults (${totalDeleted} entries). Resetting.`);
    needsReset = true;
  }
  
  if (needsReset) {
    console.warn('Resetting corrupted deletedDefaults');
    deletedDefaults = { spells: {}, adultSpells: {}, bardic: {}, mockery: {}, actions: {}, criticalHits: {}, criticalFailures: {} };
    saveDeletedDefaults(deletedDefaults);
  }
  
  // Expose reset function to console for manual fixes
  window.resetDeletedDefaults = function() {
    deletedDefaults = { spells: {}, adultSpells: {}, bardic: {}, mockery: {}, actions: {}, criticalHits: {}, criticalFailures: {} };
    saveDeletedDefaults(deletedDefaults);
    debugLog('Deleted defaults reset. Reloading page...');
    location.reload();
  };
  
      debugLog('To reset deleted defaults manually, run: resetDeletedDefaults()');

  migrateEnlargeReduceUserData();
  
  // Merge user items with default items, filtering out deleted defaults
  function getMergedData(section, category) {
    const defaults = section === 'spells' ? spells
      : section === 'songs' ? songCatalog()
      : section === 'bardic' ? bardic
      : section === 'classLines' ? classLinesCatalog()
      : section === 'actions' ? characterActions
      : section === 'criticalHits' ? criticalHits
      : section === 'criticalFailures' ? criticalFailures
      : section === 'skillChecks' ? skillChecks
      : mockery;
    
    const defaultList = (defaults[category] || []);
    const deletedIds = collectDeletedIds(section, category);
    
    // Debug logging
    if (defaultList.length > 0) {
      debugLog(`getMergedData: ${section}/${category} - Defaults: ${defaultList.length}, Deleted IDs: ${deletedIds.length}`);
      if (deletedIds.length > 0) {
        debugLog(`Deleted IDs for ${section}/${category}:`, deletedIds);
      }
    }
    
    // Safety check: if all items would be filtered out but we have defaults, something is wrong
    if (deletedIds.length > 0 && defaultList.length > 0) {
      const tempFiltered = defaultList.filter(item => {
        const itemId = getItemId(section, item);
        return !deletedIds.includes(itemId);
      });
      
      if (tempFiltered.length === 0) {
        console.warn(`Warning: All ${defaultList.length} items filtered out for ${section}/${category} with ${deletedIds.length} deleted IDs. Clearing deleted IDs for this category.`);
        // Clear the deleted IDs for this category to prevent data corruption
        if (deletedDefaults[section] && deletedDefaults[section][category]) {
          delete deletedDefaults[section][category];
          saveDeletedDefaults(deletedDefaults);
        }
        // Return full list after clearing deletions
        const userList = collectUserCategoryItems(section, category);
        debugLog(`Returning full list after clearing deletions: ${defaultList.length} defaults + ${userList.length} user items`);
        return [...defaultList, ...userList];
      }
    }
    
    // Use common merge logic (no edited defaults for regular sections)
    const getIdFn = (item, index) => getItemId(section, item);
    const merged = mergeItems(
      defaultList,
      collectUserCategoryItems(section, category),
      deletedIds,
      null, // Edited defaults not used for regular sections (only generators)
      getIdFn
    );
    
    debugLog(`getMergedData result: ${section}/${category} - Returning ${merged.length} items`);
    const stringCatalog = section === 'actions' || section === 'criticalHits'
      || section === 'criticalFailures' || section === 'skillChecks';
    if (stringCatalog && window.ActionWorkflow?.lineFitsSpeaker) {
      const kept = merged.filter((row) => typeof row !== 'string' || window.ActionWorkflow.lineFitsSpeaker(row));
      return kept.length ? kept : merged;
    }
    return merged;
  }
  
  // Get adult spells merged, filtering out deleted defaults
  function getMergedAdultSpells(category) {
    const deletedIds = collectDeletedIds('adultSpells', category);
    const getIdFn = (item, index) => getItemId('spells', item);
    return mergeItems(
      adultSpells[category] || [],
      collectUserCategoryItems('adultSpells', category),
      deletedIds,
      null, // Edited defaults not used for adult spells
      getIdFn
    );
  }
  
  // Check if item is user-added
  function isUserItem(section, category, item, index) {
    const defaults = section === 'spells' ? spells
      : section === 'songs' ? songCatalog()
      : section === 'bardic' ? bardic
      : section === 'classLines' ? classLinesCatalog()
      : section === 'actions' ? characterActions
      : mockery;
    
    const defaultList = defaults[category] || [];
    const defaultCount = defaultList.length;
    
    if (section === 'actions') {
      return typeof item === 'string' && index >= defaultCount;
    }
    
    return index >= defaultCount;
  }
  
  let currentEditingItem = null;
  let currentEditingIndex = null;
  let currentEditingSection = null;
  let currentEditingCategory = null;

  function songCatalog() {
    return (typeof window.BlingusData?.songsForActive === 'function')
      ? window.BlingusData.songsForActive()
      : (songs || {});
  }

  function classLinesCatalog() {
    const key = window.CharacterSheet?.classLinesKey?.() || '';
    return (window.BlingusData?.classLines || {})[key] || {};
  }

  function defaultsForSection(section) {
    if (section === 'spells') return spells;
    if (section === 'songs') return songCatalog();
    if (section === 'bardic') return bardic;
    if (section === 'classLines') return classLinesCatalog();
    return mockery;
  }

  function catalogChipLabel(section) {
    if (section === 'spells') return 'Spell';
    if (section === 'songs') return 'Song';
    if (section === 'bardic') return 'Bardic';
    if (section === 'classLines') return window.CharacterSheet?.classLinesLabel?.() || 'Class';
    return 'Mockery';
  }

  function allowedCatalogSection(section) {
    const sheet = window.CharacterSheet;
    if (!sheet) return section;
    if ((section === 'spells' || section === 'mockery') && sheet.hasKaraoke && !sheet.hasKaraoke()) {
      if (sheet.hasClassLines?.()) return 'classLines';
      if (sheet.hasSongbook?.()) return 'songs';
      return sheet.defaultSection?.() || 'outcomes';
    }
    if (section === 'bardic' && sheet.hasBardic && !sheet.hasBardic()) {
      if (sheet.hasClassLines?.()) return 'classLines';
      if (sheet.hasSongbook?.()) return 'songs';
      return sheet.defaultSection?.() || 'outcomes';
    }
    return section;
  }

  function buildCategories() {
    clearElement(categorySelect);
    const section = allowedCatalogSection(sectionSelect.value);
    if (section !== sectionSelect.value) sectionSelect.value = section;
    
    // Safety check - ensure section is valid
    if (!section) {
      console.warn('buildCategories: No section selected');
      return;
    }
    
    let cats = [];
    try {
      debugLog('buildCategories: section =', section);
      debugLog('buildCategories: spells defined?', typeof spells !== 'undefined');
      debugLog('buildCategories: bardic defined?', typeof bardic !== 'undefined');
      debugLog('buildCategories: mockery defined?', typeof mockery !== 'undefined');
      debugLog('buildCategories: characterActions defined?', typeof characterActions !== 'undefined');
      debugLog('buildCategories: criticalHits defined?', typeof criticalHits !== 'undefined');
      debugLog('buildCategories: criticalFailures defined?', typeof criticalFailures !== 'undefined');
      debugLog('buildCategories: skillChecks defined?', typeof skillChecks !== 'undefined');
      
      if (section === 'spells') {
        const tree = window.BlingusData?.getSpellTree?.();
        cats = tree && tree.length
          ? tree.flatMap((g) => g.ids || [])
          : (typeof spells !== 'undefined' && spells ? Object.keys(spells) : []);
        debugLog('buildCategories: spells keys =', cats);
      } else if (section === 'songs') {
        cats = Object.keys(songCatalog());
        debugLog('buildCategories: songs keys =', cats);
      } else if (section === 'bardic') {
        cats = typeof bardic !== 'undefined' && bardic ? Object.keys(bardic) : [];
        debugLog('buildCategories: bardic keys =', cats);
      } else if (section === 'classLines') {
        cats = Object.keys(classLinesCatalog());
        debugLog('buildCategories: classLines keys =', cats);
      } else if (section === 'actions') {
        cats = typeof characterActions !== 'undefined' && characterActions ? Object.keys(characterActions) : [];
        debugLog('buildCategories: characterActions keys =', cats);
      } else if (section === 'criticalHits') {
        cats = typeof criticalHits !== 'undefined' && criticalHits ? Object.keys(criticalHits) : [];
        debugLog('buildCategories: criticalHits keys =', cats);
      } else if (section === 'criticalFailures') {
        cats = typeof criticalFailures !== 'undefined' && criticalFailures ? Object.keys(criticalFailures) : [];
        debugLog('buildCategories: criticalFailures keys =', cats);
      } else if (section === 'skillChecks') {
        cats = typeof skillChecks !== 'undefined' && skillChecks ? Object.keys(skillChecks) : [];
        debugLog('buildCategories: skillChecks keys =', cats);
      } else {
        cats = typeof mockery !== 'undefined' && mockery ? Object.keys(mockery) : [];
        debugLog('buildCategories: mockery keys =', cats);
      }
    } catch (error) {
      console.error('Error building categories:', error);
      console.error('Error stack:', error.stack);
      cats = [];
    }
    
    for (const c of cats) {
      const opt = document.createElement('option');
      opt.value = c; opt.textContent = c; categorySelect.appendChild(opt);
    }
    
    // If no categories found, add a message
    if (cats.length === 0) {
      console.warn(`buildCategories: No categories found for section: ${section}`);
    }
  }

  function getActiveList() {
    const section = sectionSelect.value;
    const cat = categorySelect.value;
    
    debugLog(`getActiveList: section=${section}, category=${cat}`);
    
    if (!cat) {
      console.warn('getActiveList: No category selected!');
      return [];
    }
    
    if (section === 'spells') {
      const base = getMergedData('spells', cat);
      const add = getMergedAdultSpells(cat);
      const result = [...base, ...add];
      debugLog(`getActiveList spells: base=${base.length}, add=${add.length}, result=${result.length}`);
      return result;
    } else if (section === 'songs') {
      const result = getMergedData('songs', cat);
      debugLog(`getActiveList songs: result=${result.length}`);
      return result;
    } else if (section === 'bardic') {
      const result = getMergedData('bardic', cat);
      debugLog(`getActiveList bardic: result=${result.length}`);
      return result;
    } else if (section === 'classLines') {
      const result = getMergedData('classLines', cat);
      debugLog(`getActiveList classLines: result=${result.length}`);
      return result;
    } else if (section === 'actions') {
      const result = getMergedData('actions', cat);
      debugLog(`getActiveList actions: result=${result.length}`);
      return result;
    } else if (section === 'criticalHits') {
      const result = getMergedData('criticalHits', cat);
      debugLog(`getActiveList criticalHits: result=${result.length}`);
      return result;
    } else if (section === 'criticalFailures') {
      const result = getMergedData('criticalFailures', cat);
      debugLog(`getActiveList criticalFailures: result=${result.length}`);
      return result;
    } else if (section === 'skillChecks') {
      const result = getMergedData('skillChecks', cat);
      debugLog(`getActiveList skillChecks: result=${result.length}`);
      return result;
    } else {
      const result = getMergedData('mockery', cat);
      debugLog(`getActiveList mockery: result=${result.length}`);
      return result;
    }
  }

  // Global search across all sections and categories
  function renderGlobalSearch(q) {
    debugLog(`renderGlobalSearch: searching for "${q}"`);
    
    const allResults = [];
    
    // Search spells (all categories)
    const spellCategories = (window.CharacterSheet?.hasKaraoke?.() === false) ? [] : Object.keys(spells || {});
    for (const cat of spellCategories) {
      const spellList = getMergedData('spells', cat);
      const filtered = spellList.filter(item => {
        return item.t.toLowerCase().includes(q) || 
               (item.s && item.s.toLowerCase().includes(q)) || 
               (item.a && item.a.toLowerCase().includes(q));
      });
      for (const item of filtered) {
        allResults.push({ section: 'spells', category: cat, item, isAdult: false });
      }
    }

    const songCategories = Object.keys(songs || {});
    for (const cat of songCategories) {
      const songList = getMergedData('songs', cat);
      const filtered = songList.filter(item => {
        return (item.t && item.t.toLowerCase().includes(q)) ||
               (item.s && item.s.toLowerCase().includes(q)) ||
               (item.a && item.a.toLowerCase().includes(q));
      });
      for (const item of filtered) {
        allResults.push({ section: 'songs', category: cat, item, isAdult: false });
      }
    }
    
    // Search adult spells (always included)
    const adultCategories = Object.keys(adultSpells || {});
    for (const cat of adultCategories) {
      const adultList = getMergedAdultSpells(cat);
      const filtered = adultList.filter(item => {
        return item.t.toLowerCase().includes(q) || 
               (item.s && item.s.toLowerCase().includes(q)) || 
               (item.a && item.a.toLowerCase().includes(q));
      });
      for (const item of filtered) {
        allResults.push({ section: 'spells', category: cat, item, isAdult: true });
      }
    }
    
    const classLineCats = Object.keys(classLinesCatalog());
    for (const cat of classLineCats) {
      const lineList = getMergedData('classLines', cat);
      const filtered = lineList.filter(item => {
        return item.t.toLowerCase().includes(q) ||
               (item.s && item.s.toLowerCase().includes(q)) ||
               (item.a && item.a.toLowerCase().includes(q));
      });
      for (const item of filtered) {
        allResults.push({ section: 'classLines', category: cat, item, isAdult: false });
      }
    }

    // Search bardic (all categories)
    const bardicCategories = (window.CharacterSheet?.hasBardic?.() === false) ? [] : Object.keys(bardic || {});
    for (const cat of bardicCategories) {
      const bardicList = getMergedData('bardic', cat);
      const filtered = bardicList.filter(item => {
        return item.t.toLowerCase().includes(q) || 
               (item.s && item.s.toLowerCase().includes(q)) || 
               (item.a && item.a.toLowerCase().includes(q));
      });
      for (const item of filtered) {
        allResults.push({ section: 'bardic', category: cat, item, isAdult: false });
      }
    }
    
    // Search mockery (all categories)
    const mockeryCategories = Object.keys(mockery || {});
    for (const cat of mockeryCategories) {
      const mockeryList = getMergedData('mockery', cat);
      const filtered = mockeryList.filter(item => {
        return item.t.toLowerCase().includes(q) || 
               (item.s && item.s.toLowerCase().includes(q)) || 
               (item.a && item.a.toLowerCase().includes(q));
      });
      for (const item of filtered) {
        allResults.push({ section: 'mockery', category: cat, item, isAdult: false });
      }
    }
    
    // Search actions (all categories)
    const actionCategories = Object.keys(characterActions || {});
    for (const cat of actionCategories) {
      const actionList = getMergedData('actions', cat);
      const filtered = actionList.filter(item => {
        const actionText = typeof item === 'string' ? item : item;
        return actionText.toLowerCase().includes(q);
      });
      for (const item of filtered) {
        allResults.push({ section: 'actions', category: cat, item, isAdult: false });
      }
    }
    
    // Search critical hits (all categories)
    const criticalHitCategories = Object.keys(criticalHits || {});
    for (const cat of criticalHitCategories) {
      const criticalHitList = getMergedData('criticalHits', cat);
      const filtered = criticalHitList.filter(item => {
        const hitText = typeof item === 'string' ? item : item;
        return hitText.toLowerCase().includes(q);
      });
      for (const item of filtered) {
        allResults.push({ section: 'criticalHits', category: cat, item, isAdult: false });
      }
    }
    
    // Search critical failures (all categories)
    const criticalFailureCategories = Object.keys(criticalFailures || {});
    for (const cat of criticalFailureCategories) {
      const criticalFailureList = getMergedData('criticalFailures', cat);
      const filtered = criticalFailureList.filter(item => {
        const failureText = typeof item === 'string' ? item : item;
        return failureText.toLowerCase().includes(q);
      });
      for (const item of filtered) {
        allResults.push({ section: 'criticalFailures', category: cat, item, isAdult: false });
      }
    }
    
    // Search skill checks (all categories)
    const skillCheckCategories = Object.keys(skillChecks || {});
    for (const cat of skillCheckCategories) {
      const skillCheckList = getMergedData('skillChecks', cat);
      const filtered = skillCheckList.filter(item => {
        const skillText = typeof item === 'string' ? item : item;
        return skillText.toLowerCase().includes(q);
      });
      for (const item of filtered) {
        allResults.push({ section: 'skillChecks', category: cat, item, isAdult: false });
      }
    }
    
    let filteredResults = allResults;
    
    debugLog(`renderGlobalSearch: found ${filteredResults.length} results across all sections`);
    
    // Clear content
    clearElement(content);
    
    // Group results by section/category for better organization
    const grouped = {};
    for (const result of filteredResults) {
      const key = `${result.section}/${result.category}`;
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(result);
    }
    
    // Render grouped results
    const sectionOrder = ['spells', 'songs', 'bardic', 'classLines', 'mockery', 'actions', 'criticalHits', 'criticalFailures', 'skillChecks'];
    const sectionLabels = {
      spells: '🎤 Karaoke',
      songs: '🎤 Karaoke',
      bardic: '✨ Bardic Inspiration',
      classLines: '✨ ' + (window.CharacterSheet?.classLinesLabel?.() || 'Class'),
      mockery: '🗡️ Vicious Mockery',
      actions: '🎭 Character Actions',
      criticalHits: '⚔️ Critical Hit Descriptions',
      criticalFailures: '💥 Critical Failure Descriptions',
      skillChecks: '🎯 Skill Check Results'
    };
    
    for (const section of sectionOrder) {
      if (section === 'spells' && window.CharacterSheet && !window.CharacterSheet.hasKaraoke()) continue;
      if (section === 'songs' && window.CharacterSheet && !window.CharacterSheet.hasSongbook()) continue;
      if (section === 'bardic' && window.CharacterSheet && !window.CharacterSheet.hasBardic()) continue;
      if (section === 'classLines' && window.CharacterSheet && !window.CharacterSheet.hasClassLines()) continue;
      const sectionKeys = Object.keys(grouped).filter(k => k.startsWith(section + '/'));
      if (sectionKeys.length === 0) continue;
      
      // Section header
      const sectionHeader = document.createElement('div');
      sectionHeader.style.gridColumn = '1 / -1';
      sectionHeader.style.fontSize = '20px';
      sectionHeader.style.fontWeight = 'bold';
      sectionHeader.style.marginTop = '16px';
      sectionHeader.style.marginBottom = '8px';
      sectionHeader.style.color = 'var(--accent)';
      sectionHeader.textContent = sectionLabels[section];
      content.appendChild(sectionHeader);
      
      // Render results for each category in this section
      for (const key of sectionKeys.sort()) {
        const [sec, cat] = key.split('/');
        const categoryResults = grouped[key];
        
        // Category header
        const categoryHeader = document.createElement('div');
        categoryHeader.style.gridColumn = '1 / -1';
        categoryHeader.style.fontSize = '16px';
        categoryHeader.style.fontWeight = '600';
        categoryHeader.style.marginTop = '12px';
        categoryHeader.style.marginBottom = '4px';
        categoryHeader.style.color = 'var(--burnt)';
        categoryHeader.textContent = `→ ${cat}`;
        content.appendChild(categoryHeader);
        
        // Render cards for this category
        for (const result of categoryResults) {
          if (result.section === 'actions') {
            renderActionCard(result.item, result.category);
          } else if (result.section === 'criticalHits') {
            renderActionCard(result.item, result.category);
          } else if (result.section === 'criticalFailures') {
            renderActionCard(result.item, result.category);
          } else if (result.section === 'skillChecks') {
            renderActionCard(result.item, result.category);
          } else {
            renderSpellCard(result.item, result.section, result.category, result.isAdult);
          }
        }
      }
    }
    
    // Show empty message if no results
    if (filteredResults.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.style.gridColumn = '1 / -1';
      empty.textContent = `No results found for "${q}". Try a different search term.`;
      content.appendChild(empty);
    }
  }
  
  // Helper function to render a spell/bardic/mockery card in global search
  function renderSpellCard(item, section, category, isAdult) {
    const card = document.createElement('article');
    card.className = 'card';
    card.tabIndex = 0;
    
    
    const chip = document.createElement('span');
    chip.className = 'card__chip';
    chip.textContent = catalogChipLabel(section);
    
    const copyBtn = document.createElement('button');
    copyBtn.className = 'card__copy';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', (e) => { e.stopPropagation(); copyLine(item); });
    
    // Determine if item is user-added or default
    const defaults = defaultsForSection(section);
    const defaultList = defaults[category] || [];
    const itemId = getItemId(section, item);
    const isDefaultItem = defaultList.some(x => {
      return x.t === item.t && x.s === item.s && x.a === item.a;
    });
    
    // Check if it's user-added
    const fullList = getMergedData(section, category);
    const fullIndex = fullList.findIndex(x => {
      return x.t === item.t && x.s === item.s && x.a === item.a && (x.adult === item.adult || (!x.adult && !item.adult));
    });
    const defaultCount = defaultList.filter(item => {
      const itemId = getItemId(section, item);
      return !(deletedDefaults[section]?.[category] || []).includes(itemId);
    }).length;
    const isUserAdded = fullIndex >= defaultCount;
    let userIndex = isUserAdded ? fullIndex - defaultCount : null;
    
    // Edit button
    const editBtn = document.createElement('button');
    editBtn.className = 'card__edit';
    editBtn.textContent = '✎';
    editBtn.title = 'Edit or delete this item';
    
    const isDark = document.body.classList.contains('dark-mode');
    if (isUserAdded) {
      card.style.borderLeft = '4px solid #2b6f3a';
      card.style.background = isDark ? '#2d3d2d' : '#f0f8f0';
    } else if (isDefaultItem) {
      card.style.borderLeft = '4px solid #4a90e2';
      card.style.background = isDark ? '#2d3d4d' : '#f0f4f8';
    }
    
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const itemWithMeta = { ...item, _isDefaultItem: isDefaultItem, _isUserAdded: isUserAdded };
      if (isAdult) itemWithMeta.adult = true;
      const editIndex = isUserAdded ? userIndex : (isDefaultItem ? -1 : null);
      openEditModal(section, category, itemWithMeta, editIndex);
    });
    
    card.appendChild(editBtn);
    card.addEventListener('click', () => copyLine(item));
    
    const p = document.createElement('div');
    p.textContent = item.t;
    const meta = document.createElement('div');
    meta.className = 'card__meta';
    if (section === 'mockery') {
      meta.textContent = `Mockery — ${category}`;
    } else {
      meta.textContent = `Song: ${item.s} — ${item.a}${item.adult || isAdult ? '  •  Adult' : ''}`;
    }
    
    card.appendChild(copyBtn);
    card.appendChild(chip);
    card.appendChild(p);
    card.appendChild(meta);
    content.appendChild(card);
  }
  
  // Helper function to render an action card in global search
  function renderActionCard(action, category) {
    const card = document.createElement('article');
    card.className = 'card action-card';
    card.style.cursor = 'pointer';
    card.tabIndex = 0;
    
    const copyBtn = document.createElement('button');
    copyBtn.className = 'card__copy';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', (e) => { 
      e.stopPropagation(); 
      copyToClipboard(action, 'actions', category);
    });
    
    // Determine if action is user-added or default
    const defaults = characterActions[category] || [];
    const itemId = getItemId('actions', action);
    const deletedIds = deletedDefaults.actions?.[category] || [];
    const isDeletedDefault = deletedIds.includes(itemId);
    const isDefaultItem = defaults.includes(action);
    
    const fullActions = getMergedData('actions', category);
    const fullIndex = fullActions.indexOf(action);
    const filteredDefaultCount = fullActions.length - ((userItems.actions && userItems.actions[category]) ? userItems.actions[category].length : 0);
    const isUserAdded = fullIndex >= filteredDefaultCount;
    const userIndex = isUserAdded ? fullIndex - filteredDefaultCount : null;
    
    // Edit button
    const editBtn = document.createElement('button');
    editBtn.className = 'card__edit';
    editBtn.textContent = '✎';
    editBtn.title = 'Edit or delete this item';
    
    const isDark = document.body.classList.contains('dark-mode');
    if (isUserAdded) {
      card.style.borderLeft = '4px solid #2b6f3a';
      card.style.background = isDark ? '#2d3d2d' : '#f0f8f0';
    } else if (isDefaultItem && !isDeletedDefault) {
      card.style.borderLeft = '4px solid #4a90e2';
      card.style.background = isDark ? '#2d3d4d' : '#f0f4f8';
    }
    
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const itemWithMeta = { ...action, _isDefaultItem: isDefaultItem, _isUserAdded: isUserAdded };
      const editIndex = isUserAdded ? userIndex : (isDefaultItem ? -1 : null);
      openEditModal('actions', category, itemWithMeta, editIndex);
    });
    
    card.appendChild(editBtn);
    card.addEventListener('click', () => copyToClipboard(action, 'actions', category));
    
    const p = document.createElement('div');
    p.textContent = action;
    const meta = document.createElement('div');
    meta.className = 'card__meta';
    meta.textContent = `Action — ${category}`;
    
    card.appendChild(copyBtn);
    card.appendChild(p);
    card.appendChild(meta);
    content.appendChild(card);
  }

  function render() {
    const clamped = allowedCatalogSection(sectionSelect.value);
    if (clamped !== sectionSelect.value) {
      sectionSelect.value = clamped;
      buildCategories();
    }
    const section = sectionSelect.value;
    const q = (searchInput && searchInput.value || '').trim().toLowerCase();
    
    debugLog(`render() called for section: ${section}, search query: "${q}"`);

    if (section === 'character') {
      content.classList.add('content--character');
      content.classList.remove('content--soundboard');
      if (window.CharacterSheet?.render) {
        window.CharacterSheet.render(content);
      } else {
        clearElement(content);
        const emptyCard = document.createElement('div');
        emptyCard.className = 'card';
        emptyCard.textContent = 'Character sheet failed to load.';
        content.appendChild(emptyCard);
      }
      return;
    }
    if (section === 'soundboard') {
      content.classList.remove('content--character');
      content.classList.add('content--soundboard');
      if (window.Soundboard?.render) {
        window.Soundboard.render(content);
      } else {
        clearElement(content);
        const emptyCard = document.createElement('div');
        emptyCard.className = 'card';
        emptyCard.textContent = 'Soundboard failed to load.';
        content.appendChild(emptyCard);
      }
      return;
    }
    content.classList.remove('content--character');
    content.classList.remove('content--soundboard');
    
    // Note: Blingus FM catalog visibility is now handled by tab-navigation.js switchToSection()
    
    // If there's a search query, use global search across all sections
    if (q) {
      renderGlobalSearch(q);
      return;
    }
    
    // Special rendering for workflow sections (actions, crits, skills)
    if (window.ActionWorkflow?.isWorkflowSection(section)) {
      renderWorkflowOutcomes();
      return;
    }
    
    const cat = categorySelect.value;
    
    if (!cat) {
      console.warn('No category selected');
      clearElement(content);
      const emptyCard = document.createElement('div');
      emptyCard.className = 'card';
      emptyCard.textContent = 'Please select a category';
      content.appendChild(emptyCard);
      // Try to build categories if they're missing
      if (categorySelect.options.length === 0) {
        buildCategories();
        if (categorySelect.options.length > 0) {
          categorySelect.selectedIndex = 0;
          // Re-render with the first category
          setTimeout(() => render(), RENDER_DELAY_MS);
        }
      }
      return;
    }
    
    // Get base data directly (like renderActions does)
    let baseList;
    if (section === 'spells') {
      const spellList = (spells[cat] || []).filter(item => {
        const itemId = getItemId('spells', item);
        const deletedIds = collectDeletedIds('spells', cat);
        return !deletedIds.includes(itemId);
      });
      const adultList = (adultSpells[cat] || []).filter(item => {
        const itemId = getItemId('spells', item);
        // adultSpells is the correct bucket; also honor legacy deletes wrongly stored under spells
        const deletedIds = collectDeletedIds('adultSpells', cat);
        const legacyDeleted = collectDeletedIds('spells', cat);
        return !deletedIds.includes(itemId) && !legacyDeleted.includes(itemId);
      });
      baseList = [...spellList, ...adultList];
    } else if (section === 'songs') {
      const songList = (songCatalog()[cat] || []).filter(item => {
        const itemId = getItemId('songs', item);
        const deletedIds = deletedDefaults.songs?.[cat] || [];
        return !deletedIds.includes(itemId);
      });
      baseList = songList;
    } else if (section === 'bardic') {
      const bardicList = (bardic[cat] || []).filter(item => {
        const itemId = getItemId('bardic', item);
        const deletedIds = deletedDefaults.bardic?.[cat] || [];
        return !deletedIds.includes(itemId);
      });
      baseList = bardicList;
    } else if (section === 'classLines') {
      const lines = (classLinesCatalog()[cat] || []).filter(item => {
        const itemId = getItemId('classLines', item);
        const deletedIds = deletedDefaults.classLines?.[cat] || [];
        return !deletedIds.includes(itemId);
      });
      baseList = lines;
    } else {
      const mockeryList = (mockery[cat] || []).filter(item => {
        const itemId = getItemId('mockery', item);
        const deletedIds = deletedDefaults.mockery?.[cat] || [];
        return !deletedIds.includes(itemId);
      });
      baseList = mockeryList;
    }
    
    // Ensure baseList is always an array
    if (!Array.isArray(baseList)) {
      baseList = [];
    }
    
    // Add user items
    const userList = collectUserCategoryItems(section, cat);
    if (section === 'spells') {
      const userAdultList = collectUserCategoryItems('adultSpells', cat);
      baseList = [...baseList, ...userList, ...userAdultList];
    } else {
      baseList = [...baseList, ...userList];
    }
    
    debugLog(`render: baseList length=${baseList.length} for ${section}/${cat}`);
    
    // Apply filters
    let list = baseList;
    
    if (q) {
      list = list.filter(x => {
        if (typeof x === 'string') {
          return x.toLowerCase().includes(q);
        }
      return x.t.toLowerCase().includes(q) || (x.s && x.s.toLowerCase().includes(q)) || (x.a && x.a.toLowerCase().includes(q));
    });
    }
    
    debugLog(`render: after search filter, list length=${list.length}`);
    
    
    debugLog(`render: final list length=${list.length} for ${section}`);
    
    clearElement(content);

    if (isSongSection(section) && cat) {
      const addSongCard = document.createElement('article');
      addSongCard.className = 'card';
      const addSongBtn = document.createElement('button');
      addSongBtn.className = 'btn';
      addSongBtn.type = 'button';
      addSongBtn.style.width = '100%';
      addSongBtn.style.padding = '14px';
      addSongBtn.style.fontSize = '16px';
      addSongBtn.style.fontWeight = 'bold';
      addSongBtn.textContent = '➕ Add a song';
      addSongBtn.addEventListener('click', () => {
        openEditModal(section, cat, { t: '', s: '', a: '' }, null);
      });
      addSongCard.appendChild(addSongBtn);
      content.appendChild(addSongCard);
    }
    
    // Add random button at the top (uses full baseList, not filtered)
    if (baseList.length > 0) {
      const randomCard = document.createElement('article');
      randomCard.className = 'card';
      const isDark = document.body.classList.contains('dark-mode');
      randomCard.style.background = isDark ? 'linear-gradient(135deg, #3d3d5e 0%, #2d2d44 100%)' : 'linear-gradient(135deg, #f7e7c4 0%, #fff9eb 100%)';
      randomCard.style.border = '2px solid var(--accent)';
      
      const randomBtn = document.createElement('button');
      randomBtn.className = 'btn';
      randomBtn.style.width = '100%';
      randomBtn.style.padding = '16px';
      randomBtn.style.fontSize = '18px';
      randomBtn.style.fontWeight = 'bold';
      randomBtn.textContent = '🎲 Feeling Chaotic? 🎲';
      randomBtn.addEventListener('click', () => {
        const randomItem = pickFromPool(baseList, `${section}|${cat}`, (item) =>
          typeof item === 'string' ? item : `${item.t}|${item.s}|${item.a}`);
        
        // Check if the selected item is in the filtered results
        const isInFiltered = list.some(x => {
          if (typeof x === 'string') return x === randomItem;
          if (typeof randomItem === 'string') return false;
          return x.t === randomItem.t && x.s === randomItem.s && x.a === randomItem.a;
        });
        
        // Find and highlight the selected item card if it's visible
        const allCards = content.querySelectorAll('.card:not(.random-card)');
        let selectedCard = null;
        for (const card of allCards) {
          const textDiv = card.querySelector('div:not(.card__meta)');
          if (textDiv) {
            const cardText = typeof randomItem === 'string' ? randomItem : randomItem.t;
            if (textDiv.textContent.includes(cardText)) {
              selectedCard = card;
              break;
            }
          }
        }
        
        if (selectedCard) {
          // Remove previous highlights
          allCards.forEach(c => c.classList.remove('highlighted'));
          
          // Highlight the selected card
          selectedCard.classList.add('highlighted');
          
          // Scroll to the card
          selectedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          
          // Remove highlight after 5 seconds
          setTimeout(() => {
            selectedCard.classList.remove('highlighted');
          }, TOAST_DURATION_MS);
          
          const displayText = typeof randomItem === 'string' ? randomItem : randomItem.t;
          showToast(`Random: ${displayText.substring(0, 50)}...`);
        } else if (!isInFiltered) {
          // Selected item is filtered out - show a longer toast message
          const displayText = typeof randomItem === 'string' ? randomItem : randomItem.t;
          showToast(`Random: ${displayText.substring(0, 50)}... (not in current filter)`);
        } else {
          const displayText = typeof randomItem === 'string' ? randomItem : randomItem.t;
          showToast(`Random: ${displayText.substring(0, 50)}...`);
        }
        
        // Copy to clipboard
        if (typeof randomItem === 'string') {
          copyToClipboard(randomItem, section, cat);
        } else {
          copyLine(randomItem);
        }
      });
      
      const randomHint = document.createElement('div');
      randomHint.style.marginTop = '8px';
      randomHint.style.fontSize = '14px';
      randomHint.style.opacity = '0.7';
      randomHint.style.textAlign = 'center';
      randomHint.textContent = 'Click to get a random line and copy it!';
      
      randomCard.classList.add('random-card');
      randomCard.appendChild(randomBtn);
      randomCard.appendChild(randomHint);
      content.appendChild(randomCard);
    }
    
    
    for (const item of list) {
      const card = document.createElement('article');
      card.className = 'card';
      card.tabIndex = 0; // Make focusable for keyboard navigation
      const chip = document.createElement('span');
      chip.className = 'card__chip';
      chip.textContent = catalogChipLabel(section);
      const copyBtn = document.createElement('button');
      copyBtn.className = 'card__copy';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', (e) => { e.stopPropagation(); copyLine(item); });
      
      // Add karaoke play / find button
      let youtubeBtn = null;
      if (item.youtube || item.localKaraoke || section === 'songs') {
        const startTime = item.startTime || 0;
        const videoId = item.localKaraoke || item.youtube;
        const hasLocal = !!item.localKaraoke;
        const hasTrack = !!(item.youtube || item.localKaraoke);
        
        youtubeBtn = document.createElement('button');
        youtubeBtn.type = 'button';
        youtubeBtn.className = 'card__youtube';
        youtubeBtn.textContent = hasLocal ? '🎤' : (hasTrack ? '▶️' : '🔍');
        youtubeBtn.title = hasLocal ? 'Play local karaoke' : (hasTrack ? 'Play karaoke track' : 'Find karaoke for this song');
        youtubeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (window.BlingusKaraoke) {
            if (hasTrack) {
              window.BlingusKaraoke.playItem(item, item.s || 'Karaoke Track');
            } else {
              window.BlingusKaraoke.openSearch(item.s || item.t, item.a || '', (pending) => {
                window.BlingusKaraoke.playItem(Object.assign({}, item, pending), item.s || item.t || 'Karaoke Track');
              });
            }
          } else if (hasTrack) {
            const startSeconds = Math.floor(startTime || 0);
            const watchParams = new URLSearchParams();
            watchParams.set('v', videoId);
            if (startSeconds > 0) watchParams.set('t', startSeconds.toString());
            watchParams.set('autoplay', '1');
            window.open(`https://www.youtube.com/watch?${watchParams.toString()}`, '_blank');
          }
        });
      }
      
      // Add start time badge if startTime exists
      let startTimeBadge = null;
      let startTimeInput = null;
      let isEditingStartTime = false;
      if (item.startTime !== undefined && item.startTime !== null) {
        startTimeBadge = document.createElement('span');
        startTimeBadge.className = 'card__start-time';
        startTimeBadge.textContent = `Start: ${formatTime(item.startTime)}`;
        startTimeBadge.title = 'Click to edit start time';
        startTimeBadge.style.cursor = 'pointer';
        startTimeBadge.style.marginLeft = '8px';
        startTimeBadge.style.padding = '2px 6px';
        startTimeBadge.style.borderRadius = '4px';
        startTimeBadge.style.background = 'var(--accent)';
        startTimeBadge.style.color = 'white';
        startTimeBadge.style.fontSize = '12px';
        
        startTimeBadge.addEventListener('click', (e) => {
          e.stopPropagation();
          if (isEditingStartTime) return;
          
          isEditingStartTime = true;
          const input = document.createElement('input');
          input.type = 'text';
          input.value = formatTime(item.startTime);
          input.style.width = '60px';
          input.style.padding = '2px 4px';
          input.style.border = '1px solid var(--burnt)';
          input.style.borderRadius = '4px';
          input.style.fontSize = '12px';
          
          const saveTime = () => {
            const newTime = parseTime(input.value);
            if (newTime !== null && newTime >= 0) {
              // Update the item
              if (isUserAdded) {
                if (section === 'spells' && isAdultSpell) {
                  if (userItems.adultSpells[cat]) {
                    userItems.adultSpells[cat][userIndex].startTime = newTime;
                  }
                } else {
                  if (userItems[section] && userItems[section][cat]) {
                    userItems[section][cat][userIndex].startTime = newTime;
                  }
                }
                saveUserItems(userItems);
                scheduleFileSave();
                render(); // Re-render to show updated time
              } else {
                // For default items, we need to edit them (which creates a user copy)
                openEditModal(section, cat, item, -1);
                setTimeout(() => {
                  editStartTime.value = formatTime(newTime);
                }, 100);
              }
            } else {
              showToast('Invalid time format');
            }
            isEditingStartTime = false;
          };
          
          input.addEventListener('blur', saveTime);
          input.addEventListener('keydown', (evt) => {
            if (evt.key === 'Enter') {
              evt.preventDefault();
              saveTime();
            } else if (evt.key === 'Escape') {
              isEditingStartTime = false;
              startTimeBadge.style.display = '';
              input.remove();
            }
          });
          
          startTimeBadge.style.display = 'none';
          startTimeBadge.parentNode.insertBefore(input, startTimeBadge);
          input.focus();
          input.select();
        });
      }
      
      // Add edit button for ALL items (both default and user-added)
      // Prefer object identity so duplicate song titles map to the correct card
      let fullIndex = baseList.indexOf(item);
      if (fullIndex < 0) {
        fullIndex = baseList.findIndex(x => {
          return x.t === item.t && x.s === item.s && x.a === item.a && (x.adult === item.adult || (!x.adult && !item.adult))
            && (x.youtube || '') === (item.youtube || '')
            && (x.localKaraoke || '') === (item.localKaraoke || '');
        });
      }
      
      // Determine default count (after filtering deleted)
      let defaultCount;
      if (section === 'spells') {
        const spellCount = (spells[cat] || []).filter(item => {
          const itemId = getItemId('spells', item);
          return !collectDeletedIds('spells', cat).includes(itemId);
        }).length;
        const adultCount = (adultSpells[cat] || []).filter(item => {
          const itemId = getItemId('spells', item);
          const deletedAdult = collectDeletedIds('adultSpells', cat);
          const legacyDeleted = collectDeletedIds('spells', cat);
          return !deletedAdult.includes(itemId) && !legacyDeleted.includes(itemId);
        }).length;
        defaultCount = spellCount + adultCount;
      } else {
        const defaults = defaultsForSection(section);
        defaultCount = (defaults[cat] || []).filter(item => {
          const itemId = getItemId(section, item);
          return !(deletedDefaults[section]?.[cat] || []).includes(itemId);
        }).length;
      }
      
      // Check if this is a default item (before filtering deleted ones)
      const defaults = defaultsForSection(section);
      const defaultList = defaults[cat] || [];
      const itemId = getItemId(section, item);
      let isDefaultItem = defaultList.some(x => {
        return x.t === item.t && x.s === item.s && x.a === item.a;
      });
      // Also check adult spells for spells section
      if (section === 'spells' && !isDefaultItem) {
        isDefaultItem = (adultSpells[cat] || []).some(x => {
          return x.t === item.t && x.s === item.s && x.a === item.a;
        });
      }
      
      // Check if it's user-added
      const isUserAdded = fullIndex >= defaultCount;
      let userIndex = null;
      let isAdultSpell = false;
      
      if (isUserAdded) {
        if (section === 'spells' && item.adult) {
          const userSpells = userItems.spells[cat] || [];
          const spellDefaultCount = (spells[cat] || []).filter(item => {
            const itemId = getItemId('spells', item);
            return !(deletedDefaults.spells?.[cat] || []).includes(itemId);
          }).length;
          const adultDefaultCount = (adultSpells[cat] || []).filter(item => {
            const itemId = getItemId('spells', item);
            const deletedAdult = deletedDefaults.adultSpells?.[cat] || [];
            const legacyDeleted = deletedDefaults.spells?.[cat] || [];
            return !deletedAdult.includes(itemId) && !legacyDeleted.includes(itemId);
          }).length;
          const userAdultStartIndex = spellDefaultCount + adultDefaultCount + userSpells.length;
          if (fullIndex >= userAdultStartIndex) {
            userIndex = fullIndex - userAdultStartIndex;
            isAdultSpell = true;
          } else {
            userIndex = fullIndex - spellDefaultCount;
          }
        } else {
          userIndex = fullIndex - defaultCount;
        }
      }
      
      const isDeletedDefault = (deletedDefaults[section]?.[cat] || []).includes(itemId) || 
                                (section === 'spells' && item.adult && (deletedDefaults.adultSpells?.[cat] || []).includes(itemId));
      
      // Show edit button on ALL items
      const editBtn = document.createElement('button');
      editBtn.className = 'card__edit';
      editBtn.textContent = '✎';
      editBtn.title = 'Edit or delete this item';
      editBtn.style.cssText = '';
      
      // Visual indicator for user-added items
      const isDark = document.body.classList.contains('dark-mode');
      if (isUserAdded) {
        card.style.borderLeft = '4px solid #2b6f3a';
        card.style.background = isDark ? '#2d3d2d' : '#f0f8f0';
      } else if (isDefaultItem && !isDeletedDefault) {
        // Default items get a blue border
        card.style.borderLeft = '4px solid #4a90e2';
        card.style.background = isDark ? '#2d3d4d' : '#f0f4f8';
      }
      
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Store metadata about whether this is a default item
        const itemWithMeta = { ...item, _isDefaultItem: isDefaultItem, _isUserAdded: isUserAdded };
        if (section === 'spells' && isAdultSpell) {
          itemWithMeta.adult = true;
        }
        // Pass -1 for default items to indicate they need special handling
        const editIndex = isUserAdded ? userIndex : (isDefaultItem ? -1 : null);
        openEditModal(section, cat, itemWithMeta, editIndex);
      });
      card.appendChild(editBtn);
      
      card.addEventListener('click', () => copyLine(item));

      const p = document.createElement('div');
      p.textContent = item.t;
      const meta = document.createElement('div');
      meta.className = 'card__meta';
      if (section === 'mockery') {
        meta.textContent = `Mockery — ${categorySelect.value}`;
      } else {
        meta.textContent = `Song: ${item.s} — ${item.a}${item.adult ? '  •  Adult' : ''}`;
      }

      card.appendChild(copyBtn);
      if (youtubeBtn) {
        card.appendChild(youtubeBtn);
      }
      if (startTimeBadge) {
        card.appendChild(startTimeBadge);
      }
      card.appendChild(chip);
      card.appendChild(p);
      card.appendChild(meta);
      content.appendChild(card);
    }

    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.textContent = 'No results. Try another category or search term.';
      content.appendChild(empty);
    }
    
    // Restore collapsible section states after render
    if (window.CollapsibleSections) {
      window.CollapsibleSections.restoreStates();
    }
  }

  function mountOutcomesRoller(parent) {
    const wf = window.ActionWorkflow?.getState?.() || {};
    const outcome = wf.outcomeMod;
    const subtype = wf.subtype || '';
    const isWeapon = (outcome === 'hit' || outcome === 'fail') && subtype;
    const isSkill = (outcome === 'success' || outcome === 'failure') && subtype;
    if (!wf.rollBanner && !isWeapon && !isSkill) return false;
    if (wf.rollBanner) {
      const banner = document.createElement('div');
      banner.className = 'd20-banner' + (wf.rollVerdict ? ' d20-banner--' + wf.rollVerdict : '');
      banner.textContent = wf.rollBanner;
      parent.appendChild(banner);
    }
    if ((isWeapon || isSkill) && window.D20Roll) {
      const host = document.createElement('div');
      host.className = 'd20-pad-host';
      parent.appendChild(host);
      window.D20Roll.renderPad(host, {
        kind: isWeapon ? 'weapon' : 'skill',
        label: subtype,
        attackType: wf.attackType || '',
        bonus: window.CharacterSheet?.getRollBonus?.(isWeapon ? 'weapon' : 'skill', subtype) || 0,
        onResolved: (payload) => window.ActionWorkflow?.beginFromRoll?.(payload),
      });
    }
    return true;
  }

  function renderWorkflowOutcomes() {
    const selection = window.ActionWorkflow?.getGenerateSelection?.()
      || { ready: false, reason: 'Use the steps above to choose a scene and outcome.' };

    clearElement(content);

    if (!selection.ready) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'card';
      emptyCard.textContent = selection.reason;
      content.appendChild(emptyCard);
      const rollCard = document.createElement('article');
      rollCard.className = 'card random-card';
      if (mountOutcomesRoller(rollCard)) content.appendChild(rollCard);
      return;
    }

    const isDark = document.body.classList.contains('dark-mode');
    const { section, category, metaLabel, modalPrefix } = selection;
    const cardClass = section === 'actions' ? 'action-card'
      : section === 'criticalHits' ? 'critical-hit-card'
      : section === 'criticalFailures' ? 'critical-failure-card'
      : 'skill-check-card';

    const combatRoundOn = Boolean(selection.combatRound);
    const lineCount = Number(selection.count) > 0
      ? Number(selection.count)
      : (combatRoundOn ? 2 : 5);

    const randomCard = document.createElement('article');
    randomCard.className = 'card random-card';
    randomCard.style.background = isDark
      ? 'linear-gradient(135deg, #3d3d5e 0%, #2d2d44 100%)'
      : 'linear-gradient(135deg, #f7e7c4 0%, #fff9eb 100%)';
    randomCard.style.border = '2px solid var(--accent)';

    const generateButtons = [];
    mountOutcomesRoller(randomCard);

    async function runGenerate(forceParody, btn, idleLabel) {
      if (!window.OutcomeGenerate) {
        showToast('Outcome generator failed to load');
        return;
      }
      generateButtons.forEach((b) => { b.disabled = true; });
      btn.textContent = forceParody ? '⏳ Cueing the parody…' : '⏳ Asking Claude…';
      window.ActionWorkflow?.collapseAllSteps?.();
      try {
        const lines = await window.OutcomeGenerate.generate({
          ...selection,
          forceParody: Boolean(forceParody),
          combatRound: Boolean(selection.combatRound),
        });
        lines.forEach((line) => {
          try {
            addToHistory(
              line,
              section || 'outcomes',
              category || selection.detail || selection.outcome
            );
          } catch (e) {
            /* history optional */
          }
        });
        renderWorkflowOutcomes();
        if (window.ActionWorkflow?.scrollContentIntoView) {
          requestAnimationFrame(() => window.ActionWorkflow.scrollContentIntoView());
        }
      } catch (err) {
        showToast(err?.message || 'Generate failed');
        generateButtons.forEach((b) => { b.disabled = false; });
        btn.textContent = idleLabel;
      }
    }

    const randomBtn = document.createElement('button');
    randomBtn.className = 'btn btn-random btn-generate';
    const generateIdle = selection.outcome === 'mockery'
      ? `✨ Generate ${lineCount} mockeries`
      : `✨ Generate ${lineCount} lines`;
    randomBtn.textContent = generateIdle;
    randomBtn.addEventListener('click', () => runGenerate(false, randomBtn, generateIdle));
    generateButtons.push(randomBtn);
    randomCard.appendChild(randomBtn);

    const canKaraoke = Boolean(window.CharacterSheet?.hasKaraoke?.());
    if (canKaraoke) {
      const parodyBtn = document.createElement('button');
      parodyBtn.className = 'btn btn--secondary';
      parodyBtn.style.width = '100%';
      parodyBtn.style.padding = '14px';
      parodyBtn.style.fontSize = '16px';
      parodyBtn.style.fontWeight = 'bold';
      parodyBtn.style.marginTop = '10px';
      parodyBtn.textContent = '🎤 Force Song Parody';
      parodyBtn.title = 'Every line weaves a recognizable song parody into the beat';
      parodyBtn.addEventListener('click', () => runGenerate(true, parodyBtn, '🎤 Force Song Parody'));
      generateButtons.push(parodyBtn);
      randomCard.appendChild(parodyBtn);
    }

    const randomHint = document.createElement('div');
    randomHint.style.marginTop = '8px';
    randomHint.style.fontSize = '14px';
    randomHint.style.opacity = '0.7';
    randomHint.style.textAlign = 'center';
    randomHint.textContent = combatRoundOn
      ? (canKaraoke
        ? 'In battle: five one-breath options (~6 seconds each). Pick one. Song Parody still forces a lyric snatch into every line.'
        : 'In battle: five one-breath options (~6 seconds each). Pick one.')
      : (canKaraoke
        ? 'Out of battle: longer roleplay beats (5 lines). Song Parody weaves a fuller parody into every line.'
        : 'Out of battle: longer roleplay beats (5 lines).');

    randomCard.appendChild(randomHint);
    content.appendChild(randomCard);

    const lines = window.OutcomeGenerate?.getLastResult?.(selection) || [];
    const isParodySmash = Boolean(window.OutcomeGenerate?.lastWasParodySmash?.(selection));
    const isCombatRound = Boolean(window.OutcomeGenerate?.lastWasCombatRound?.(selection));
    if (!lines.length) {
      const tip = document.createElement('div');
      tip.className = 'card';
      tip.style.opacity = '0.8';
      tip.textContent = 'Answer the questions above, then Generate. Every batch is fresh from Claude.';
      content.appendChild(tip);
      return;
    }

    for (let i = 0; i < lines.length; i++) {
      const item = lines[i];
      const card = document.createElement('article');
      card.className = `card card--outcome ${cardClass}`;
      card.style.cursor = 'pointer';
      card.style.borderLeft = '4px solid var(--accent)';
      card.style.position = 'relative';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'card__copy';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        content.querySelectorAll(`.${cardClass}`).forEach((c) => c.classList.remove('highlighted'));
        copyToClipboard(item, section || 'outcomes', category || selection.detail || selection.outcome);
      });

      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'card__speak';
      speakBtn.textContent = 'Speak';
      speakBtn.title = 'Read this line aloud';
      speakBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        speakGenerated(item, speakBtn);
      });

      const favoriteBtn = document.createElement('button');
      favoriteBtn.type = 'button';
      favoriteBtn.className = 'card__favorite';
      favoriteBtn.textContent = '☆';
      favoriteBtn.title = 'Save as favorite';
      favoriteBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.preventDefault();
        await saveOutcomeFavorite(item, favoriteBtn);
      });

      card.addEventListener('click', () => {
        content.querySelectorAll(`.${cardClass}`).forEach((c) => c.classList.remove('highlighted'));
        copyToClipboard(item, section || 'outcomes', category || selection.detail || selection.outcome);
      });

      const badges = [];
      if (isParodySmash) badges.push({ label: 'Song Parody', text: '🎤' });
      if (isCombatRound) badges.push({ label: 'In battle (~6s)', text: '⏱' });
      if (badges.length) {
        badges.forEach((b, idx) => {
          const badge = document.createElement('span');
          badge.className = idx === 0 && isParodySmash ? 'song-parody-badge' : 'combat-round-badge';
          badge.setAttribute('aria-label', b.label);
          badge.title = b.label;
          badge.textContent = b.text;
          badge.style.cssText = [
            'position:absolute',
            'top:10px',
            `left:${10 + idx * 26}px`,
            'font-size:18px',
            'line-height:1',
            'filter:drop-shadow(0 1px 1px rgba(0,0,0,.25))',
          ].join(';');
          card.appendChild(badge);
        });
      }

      const p = document.createElement('div');
      p.className = 'card__text';
      p.textContent = item;
      p.style.fontSize = '16px';
      p.style.lineHeight = '1.6';

      const meta = document.createElement('div');
      meta.className = 'card__meta';
      meta.textContent = isParodySmash
        ? `🎤 Song Parody — ${modalPrefix || '🎲'} ${metaLabel || 'Outcome'} — ${selection.summary}`
        : `${modalPrefix || '🎲'} ${metaLabel || 'Outcome'} — ${selection.summary}`;

      card.appendChild(speakBtn);
      card.appendChild(favoriteBtn);
      card.appendChild(copyBtn);
      card.appendChild(p);
      card.appendChild(meta);
      content.appendChild(card);
    }
  }

  function renderActions() {
    const q = (searchInput && searchInput.value || '').trim().toLowerCase();
    const cat = categorySelect.value;
    
    if (!cat) {
      console.warn('No category selected for actions');
      clearElement(content);
      const emptyCard = document.createElement('div');
      emptyCard.className = 'card';
      emptyCard.textContent = 'Please select a category from the dropdown above';
      content.appendChild(emptyCard);
      // Try to select first category if available
      if (categorySelect.options.length > 0) {
        categorySelect.selectedIndex = 0;
        setTimeout(() => renderActions(), RENDER_DELAY_MS);
      }
      return;
    }
    
    // Get merged actions (defaults + user items, excluding deleted)
    const fullActions = getMergedData('actions', cat);
    const defaults = characterActions[cat] || [];
    let filteredActions = fullActions;
    
    debugLog(`renderActions: category=${cat}, fullActions=${fullActions.length}, defaults=${defaults.length}`);
    
    if (q) {
      filteredActions = fullActions.filter(a => a.toLowerCase().includes(q));
      debugLog(`renderActions: after search filter, filteredActions=${filteredActions.length}`);
    }
    
    
    debugLog(`renderActions: final filteredActions=${filteredActions.length}, will render ${filteredActions.length} cards`);
    debugLog(`renderActions: content element exists:`, !!content);
    debugLog(`renderActions: Sample filteredActions (first 3):`, filteredActions.slice(0, 3));
    
    clearElement(content);
    
    debugLog(`renderActions: content cleared`);
    
    // Add random button at the top (uses full list, not filtered)
    if (fullActions.length > 0) {
      debugLog(`renderActions: Adding random button, fullActions.length=${fullActions.length}`);
      const randomCard = document.createElement('article');
      randomCard.className = 'card';
      randomCard.style.background = 'linear-gradient(135deg, #f7e7c4 0%, #fff9eb 100%)';
      randomCard.style.border = '2px solid var(--accent)';
      
      const randomBtn = document.createElement('button');
      randomBtn.className = 'btn';
      randomBtn.style.width = '100%';
      randomBtn.style.padding = '16px';
      randomBtn.style.fontSize = '18px';
      randomBtn.style.fontWeight = 'bold';
      randomBtn.textContent = '🎲 Feeling Chaotic? 🎲';
      randomBtn.addEventListener('click', () => {
        const randomAction = pickWithVariety(fullActions, `actions|${cat}`);
        showGeneratorModal(`🎭 ${cat}`, randomAction, 'actions');
      });
      
      const randomHint = document.createElement('div');
      randomHint.style.marginTop = '8px';
      randomHint.style.fontSize = '14px';
      randomHint.style.opacity = '0.7';
      randomHint.style.textAlign = 'center';
      randomHint.textContent = 'Click for a random thing Blingus says or does!';
      
      randomCard.appendChild(randomBtn);
      randomCard.appendChild(randomHint);
      content.appendChild(randomCard);
    }
    
    // Render filtered actions
    const filteredDefaultCount = fullActions.length - ((userItems.actions && userItems.actions[cat]) ? userItems.actions[cat].length : 0);
    
    debugLog(`renderActions: Starting loop, filteredActions.length=${filteredActions.length}`);
    debugLog(`renderActions: userItems.actions exists:`, !!userItems.actions);
    debugLog(`renderActions: userItems.actions[cat] exists:`, !!(userItems.actions && userItems.actions[cat]));
    debugLog(`renderActions: filteredDefaultCount=${filteredDefaultCount}`);
    
    for (let i = 0; i < filteredActions.length; i++) {
      const action = filteredActions[i];
      // Find the index in the full list (not filtered)
      const fullIndex = fullActions.indexOf(action);
      
      // Check if this is a default item
      const itemId = getItemId('actions', action);
      const isDefaultItem = defaults.includes(action);
      const deletedIds = deletedDefaults.actions?.[cat] || [];
      const isDeletedDefault = deletedIds.includes(itemId);
      
      const isUserAdded = fullIndex >= filteredDefaultCount;
      const userIndex = isUserAdded ? fullIndex - filteredDefaultCount : null;
      
      const card = document.createElement('article');
      card.className = 'card action-card';
      card.style.cursor = 'pointer';
      
      const copyBtn = document.createElement('button');
      copyBtn.className = 'card__copy';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', (e) => { 
        e.stopPropagation(); 
        // Remove highlights when clicking manually
        content.querySelectorAll('.action-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(action, 'actions', cat);
      });
      
      // Add edit button for ALL items
      const editBtn = document.createElement('button');
      editBtn.className = 'card__edit';
      editBtn.textContent = '✎';
      editBtn.title = 'Edit or delete this item';
      editBtn.style.cssText = '';
      
      // Visual indicator
      const isDarkActions = document.body.classList.contains('dark-mode');
      if (isUserAdded) {
        card.style.borderLeft = '4px solid #2b6f3a';
        card.style.background = isDarkActions ? '#2d3d2d' : '#f0f8f0';
      } else if (isDefaultItem && !isDeletedDefault) {
        card.style.borderLeft = '4px solid #4a90e2';
        card.style.background = isDarkActions ? '#2d3d4d' : '#f0f4f8';
      }
      
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Create an object wrapper for actions since strings can't have properties
        const actionObj = typeof action === 'string' ? action : action;
        const editIndex = isUserAdded ? userIndex : (isDefaultItem ? -1 : null);
        openEditModal('actions', cat, actionObj, editIndex);
      });
      card.appendChild(editBtn);
      
      card.addEventListener('click', () => {
        // Remove highlights when clicking manually
        content.querySelectorAll('.action-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(action, 'actions', cat);
      });

      const p = document.createElement('div');
      p.textContent = action;
      p.style.fontSize = '16px';
      p.style.lineHeight = '1.6';
      p.dataset.actionText = action; // Add data attribute for easier lookup
      
      const meta = document.createElement('div');
      meta.className = 'card__meta';
      meta.textContent = `Action — ${cat}`;

      card.appendChild(copyBtn);
      card.appendChild(p);
      card.appendChild(meta);
      content.appendChild(card);
      debugLog(`renderActions: Appended card ${i + 1}/${filteredActions.length} for action: ${action.substring(0, 50)}...`);
    }
    
    debugLog(`renderActions: Loop complete, appended ${filteredActions.length} cards to content`);
    
    if (!filteredActions.length) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.textContent = 'No results. Try another category or search term.';
      content.appendChild(empty);
    }
  }

  function renderCriticalHits() {
    const cat = categorySelect.value;
    const q = (searchInput && searchInput.value || '').trim().toLowerCase();
    
    if (!cat) {
      console.warn('renderCriticalHits: No category selected');
      clearElement(content);
      const emptyCard = document.createElement('div');
      emptyCard.className = 'card';
      emptyCard.textContent = 'Please select a category';
      content.appendChild(emptyCard);
      if (categorySelect.options.length === 0) {
        buildCategories();
        if (categorySelect.options.length > 0) {
          categorySelect.selectedIndex = 0;
          setTimeout(() => renderCriticalHits(), RENDER_DELAY_MS);
        }
      }
      return;
    }
    
    // Get merged critical hits (defaults + user items, excluding deleted)
    const fullHits = getMergedData('criticalHits', cat);
    const defaults = criticalHits[cat] || [];
    let filteredHits = fullHits;
    
    debugLog(`renderCriticalHits: category=${cat}, fullHits=${fullHits.length}, defaults=${defaults.length}`);
    
    if (q) {
      filteredHits = fullHits.filter(h => h.toLowerCase().includes(q));
      debugLog(`renderCriticalHits: after search filter, filteredHits=${filteredHits.length}`);
    }
    
    
    debugLog(`renderCriticalHits: final filteredHits=${filteredHits.length}, will render ${filteredHits.length} cards`);
    
    clearElement(content);
    
    // Add random button at the top (uses full list, not filtered)
    if (fullHits.length > 0) {
      const randomCard = document.createElement('article');
      randomCard.className = 'card';
      randomCard.style.background = 'linear-gradient(135deg, #f7e7c4 0%, #fff9eb 100%)';
      randomCard.style.border = '2px solid var(--accent)';
      
      const randomBtn = document.createElement('button');
      randomBtn.className = 'btn';
      randomBtn.style.width = '100%';
      randomBtn.style.padding = '16px';
      randomBtn.style.fontSize = '18px';
      randomBtn.style.fontWeight = 'bold';
      randomBtn.textContent = '🎲 Feeling Chaotic? 🎲';
      randomBtn.addEventListener('click', () => {
        const randomHit = pickWithVariety(fullHits, `criticalHits|${cat}`);
        
        // Check if the selected hit is in the filtered results
        const isInFiltered = filteredHits.includes(randomHit);
        
        // Find and highlight the selected hit card if it's visible
        const allCards = content.querySelectorAll('.critical-hit-card');
        let selectedCard = null;
        for (const card of allCards) {
          const hitDiv = card.querySelector('[data-hit-text]');
          if (hitDiv && hitDiv.dataset.hitText === randomHit) {
            selectedCard = card;
            break;
          }
        }
        
        if (selectedCard) {
          // Remove previous highlights
          allCards.forEach(c => c.classList.remove('highlighted'));
          
          // Highlight the selected card
          selectedCard.classList.add('highlighted');
          
          // Scroll to the card
          selectedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          
          // Remove highlight after 5 seconds
          setTimeout(() => {
            selectedCard.classList.remove('highlighted');
          }, TOAST_DURATION_MS);
          
          showToast(`Random: ${randomHit}`);
        } else if (!isInFiltered) {
          showToast(`Random: ${randomHit} (not in current filter)`);
        } else {
          showToast(`Random: ${randomHit}`);
        }
        copyToClipboard(randomHit, 'criticalHits', cat);
      });
      
      const randomHint = document.createElement('div');
      randomHint.style.marginTop = '8px';
      randomHint.style.fontSize = '14px';
      randomHint.style.opacity = '0.7';
      randomHint.style.textAlign = 'center';
      randomHint.textContent = 'Click to get a random critical hit description and copy it!';
      
      randomCard.appendChild(randomBtn);
      randomCard.appendChild(randomHint);
      content.appendChild(randomCard);
    }
    
    // Render filtered critical hits
    const filteredDefaultCount = fullHits.length - ((userItems.criticalHits && userItems.criticalHits[cat]) ? userItems.criticalHits[cat].length : 0);
    
    debugLog(`renderCriticalHits: Starting loop, filteredHits.length=${filteredHits.length}`);
    
    for (let i = 0; i < filteredHits.length; i++) {
      const hit = filteredHits[i];
      // Find the index in the full list (not filtered)
      const fullIndex = fullHits.indexOf(hit);
      
      // Check if this is a default item
      const itemId = getItemId('criticalHits', hit);
      const isDefaultItem = defaults.includes(hit);
      const deletedIds = deletedDefaults.criticalHits?.[cat] || [];
      const isDeletedDefault = deletedIds.includes(itemId);
      
      const isUserAdded = fullIndex >= filteredDefaultCount;
      const userIndex = isUserAdded ? fullIndex - filteredDefaultCount : null;
      
      const card = document.createElement('article');
      card.className = 'card critical-hit-card';
      card.style.cursor = 'pointer';
      
      const copyBtn = document.createElement('button');
      copyBtn.className = 'card__copy';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', (e) => { 
        e.stopPropagation(); 
        content.querySelectorAll('.critical-hit-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(hit, 'criticalHits', cat);
      });
      
      // Add edit button for ALL items
      const editBtn = document.createElement('button');
      editBtn.className = 'card__edit';
      editBtn.textContent = '✎';
      editBtn.title = 'Edit or delete this item';
      
      // Visual indicator
      const isDark = document.body.classList.contains('dark-mode');
      if (isUserAdded) {
        card.style.borderLeft = '4px solid #2b6f3a';
        card.style.background = isDark ? '#2d3d2d' : '#f0f8f0';
      } else if (isDefaultItem && !isDeletedDefault) {
        card.style.borderLeft = '4px solid #4a90e2';
        card.style.background = isDark ? '#2d3d4d' : '#f0f4f8';
      }
      
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const hitObj = typeof hit === 'string' ? hit : hit;
        const editIndex = isUserAdded ? userIndex : (isDefaultItem ? -1 : null);
        openEditModal('criticalHits', cat, hitObj, editIndex);
      });
      card.appendChild(editBtn);
      
      card.addEventListener('click', () => {
        content.querySelectorAll('.critical-hit-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(hit, 'criticalHits', cat);
      });

      const p = document.createElement('div');
      p.textContent = hit;
      p.style.fontSize = '16px';
      p.style.lineHeight = '1.6';
      p.dataset.hitText = hit; // Add data attribute for easier lookup
      
      const meta = document.createElement('div');
      meta.className = 'card__meta';
      meta.textContent = `Critical Hit — ${cat}`;

      card.appendChild(copyBtn);
      card.appendChild(p);
      card.appendChild(meta);
      content.appendChild(card);
    }
    
    if (!filteredHits.length) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.textContent = 'No results. Try another category or search term.';
      content.appendChild(empty);
    }
  }

  function renderCriticalFailures() {
    const cat = categorySelect.value;
    const q = (searchInput && searchInput.value || '').trim().toLowerCase();
    
    if (!cat) {
      console.warn('renderCriticalFailures: No category selected');
      clearElement(content);
      const emptyCard = document.createElement('div');
      emptyCard.className = 'card';
      emptyCard.textContent = 'Please select a category';
      content.appendChild(emptyCard);
      if (categorySelect.options.length === 0) {
        buildCategories();
        if (categorySelect.options.length > 0) {
          categorySelect.selectedIndex = 0;
          setTimeout(() => renderCriticalFailures(), RENDER_DELAY_MS);
        }
      }
      return;
    }
    
    // Get merged critical failures (defaults + user items, excluding deleted)
    const fullFailures = getMergedData('criticalFailures', cat);
    const defaults = criticalFailures[cat] || [];
    let filteredFailures = fullFailures;
    
    debugLog(`renderCriticalFailures: category=${cat}, fullFailures=${fullFailures.length}, defaults=${defaults.length}`);
    
    if (q) {
      filteredFailures = fullFailures.filter(f => f.toLowerCase().includes(q));
      debugLog(`renderCriticalFailures: after search filter, filteredFailures=${filteredFailures.length}`);
    }
    
    
    debugLog(`renderCriticalFailures: final filteredFailures=${filteredFailures.length}, will render ${filteredFailures.length} cards`);
    
    clearElement(content);
    
    // Add random button at the top (uses full list, not filtered)
    if (fullFailures.length > 0) {
      const randomCard = document.createElement('article');
      randomCard.className = 'card';
      randomCard.style.background = 'linear-gradient(135deg, #f7e7c4 0%, #fff9eb 100%)';
      randomCard.style.border = '2px solid var(--accent)';
      
      const randomBtn = document.createElement('button');
      randomBtn.className = 'btn';
      randomBtn.style.width = '100%';
      randomBtn.style.padding = '16px';
      randomBtn.style.fontSize = '18px';
      randomBtn.style.fontWeight = 'bold';
      randomBtn.textContent = '🎲 Feeling Chaotic? 🎲';
      randomBtn.addEventListener('click', () => {
        const randomFailure = pickWithVariety(fullFailures, `criticalFailures|${cat}`);
        
        // Check if the selected failure is in the filtered results
        const isInFiltered = filteredFailures.includes(randomFailure);
        
        // Find and highlight the selected failure card if it's visible
        const allCards = content.querySelectorAll('.critical-failure-card');
        let selectedCard = null;
        for (const card of allCards) {
          const failureDiv = card.querySelector('[data-failure-text]');
          if (failureDiv && failureDiv.dataset.failureText === randomFailure) {
            selectedCard = card;
            break;
          }
        }
        
        if (selectedCard) {
          // Remove previous highlights
          allCards.forEach(c => c.classList.remove('highlighted'));
          
          // Highlight the selected card
          selectedCard.classList.add('highlighted');
          
          // Scroll to the card
          selectedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          
          // Remove highlight after 5 seconds
          setTimeout(() => {
            selectedCard.classList.remove('highlighted');
          }, TOAST_DURATION_MS);
          
          showToast(`Random: ${randomFailure}`);
        } else if (!isInFiltered) {
          showToast(`Random: ${randomFailure} (not in current filter)`);
        } else {
          showToast(`Random: ${randomFailure}`);
        }
        copyToClipboard(randomFailure, 'criticalFailures', cat);
      });
      
      const randomHint = document.createElement('div');
      randomHint.style.marginTop = '8px';
      randomHint.style.fontSize = '14px';
      randomHint.style.opacity = '0.7';
      randomHint.style.textAlign = 'center';
      randomHint.textContent = 'Click to get a random critical failure description and copy it!';
      
      randomCard.appendChild(randomBtn);
      randomCard.appendChild(randomHint);
      content.appendChild(randomCard);
    }
    
    // Render filtered critical failures
    const filteredDefaultCount = fullFailures.length - ((userItems.criticalFailures && userItems.criticalFailures[cat]) ? userItems.criticalFailures[cat].length : 0);
    
    debugLog(`renderCriticalFailures: Starting loop, filteredFailures.length=${filteredFailures.length}`);
    
    for (let i = 0; i < filteredFailures.length; i++) {
      const failure = filteredFailures[i];
      // Find the index in the full list (not filtered)
      const fullIndex = fullFailures.indexOf(failure);
      
      // Check if this is a default item
      const itemId = getItemId('criticalFailures', failure);
      const isDefaultItem = defaults.includes(failure);
      const deletedIds = deletedDefaults.criticalFailures?.[cat] || [];
      const isDeletedDefault = deletedIds.includes(itemId);
      
      const isUserAdded = fullIndex >= filteredDefaultCount;
      const userIndex = isUserAdded ? fullIndex - filteredDefaultCount : null;
      
      const card = document.createElement('article');
      card.className = 'card critical-failure-card';
      card.style.cursor = 'pointer';
      
      const copyBtn = document.createElement('button');
      copyBtn.className = 'card__copy';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', (e) => { 
        e.stopPropagation(); 
        content.querySelectorAll('.critical-failure-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(failure, 'criticalFailures', cat);
      });
      
      // Add edit button for ALL items
      const editBtn = document.createElement('button');
      editBtn.className = 'card__edit';
      editBtn.textContent = '✎';
      editBtn.title = 'Edit or delete this item';
      
      // Visual indicator
      const isDark = document.body.classList.contains('dark-mode');
      if (isUserAdded) {
        card.style.borderLeft = '4px solid #2b6f3a';
        card.style.background = isDark ? '#2d3d2d' : '#f0f8f0';
      } else if (isDefaultItem && !isDeletedDefault) {
        card.style.borderLeft = '4px solid #4a90e2';
        card.style.background = isDark ? '#2d3d4d' : '#f0f4f8';
      }
      
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const failureObj = typeof failure === 'string' ? failure : failure;
        const editIndex = isUserAdded ? userIndex : (isDefaultItem ? -1 : null);
        openEditModal('criticalFailures', cat, failureObj, editIndex);
      });
      card.appendChild(editBtn);
      
      card.addEventListener('click', () => {
        content.querySelectorAll('.critical-failure-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(failure, 'criticalFailures', cat);
      });

      const p = document.createElement('div');
      p.textContent = failure;
      p.style.fontSize = '16px';
      p.style.lineHeight = '1.6';
      p.dataset.failureText = failure; // Add data attribute for easier lookup
      
      const meta = document.createElement('div');
      meta.className = 'card__meta';
      meta.textContent = `Critical Failure — ${cat}`;

      card.appendChild(copyBtn);
      card.appendChild(p);
      card.appendChild(meta);
      content.appendChild(card);
    }
    
    if (!filteredFailures.length) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.textContent = 'No results. Try another category or search term.';
      content.appendChild(empty);
    }
  }

  function renderSkillChecks() {
    const cat = categorySelect.value;
    const q = (searchInput && searchInput.value || '').trim().toLowerCase();
    
    if (!cat) {
      console.warn('renderSkillChecks: No category selected');
      clearElement(content);
      const emptyCard = document.createElement('div');
      emptyCard.className = 'card';
      emptyCard.textContent = 'Please select a category';
      content.appendChild(emptyCard);
      if (categorySelect.options.length === 0) {
        buildCategories();
        if (categorySelect.options.length > 0) {
          categorySelect.selectedIndex = 0;
          setTimeout(() => renderSkillChecks(), RENDER_DELAY_MS);
        }
      }
      return;
    }
    
    // Get merged skill checks (defaults + user items, excluding deleted)
    const fullChecks = getMergedData('skillChecks', cat);
    const defaults = skillChecks[cat] || [];
    let filteredChecks = fullChecks;
    
    debugLog(`renderSkillChecks: category=${cat}, fullChecks=${fullChecks.length}, defaults=${defaults.length}`);
    
    if (q) {
      filteredChecks = fullChecks.filter(c => c.toLowerCase().includes(q));
      debugLog(`renderSkillChecks: after search filter, filteredChecks=${filteredChecks.length}`);
    }
    
    
    debugLog(`renderSkillChecks: final filteredChecks=${filteredChecks.length}, will render ${filteredChecks.length} cards`);
    
    clearElement(content);
    
    // Add random button at the top (uses full list, not filtered)
    if (fullChecks.length > 0) {
      const randomCard = document.createElement('article');
      randomCard.className = 'card';
      randomCard.style.background = 'linear-gradient(135deg, #f7e7c4 0%, #fff9eb 100%)';
      randomCard.style.border = '2px solid var(--accent)';
      
      const randomBtn = document.createElement('button');
      randomBtn.className = 'btn';
      randomBtn.style.width = '100%';
      randomBtn.style.padding = '16px';
      randomBtn.style.fontSize = '18px';
      randomBtn.style.fontWeight = 'bold';
      randomBtn.textContent = '🎲 Random Skill Check 🎲';
      randomBtn.addEventListener('click', () => {
        const randomCheck = pickWithVariety(fullChecks, `skillChecks|${cat}`);
        
        // Check if the selected check is in the filtered results
        const isInFiltered = filteredChecks.includes(randomCheck);
        
        // Find and highlight the selected check card if it's visible
        const allCards = content.querySelectorAll('.skill-check-card');
        let selectedCard = null;
        for (const card of allCards) {
          const checkDiv = card.querySelector('[data-check-text]');
          if (checkDiv && checkDiv.dataset.checkText === randomCheck) {
            selectedCard = card;
            break;
          }
        }
        
        if (selectedCard) {
          // Remove previous highlights
          allCards.forEach(c => c.classList.remove('highlighted'));
          
          // Highlight the selected card
          selectedCard.classList.add('highlighted');
          
          // Scroll to the card
          selectedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          
          // Remove highlight after 5 seconds
          setTimeout(() => {
            selectedCard.classList.remove('highlighted');
          }, TOAST_DURATION_MS);
          
          showToast(`Random: ${randomCheck}`);
        } else if (!isInFiltered) {
          showToast(`Random: ${randomCheck} (not in current filter)`);
        } else {
          showToast(`Random: ${randomCheck}`);
        }
        copyToClipboard(randomCheck, 'skillChecks', cat);
      });
      
      const randomHint = document.createElement('div');
      randomHint.style.marginTop = '8px';
      randomHint.style.fontSize = '14px';
      randomHint.style.opacity = '0.7';
      randomHint.style.textAlign = 'center';
      randomHint.textContent = 'Click to get a random skill check result and copy it!';
      
      randomCard.appendChild(randomBtn);
      randomCard.appendChild(randomHint);
      content.appendChild(randomCard);
    }
    
    // Render filtered skill checks
    const filteredDefaultCount = fullChecks.length - ((userItems.skillChecks && userItems.skillChecks[cat]) ? userItems.skillChecks[cat].length : 0);
    
    debugLog(`renderSkillChecks: Starting loop, filteredChecks.length=${filteredChecks.length}`);
    
    for (let i = 0; i < filteredChecks.length; i++) {
      const check = filteredChecks[i];
      // Find the index in the full list (not filtered)
      const fullIndex = fullChecks.indexOf(check);
      
      // Check if this is a default item
      const itemId = getItemId('skillChecks', check);
      const isDefaultItem = defaults.includes(check);
      const deletedIds = deletedDefaults.skillChecks?.[cat] || [];
      const isDeletedDefault = deletedIds.includes(itemId);
      
      const isUserAdded = fullIndex >= filteredDefaultCount;
      const userIndex = isUserAdded ? fullIndex - filteredDefaultCount : null;
      
      const card = document.createElement('article');
      card.className = 'card skill-check-card';
      card.style.cursor = 'pointer';
      
      const copyBtn = document.createElement('button');
      copyBtn.className = 'card__copy';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', (e) => { 
        e.stopPropagation(); 
        content.querySelectorAll('.skill-check-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(check, 'skillChecks', cat);
      });
      
      // Add edit button for ALL items
      const editBtn = document.createElement('button');
      editBtn.className = 'card__edit';
      editBtn.textContent = '✎';
      editBtn.title = 'Edit or delete this item';
      
      // Visual indicator
      const isDark = document.body.classList.contains('dark-mode');
      if (isUserAdded) {
        card.style.borderLeft = '4px solid #2b6f3a';
        card.style.background = isDark ? '#2d3d2d' : '#f0f8f0';
      } else if (isDefaultItem && !isDeletedDefault) {
        card.style.borderLeft = '4px solid #4a90e2';
        card.style.background = isDark ? '#2d3d4d' : '#f0f4f8';
      }
      
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const checkObj = typeof check === 'string' ? check : check;
        const editIndex = isUserAdded ? userIndex : (isDefaultItem ? -1 : null);
        openEditModal('skillChecks', cat, checkObj, editIndex);
      });
      card.appendChild(editBtn);
      
      card.addEventListener('click', () => {
        content.querySelectorAll('.skill-check-card').forEach(c => c.classList.remove('highlighted'));
        copyToClipboard(check, 'skillChecks', cat);
      });

      const p = document.createElement('div');
      p.textContent = check;
      p.style.fontSize = '16px';
      p.style.lineHeight = '1.6';
      p.dataset.checkText = check; // Add data attribute for easier lookup
      
      const meta = document.createElement('div');
      meta.className = 'card__meta';
      meta.textContent = `Skill Check — ${cat}`;

      card.appendChild(copyBtn);
      card.appendChild(p);
      card.appendChild(meta);
      content.appendChild(card);
    }
    
    if (!filteredChecks.length) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.textContent = 'No results. Try another category or search term.';
      content.appendChild(empty);
    }
  }

  // History tracking functions
  function loadHistory() {
    try {
      const raw = localStorage.getItem(historyKey);
      return raw ? JSON.parse(raw) : [];
    } catch(e) {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      const trimmed = history.slice(0, MAX_HISTORY_ITEMS);
      localStorage.setItem(historyKey, JSON.stringify(trimmed));
      scheduleFileSave();
    } catch(e) {
      handleError('saveHistory', e, 'Failed to save history');
    }
  }

  function addToHistory(text, section, category) {
    const history = loadHistory();
    const entry = { text, section, category, timestamp: Date.now() };
    // Remove duplicates (same text)
    const filtered = history.filter(h => h.text !== text);
    // Add to front
    filtered.unshift(entry);
    saveHistory(filtered);
  }

  // Generator Management functions
  let currentGeneratorType = 'battleCries';
  let currentEditingGeneratorIndex = null;
  let currentEditingGeneratorIsDefault = false;
  let currentEditingGeneratorItemId = null;

  function refreshGeneratorsList() {
    if (!generatorTypeSelect) {
      console.error('generatorTypeSelect not found!');
      return;
    }
    if (!generatorsList) {
      console.error('generatorsList not found!');
      return;
    }
    const type = generatorTypeSelect.value;
    currentGeneratorType = type;
    const defaults = {
      battleCries: battleCries,
      insults: insults,
      compliments: compliments,
      introductions: introductions
    };
    const userAdded = loadUserGenerators();
    const editedDefaults = loadEditedDefaults();
    const deletedDefaults = loadDeletedGeneratorDefaults();
    
    // Build list of all items with metadata
    const itemsWithMeta = [];
    
    // Add default items (with edits and deletions applied)
    (defaults[type] || []).forEach((item, index) => {
      const itemId = `${type}_${index}`;
      // Skip if deleted
      if ((deletedDefaults[type] || []).includes(itemId)) {
        return;
      }
      // Use edited version if exists, otherwise original
      const displayText = (editedDefaults[type] && editedDefaults[type][itemId]) 
        ? editedDefaults[type][itemId] 
        : item;
      itemsWithMeta.push({
        text: displayText,
        isDefault: true,
        index: index,
        itemId: itemId,
        originalText: item
      });
    });
    
    // Add user-added items
    (userAdded[type] || []).forEach((item, index) => {
      itemsWithMeta.push({
        text: item,
        isDefault: false,
        index: index
      });
    });

    clearElement(generatorsList);

    if (itemsWithMeta.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.style.cssText = 'text-align: center; padding: 20px; opacity: 0.7;';
      emptyMsg.textContent = 'No items yet. Add one to get started!';
      generatorsList.appendChild(emptyMsg);
      return;
    }

    const isDark = document.body.classList.contains('dark-mode');
    const typeNames = {
      battleCries: '⚔️ Battle Cries',
      insults: '🗡️ Insults',
      compliments: '💬 Compliments',
      introductions: '🎭 Chaucer Introductions'
    };

    itemsWithMeta.forEach((itemMeta) => {
      const generatorCard = document.createElement('div');
      generatorCard.style.display = 'flex';
      generatorCard.style.justifyContent = 'space-between';
      generatorCard.style.alignItems = 'center';
      generatorCard.style.padding = '12px';
      generatorCard.style.border = '1px solid var(--burnt)';
      generatorCard.style.borderRadius = '6px';
      generatorCard.style.background = isDark ? '#2d2d44' : 'white';
      generatorCard.style.gap = '8px';
      if (!itemMeta.isDefault) {
        generatorCard.style.borderLeft = '4px solid #2b6f3a';
      } else if (editedDefaults[type] && editedDefaults[type][itemMeta.itemId]) {
        generatorCard.style.borderLeft = '4px solid #4a90e2';
      }

      const generatorInfo = document.createElement('div');
      generatorInfo.style.flex = '1';
      generatorInfo.style.fontSize = '14px';
      generatorInfo.textContent = itemMeta.text;
      generatorInfo.title = itemMeta.text;
      if (itemMeta.isDefault && editedDefaults[type] && editedDefaults[type][itemMeta.itemId]) {
        generatorInfo.style.fontStyle = 'italic';
        generatorInfo.title = `Edited from: ${itemMeta.originalText}`;
      }

      const buttonsDiv = document.createElement('div');
      buttonsDiv.style.display = 'flex';
      buttonsDiv.style.gap = '4px';

      const editBtn = document.createElement('button');
      editBtn.className = 'btn';
      editBtn.textContent = 'Edit';
      editBtn.style.fontSize = '12px';
      editBtn.addEventListener('click', () => {
        if (itemMeta.isDefault) {
          currentEditingGeneratorIndex = itemMeta.index;
          currentEditingGeneratorIsDefault = true;
          currentEditingGeneratorItemId = itemMeta.itemId;
        } else {
          currentEditingGeneratorIndex = itemMeta.index;
          currentEditingGeneratorIsDefault = false;
          currentEditingGeneratorItemId = null;
        }
        generatorEditText.value = itemMeta.text;
        generatorEditTitle.textContent = `Edit ${typeNames[type]} Item`;
        deleteGeneratorBtn.style.display = '';
        generatorEditModal.classList.add('show');
        generatorEditModal.setAttribute('aria-hidden', 'false');
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn';
      deleteBtn.textContent = 'Delete';
      deleteBtn.style.fontSize = '12px';
      deleteBtn.style.background = '#c44';
      deleteBtn.style.color = 'white';
      deleteBtn.addEventListener('click', () => {
        if (confirm(`Delete this ${typeNames[type].toLowerCase()} item?`)) {
          if (itemMeta.isDefault) {
            // Delete default item
            const deleted = loadDeletedGeneratorDefaults();
            if (!deleted[type]) deleted[type] = [];
            if (!deleted[type].includes(itemMeta.itemId)) {
              deleted[type].push(itemMeta.itemId);
            }
            // Also remove any edits
            const edited = loadEditedDefaults();
            if (edited[type] && edited[type][itemMeta.itemId]) {
              delete edited[type][itemMeta.itemId];
              saveEditedDefaults(edited);
            }
            saveDeletedGeneratorDefaults(deleted);
            debugLog('Deleted default item (from manage modal):', itemMeta.itemId);
            debugLog('Deleted list for', type, ':', deleted[type]);
            showToast('Default item deleted');
          } else {
            // Delete user-added item
            const userGenerators = loadUserGenerators();
            userGenerators[type].splice(itemMeta.index, 1);
            saveUserGenerators(userGenerators);
            showToast('Item deleted');
          }
          refreshGeneratorsList();
        }
      });

      buttonsDiv.appendChild(editBtn);
      buttonsDiv.appendChild(deleteBtn);
      generatorCard.appendChild(generatorInfo);
      generatorCard.appendChild(buttonsDiv);
      generatorsList.appendChild(generatorCard);
    });
  }

  function showGeneratorManageModal() {
    if (!generatorManageModal) {
      console.error('generatorManageModal not found!');
      showToast('Error: Generator management modal not found');
      return;
    }
    
    try {
      refreshGeneratorsList();
    } catch (error) {
      console.error('Error refreshing generators list:', error);
    }
    
    generatorManageModal.classList.add('show');
    generatorManageModal.setAttribute('aria-hidden', 'false');
  }

  function closeGeneratorManageModal() {
    if (!generatorManageModal) {
      console.error('generatorManageModal not found in closeGeneratorManageModal!');
      return;
    }
    generatorManageModal.classList.remove('show');
    generatorManageModal.setAttribute('aria-hidden', 'true');
  }

  function openGeneratorEditModal() {
    if (!generatorEditModal || !generatorEditText || !generatorEditTitle || !generatorTypeSelect || !deleteGeneratorBtn) {
      console.error('Missing required elements for openGeneratorEditModal:', {
        generatorEditModal: !!generatorEditModal,
        generatorEditText: !!generatorEditText,
        generatorEditTitle: !!generatorEditTitle,
        generatorTypeSelect: !!generatorTypeSelect,
        deleteGeneratorBtn: !!deleteGeneratorBtn
      });
      showToast('Error: Generator edit modal elements not found');
      return;
    }
    currentEditingGeneratorIndex = null;
    currentEditingGeneratorIsDefault = false;
    currentEditingGeneratorItemId = null;
    generatorEditText.value = '';
    const typeNames = {
      battleCries: '⚔️ Battle Cries',
      insults: '🗡️ Insults',
      compliments: '💬 Compliments',
      introductions: '🎭 Chaucer Introductions'
    };
    generatorEditTitle.textContent = `Add ${typeNames[generatorTypeSelect.value]} Item`;
    deleteGeneratorBtn.style.display = 'none';
    generatorEditModal.classList.add('show');
    generatorEditModal.setAttribute('aria-hidden', 'false');
  }

  function closeGeneratorEditModal() {
    if (!generatorEditModal) {
      console.error('generatorEditModal not found in closeGeneratorEditModal!');
      return;
    }
    generatorEditModal.classList.remove('show');
    generatorEditModal.setAttribute('aria-hidden', 'true');
    currentEditingGeneratorIndex = null;
    currentEditingGeneratorIsDefault = false;
    currentEditingGeneratorItemId = null;
  }

  function saveGeneratorItem() {
    const text = generatorEditText.value.trim();
    if (!text) {
      showToast('Please enter text');
      return;
    }

    const type = currentGeneratorType;

    if (currentEditingGeneratorIndex !== null) {
      if (currentEditingGeneratorIsDefault) {
        // Editing default item - save as edited default
        const editedDefaults = loadEditedDefaults();
        if (!editedDefaults[type]) editedDefaults[type] = {};
        editedDefaults[type][currentEditingGeneratorItemId] = text;
        saveEditedDefaults(editedDefaults);
        showToast('Default item updated');
      } else {
        // Editing user-added item
        const userGenerators = loadUserGenerators();
        userGenerators[type][currentEditingGeneratorIndex] = text;
        saveUserGenerators(userGenerators);
        showToast('Item updated');
      }
    } else {
      // Adding new item
      const userGenerators = loadUserGenerators();
      if (!userGenerators[type]) {
        userGenerators[type] = [];
      }
      userGenerators[type].push(text);
      saveUserGenerators(userGenerators);
      showToast('Item added');
    }

    refreshGeneratorsList();
    closeGeneratorEditModal();
  }

  function deleteGeneratorItem() {
    if (currentEditingGeneratorIndex === null) return;

    if (confirm('Are you sure you want to delete this item?')) {
      if (currentEditingGeneratorIsDefault) {
        // Delete default item
        const deleted = loadDeletedGeneratorDefaults();
        if (!deleted[currentGeneratorType]) deleted[currentGeneratorType] = [];
        if (!deleted[currentGeneratorType].includes(currentEditingGeneratorItemId)) {
          deleted[currentGeneratorType].push(currentEditingGeneratorItemId);
        }
        // Also remove any edits
        const edited = loadEditedDefaults();
        if (edited[currentGeneratorType] && edited[currentGeneratorType][currentEditingGeneratorItemId]) {
          delete edited[currentGeneratorType][currentEditingGeneratorItemId];
          saveEditedDefaults(edited);
        }
        saveDeletedGeneratorDefaults(deleted);
        debugLog('Deleted default item:', currentEditingGeneratorItemId);
        debugLog('Deleted list for', currentGeneratorType, ':', deleted[currentGeneratorType]);
        showToast('Default item deleted');
      } else {
        // Delete user-added item
        const userGenerators = loadUserGenerators();
        userGenerators[currentGeneratorType].splice(currentEditingGeneratorIndex, 1);
        saveUserGenerators(userGenerators);
        debugLog('Deleted user-added item at index:', currentEditingGeneratorIndex);
        showToast('Item deleted');
      }
      refreshGeneratorsList();
      closeGeneratorEditModal();
    }
  }

  // YouTube URL parsing function
  function parseYouTubeUrl(url) {
    if (!url) return null;
    
    // Trim whitespace
    url = url.trim();
    
    // Remove any URL fragments
    url = url.split('#')[0];
    
    // If it's already just a video ID (11 characters, alphanumeric + hyphen + underscore)
    if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
      return url;
    }
    
    // Try to extract video ID from various YouTube URL formats
    // Handle youtu.be URLs with query parameters (extract ID before ?)
    const youtuBeMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})(?:\?|$)/);
    if (youtuBeMatch && youtuBeMatch[1]) {
      return youtuBeMatch[1];
    }
    
    // Handle youtube.com/watch URLs
    // Try to parse using URLSearchParams for reliable extraction
    try {
      if (url.includes('youtube.com/watch')) {
        const urlObj = new URL(url.startsWith('http') ? url : 'https://' + url);
        const videoId = urlObj.searchParams.get('v');
        if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
          return videoId;
        }
      }
    } catch (e) {
      // Fall back to regex if URL parsing fails
    }
    
    // Fallback: Use regex to match v=VIDEO_ID in the URL
    // This handles both ?v=VIDEO_ID and &v=VIDEO_ID cases
    const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    if (watchMatch && watchMatch[1]) {
      return watchMatch[1];
    }
    
    // Handle youtube.com/embed URLs
    const embedMatch = url.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embedMatch && embedMatch[1]) {
      return embedMatch[1];
    }
    
    // Generic pattern as fallback
    const genericMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    if (genericMatch && genericMatch[1]) {
      return genericMatch[1];
    }
    
    return null;
  }
  
  // Format time in seconds to mm:ss format
  function formatTime(seconds) {
    if (typeof seconds !== 'number' || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
  
  // Parse time input (accepts "30" or "0:30" format)
  function parseTime(input) {
    if (!input) return null;
    const trimmed = input.trim();
    
    // If it's just a number, treat as seconds
    if (/^\d+$/.test(trimmed)) {
      return parseInt(trimmed, 10);
    }
    
    // Try to parse mm:ss format
    const parts = trimmed.split(':');
    if (parts.length === 2) {
      const mins = parseInt(parts[0], 10);
      const secs = parseInt(parts[1], 10);
      if (!isNaN(mins) && !isNaN(secs)) {
        return mins * 60 + secs;
      }
    }
    
    return null;
  }
  
  // Auto-match songs to YouTube karaoke videos
  function generateKaraokeSearchUrl(song, artist) {
    // Clean song and artist names
    const cleanSong = song.replace(/[()'"]/g, '').trim();
    const cleanArtist = artist.replace(/[()'"]/g, '').trim();
    
    // Build search query: "Song Name Artist karaoke"
    const searchQuery = encodeURIComponent(`${cleanSong} ${cleanArtist} karaoke`);
    return `https://www.youtube.com/results?search_query=${searchQuery}`;
  }
  
  // Attempt to find likely karaoke video (heuristic-based)
  function findKaraokeVideo(song, artist) {
    // Skip "Forgotten Realms Lore" entries
    if (artist === 'Mockery' || song === 'Forgotten Realms Lore') {
      return null;
    }
    
    // Handle artist with "&" (e.g., "Queen & David Bowie")
    let searchArtist = artist;
    if (artist.includes('&')) {
      searchArtist = artist.split('&')[0].trim();
    }
    
    return generateKaraokeSearchUrl(song, searchArtist);
  }
  
  // Helper function to open YouTube video
  // RedirectTube extension will intercept YouTube links and redirect to FreeTube
  function openYouTubeVideo(watchUrl, title = 'Karaoke Track') {
    // Simply open the URL - RedirectTube should intercept window.open() calls
    window.open(watchUrl, '_blank');
    showToast(`Opening ${title}...`);
  }
  
  // Show YouTube player — prefers local karaoke via BlingusKaraoke
  function showYouTubePlayer(videoId, startTime = 0, title = 'Karaoke Track', localKaraoke = null) {
    if (!videoId) {
      showToast('Invalid YouTube video ID');
      return;
    }
    
    const cleanVideoId = videoId.split('?')[0].split('&')[0].trim();
    
    if (!/^[a-zA-Z0-9_-]{11}$/.test(cleanVideoId)) {
      showToast('Invalid YouTube video ID format');
      return;
    }

    const item = {
      youtube: cleanVideoId,
      localKaraoke: localKaraoke || null,
      startTime: startTime || 0,
      s: title,
      a: editArtist?.value?.trim() || currentEditingItem?.a || '',
      t: editText?.value?.trim() || currentEditingItem?.t || '',
    };
    if (window.BlingusKaraoke) {
      window.BlingusKaraoke.playItem(item, title);
      return;
    }
    
    const startSeconds = Math.floor(startTime || 0);
    const watchParams = new URLSearchParams();
    watchParams.set('v', cleanVideoId);
    if (startSeconds > 0) {
      watchParams.set('t', startSeconds.toString());
    }
    watchParams.set('autoplay', '1');
    
    const watchUrl = `https://www.youtube.com/watch?${watchParams.toString()}`;
    openYouTubeVideo(watchUrl, title);
  }
  
  // Close YouTube/karaoke player modal
  function closeYouTubePlayer() {
    if (window.BlingusKaraoke) {
      window.BlingusKaraoke.closePlayer();
      return;
    }
    youtubePlayerModal.classList.remove('show');
    youtubePlayerModal.setAttribute('aria-hidden', 'true');
    // Stop video by clearing src
    if (youtubePlayerFrame) {
      youtubePlayerFrame.src = '';
    }
    // Hide fallback
    if (youtubeFallback) {
      youtubeFallback.style.display = 'none';
    }
  }

  function copyToClipboard(text, section = null, category = null) {
    navigator.clipboard.writeText(text).then(() => {
      if (section && category) {
        addToHistory(text, section, category);
      }
      showToast('Copied to clipboard');
    }).catch(() => {
      showToast('Copy failed');
    });
  }

  async function copyLine(item) {
    try {
      const section = sectionSelect.value;
      const category = categorySelect.value;
      const text = (section === 'actions' || section === 'criticalHits' || section === 'criticalFailures' || section === 'skillChecks') ? item : `${item.t} (Song: ${item.s} — ${item.a})`;
      await navigator.clipboard.writeText(text);
      addToHistory(text, section, category);
      showToast('Copied to clipboard');
    } catch (e) {
      showToast('Copy failed');
    }
  }

  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), TOAST_AUTO_HIDE_DURATION_MS);
  }

  async function speakGenerated(text, btn) {
    if (!window.BlingusSpeak) {
      showToast('Speech player failed to load');
      return;
    }
    try {
      await window.BlingusSpeak.speak(text, btn);
    } catch (err) {
      showToast(err?.message || 'Speech failed');
    }
  }

  async function saveOutcomeFavorite(text, btn) {
    if (!window.OutcomeFavorites) {
      showToast('Favorites feature not available');
      return;
    }

    const origText = btn.textContent;
    btn.textContent = '...';
    btn.disabled = true;

    try {
      // Reuse audio only if this line was already spoken this session.
      // Starring never requests new speech; otherwise the favorite is saved as text only.
      // Audio is sent in small chunks after the text is saved (see outcome-favorites.js).
      const cached = window.BlingusSpeak?.getCachedAudioBlob?.(text) || null;
      const result = await window.OutcomeFavorites.save(text, {
        audioBlob: cached,
        mime: cached ? (cached.type || 'audio/mpeg') : null,
      });

      btn.textContent = '★';
      btn.title = 'Favorited';
      setTimeout(() => {
        btn.textContent = origText;
        btn.title = 'Save as favorite';
      }, 2000);

      if (result && result.audioError) {
        showToast('Added to favorites (audio did not upload; it will be spoken on tap)');
      } else {
        showToast(result && result.created === false ? 'Already in favorites' : 'Added to favorites');
      }

      const sbHost = document.querySelector('[data-section="soundboard"]');
      if (window.Soundboard && sbHost && sbHost.classList.contains('content--active')) {
        window.Soundboard.render(sbHost);
      }
    } catch (err) {
      btn.textContent = origText;
      showToast(err?.message || 'Could not save favorite');
    } finally {
      btn.disabled = false;
    }
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result;
        const base64 = dataUrl.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Modal functions
  function openEditModal(section, category, item, userIndex) {
    currentEditingSection = section;
    currentEditingCategory = category;
    currentEditingIndex = userIndex;
    
    // Store item metadata separately for actions/criticalHits/criticalFailures (since they're strings)
    if ((section === 'actions' || section === 'criticalHits' || section === 'criticalFailures' || section === 'skillChecks') && typeof item === 'string') {
      // Check if it's a default item
      const defaults = section === 'actions' ? (characterActions[category] || []) 
        : section === 'criticalHits' ? (criticalHits[category] || [])
        : section === 'criticalFailures' ? (criticalFailures[category] || [])
        : section === 'skillChecks' ? (skillChecks[category] || [])
        : [];
      const itemId = getItemId(section, item);
      const deletedIds = deletedDefaults[section]?.[category] || [];
      const isDefaultItem = defaults.includes(item);
      const isDeletedDefault = deletedIds.includes(itemId);
      const fullItems = getMergedData(section, category);
      const filteredDefaultCount = fullItems.length - ((userItems[section] && userItems[section][category]) ? userItems[section][category].length : 0);
      const fullIndex = fullItems.indexOf(item);
      const isUserAdded = fullIndex >= filteredDefaultCount;
      
      currentEditingItem = {
        _isDefaultItem: isDefaultItem && !isDeletedDefault,
        _isUserAdded: isUserAdded,
        _text: item
      };
    } else {
      currentEditingItem = item;
    }
    
    const isActions = section === 'actions' || section === 'criticalHits' || section === 'criticalFailures' || section === 'skillChecks';
    const isEditing = (userIndex !== null && userIndex !== undefined && userIndex >= 0) || (userIndex === -1);
    
    modalTitle.textContent = isEditing
      ? 'Edit Item'
      : (isSongSection(section) ? 'Add a song' : 'Add New Item');
    deleteEditBtn.style.display = isEditing ? 'block' : 'none';
    
    // Show/hide fields based on section type
    if (isActions) {
      const text = typeof item === 'string' ? item : (item?._text || item?._actionText || item?.t || '');
      editText.value = text;
      songLabel.style.display = 'none';
      artistLabel.style.display = 'none';
      // adultLabel.style.display = 'none'; // Removed: adult content UI removed
      youtubeFields.style.display = 'none';
      if (parodyAiFields) parodyAiFields.hidden = true;
    } else {
      // Song-based sections: spells, bardic, mockery
      editText.value = item?.t || '';
      editSong.value = item?.s || '';
      editArtist.value = item?.a || '';
      // editAdult.checked = item?.adult || false; // Removed: adult content UI removed
      
      // Show YouTube fields for song-based sections
      const youtubeUrl = item?.youtube || '';
      const startTime = item?.startTime;
      editYoutube.value = youtubeUrl;
      editStartTime.value = startTime ? (typeof startTime === 'number' ? formatTime(startTime) : startTime.toString()) : '';

      if (window.BlingusKaraoke) {
        window.BlingusKaraoke.setPendingFromItem(item);
      }

      if (localKaraokeStatus) {
        if (item?.localKaraoke) {
          localKaraokeStatus.style.display = 'block';
          localKaraokeStatus.textContent = '✅ Local karaoke saved on server (' + item.localKaraoke + ')';
        } else {
          localKaraokeStatus.style.display = 'none';
        }
      }
      
      updateKaraokeSuggestionFromFields(item);
      
      songLabel.style.display = 'block';
      artistLabel.style.display = 'block';
      // adultLabel.style.display = section === 'spells' ? 'block' : 'none'; // Removed: adult content UI removed
      youtubeFields.style.display = 'block';
      resetParodyAiUi(false);
    }
    
    editModal.classList.add('show');
    editModal.setAttribute('aria-hidden', 'false');
    editText.focus();
  }
  
  function closeEditModal() {
    editModal.classList.remove('show');
    editModal.setAttribute('aria-hidden', 'true');
    currentEditingItem = null;
    currentEditingIndex = null;
    currentEditingSection = null;
    currentEditingCategory = null;
    editText.value = '';
    editSong.value = '';
    editArtist.value = '';
    // editAdult.checked = false; // Removed: adult content UI removed
    editYoutube.value = '';
    editStartTime.value = '';
    
    if (window.BlingusKaraoke) {
      window.BlingusKaraoke.clearPending();
    }
    if (localKaraokeStatus) {
      localKaraokeStatus.style.display = 'none';
    }
    
    // Hide YouTube suggestion
    if (youtubeSuggestion) {
      youtubeSuggestion.style.display = 'none';
    }
    resetParodyAiUi(true);
  }

  function isSongSection(section) {
    return section === 'spells' || section === 'songs' || section === 'bardic' || section === 'classLines' || section === 'mockery';
  }

  function creditKey(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/^the\s+/, '')
      .replace(/\s+/g, ' ');
  }

  function updateKaraokeSuggestionFromFields(item) {
    if (!youtubeSuggestion || !youtubeSuggestionText) return;
    const song = (editSong?.value || item?.s || item?.song || '').trim();
    const artist = (editArtist?.value || item?.a || item?.artist || '').trim();
    const hasLocal = Boolean(item?.localKaraoke || currentEditingItem?.localKaraoke);
    if (song && artist && artist !== 'Mockery' && song !== 'Forgotten Realms Lore') {
      youtubeSuggestionText.textContent = hasLocal
        ? `Re-download or change karaoke for "${song}" by ${artist}`
        : `Find and download karaoke for "${song}" by ${artist}`;
      youtubeSuggestion.style.display = 'block';
    } else {
      youtubeSuggestion.style.display = 'none';
    }
  }

  function applyCorrectedCredits(data, typedSong, typedArtist) {
    const nextSong = String(data?.song || '').trim();
    const nextArtist = String(data?.artist || '').trim();
    const notes = [];
    if (nextArtist && creditKey(nextArtist) !== creditKey(typedArtist)) {
      editArtist.value = nextArtist;
      notes.push('Artist set to ' + nextArtist);
    }
    if (nextSong && creditKey(nextSong) !== creditKey(typedSong)) {
      editSong.value = nextSong;
      notes.push('Title set to "' + nextSong + '"');
    }
    updateKaraokeSuggestionFromFields(currentEditingItem);
    return notes;
  }

  function setCreditCorrectStatus(message, visible) {
    if (!creditCorrectStatus) return;
    creditCorrectStatus.hidden = !visible;
    creditCorrectStatus.textContent = message || '';
  }

  function setCreditCorrectBusy(busy) {
    if (correctSongBtn) correctSongBtn.disabled = busy;
    if (correctArtistBtn) correctArtistBtn.disabled = busy;
  }

  async function postParodyApi(payload) {
    const endpoint = window.BlingusConstants?.API?.GENERATE_PARODY_ENDPOINT || '/api/generate-parody.php';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: parodyAuthHeaders(),
      body: JSON.stringify(payload),
    });
    let data = null;
    try {
      data = await response.json();
    } catch (e) {
      throw new Error('Bad response from lyric generator');
    }
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || ('Generate failed (HTTP ' + response.status + ')'));
    }
    return data;
  }

  async function correctSongCredits(which) {
    const section = currentEditingSection;
    const category = currentEditingCategory;
    const song = (editSong?.value || '').trim();
    const artist = (editArtist?.value || '').trim();
    if (!isSongSection(section) || !category) {
      showToast('Pick a spell, bardic, or mockery list first');
      return;
    }
    if (!song) {
      showToast('Enter a song title first');
      return;
    }

    setCreditCorrectBusy(true);
    setCreditCorrectStatus(which === 'artist' ? 'Checking artist…' : 'Checking title…', true);

    try {
      const data = await postParodyApi({
        section,
        category,
        song,
        artist,
        mode: 'correct',
      });
      const notes = applyCorrectedCredits(data, song, artist);
      const msg = notes.length
        ? notes.join('. ') + '.'
        : (which === 'artist' ? 'Artist looks right.' : 'Title looks right.');
      setCreditCorrectStatus(msg, true);
      showToast(msg);
    } catch (err) {
      const msg = err?.message || 'Could not check that credit';
      setCreditCorrectStatus(msg, true);
      showToast(msg);
    } finally {
      setCreditCorrectBusy(false);
    }
  }

  function resetParodyAiUi(hidePanel) {
    if (parodyAiFields) {
      const show = !hidePanel && isSongSection(currentEditingSection) && currentEditingSection !== 'songs';
      parodyAiFields.hidden = !show;
    }
    if (editParodyGuidance && hidePanel) editParodyGuidance.value = '';
    if (parodyAiStatus) {
      parodyAiStatus.hidden = true;
      parodyAiStatus.textContent = '';
    }
    if (parodyAiReview) parodyAiReview.hidden = true;
    if (refreshParodyBtn) refreshParodyBtn.hidden = true;
    if (generateParodyBtn) generateParodyBtn.disabled = false;
    setCreditCorrectBusy(false);
    setCreditCorrectStatus('', false);
  }

  const GOLDEN_PARODY_EXAMPLES = [
    "Ah, ah, ah, ah, stayin' alive, stayin' alive; ah, ah, ah, ah, pass that save, stayin' alive.",
    "It's the eye of the tiger, it's the thrill of the fight; risin' up to the swing of the night.",
    "Never gonna give you up, never gonna let you down; never gonna run this pitch aground.",
    "Hello darkness, my old friend; I've come to sneak with you again.",
    "I get knocked down, but I get up again; you're never gonna keep this save down.",
    "You can't touch this, you can't touch this; I minus this. Hammer time.",
  ];

  function parodyExamplesFor(section, category) {
    const list = getMergedData(section, category) || [];
    const fromCat = list
      .map((item) => (item && typeof item === 'object' && item.t) ? String(item.t) : '')
      .filter(Boolean)
      .slice(0, 2);
    return GOLDEN_PARODY_EXAMPLES.concat(fromCat).slice(0, 8);
  }

  function parodyAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const key = window.API_KEY || localStorage.getItem('blingusApiKey');
    if (key) headers.Authorization = 'Bearer ' + key;
    return headers;
  }

  async function generateParodyLyrics() {
    const section = currentEditingSection;
    const category = currentEditingCategory;
    const song = (editSong?.value || '').trim();
    const artist = (editArtist?.value || '').trim();
    if (!isSongSection(section) || !category) {
      showToast('Pick a spell, bardic, or mockery list first');
      return;
    }
    if (!song || !artist) {
      showToast('Enter a song and artist first');
      return;
    }

    if (generateParodyBtn) generateParodyBtn.disabled = true;
    if (refreshParodyBtn) refreshParodyBtn.disabled = true;
    if (parodyAiReview) parodyAiReview.hidden = true;
    if (parodyAiStatus) {
      parodyAiStatus.hidden = false;
      parodyAiStatus.textContent = 'Asking Claude…';
    }

    try {
      const data = await postParodyApi({
        section,
        category,
        song,
        artist,
        mode: 'lyrics',
        guidance: (editParodyGuidance?.value || '').trim(),
        examples: parodyExamplesFor(section, category),
        rating: window.OutcomeGenerate?.getRating?.() || '',
      });
      if (!data.lyrics) {
        throw new Error('Generate failed');
      }
      editText.value = String(data.lyrics).trim();
      const creditNotes = applyCorrectedCredits(data, song, artist);
      if (parodyAiStatus) {
        parodyAiStatus.textContent = creditNotes.length
          ? ('Draft ready. ' + creditNotes.join('. ') + '. Keep, edit, or try again.')
          : 'Draft ready. Keep, edit, or try again.';
      }
      if (parodyAiReview) parodyAiReview.hidden = false;
      if (refreshParodyBtn) refreshParodyBtn.hidden = false;
    } catch (err) {
      if (parodyAiStatus) parodyAiStatus.textContent = err?.message || 'Generate failed';
      showToast(err?.message || 'Generate failed');
    } finally {
      if (generateParodyBtn) generateParodyBtn.disabled = false;
      if (refreshParodyBtn) refreshParodyBtn.disabled = false;
    }
  }
  
  let isSavingEditItem = false;
  function saveEditItem() {
    // Guard against duplicate listeners (button + document delegation) double-firing
    if (isSavingEditItem) {
      console.log('saveEditItem ignored — already in progress');
      return;
    }
    isSavingEditItem = true;
    console.log('=== saveEditItem FUNCTION CALLED ===');
    console.log('Timestamp:', new Date().toISOString());
    console.log('Section:', currentEditingSection, 'Category:', currentEditingCategory);
    console.log('Index:', currentEditingIndex, 'Item:', currentEditingItem);
    console.log('editText exists:', !!editText, 'value:', editText?.value);
    console.log('editSong exists:', !!editSong, 'value:', editSong?.value);
    console.log('editArtist exists:', !!editArtist, 'value:', editArtist?.value);
    
    // Show immediate feedback
    showToast('Saving...');
    try {
      saveEditItemBody();
    } finally {
      isSavingEditItem = false;
    }
  }

  function saveEditItemBody() {
    
    const section = currentEditingSection;
    const category = currentEditingCategory;
    
    if (!section || !category) {
      console.error('✗ ERROR: Missing section or category', { section, category });
      showToast('Error: Missing section or category');
      return;
    }
    
    console.log('✓ Section and category validated:', section, category);
    
    const isActions = section === 'actions' || section === 'criticalHits' || section === 'criticalFailures' || section === 'skillChecks';
    const isDefaultItem = currentEditingItem?._isDefaultItem;
    const isUserAdded = currentEditingItem?._isUserAdded;
    
    if (isActions) {
      const text = editText.value.trim();
      if (!text) {
        const sectionName = section === 'actions' ? 'action' : (section === 'criticalHits' ? 'critical hit' : (section === 'criticalFailures' ? 'critical failure' : 'skill check'));
        showToast(`Please enter ${sectionName} text`);
        return;
      }
      
      if (!userItems[section]) {
        userItems[section] = {};
      }
      if (!userItems[section][category]) {
        userItems[section][category] = [];
      }
      
      if (currentEditingIndex !== null && currentEditingIndex !== undefined && currentEditingIndex >= 0) {
        // Editing existing user item
        userItems[section][category][currentEditingIndex] = text;
        const sectionName = section === 'actions' ? 'Action' : (section === 'criticalHits' ? 'Critical hit' : (section === 'criticalFailures' ? 'Critical failure' : 'Skill check'));
        showToast(`${sectionName} updated`);
      } else if (currentEditingIndex === -1 && isDefaultItem) {
        // Editing a default item - hide original and add edited version
        const originalItem = (currentEditingItem._text || currentEditingItem._actionText || currentEditingItem);
        const originalId = getItemId(section, originalItem);
        if (!deletedDefaults[section]) {
          deletedDefaults[section] = {};
        }
        if (!deletedDefaults[section][category]) {
          deletedDefaults[section][category] = [];
        }
        if (!deletedDefaults[section][category].includes(originalId)) {
          deletedDefaults[section][category].push(originalId);
        }
        userItems[section][category].push(text);
        saveDeletedDefaults(deletedDefaults);
        const sectionName = section === 'actions' ? 'action' : (section === 'criticalHits' ? 'critical hit' : (section === 'criticalFailures' ? 'critical failure' : 'skill check'));
        showToast(`Default ${sectionName} edited (original hidden)`);
      } else {
        // Adding new
        userItems[section][category].push(text);
        const sectionName = section === 'actions' ? 'Action' : (section === 'criticalHits' ? 'Critical hit' : (section === 'criticalFailures' ? 'Critical failure' : 'Skill check'));
        showToast(`${sectionName} added`);
      }
    } else {
      const text = editText.value.trim();
      const song = editSong.value.trim();
      const artist = editArtist.value.trim();
      
      if (section === 'songs') {
        if (!song || !artist) {
          showToast('Please fill in song and artist');
          return;
        }
      } else if (!text || !song || !artist) {
        showToast('Please fill in all fields');
        return;
      }
      
      // Parse YouTube URL and start time
      // Safely access YouTube input elements (they may be null if not found)
      // Don't block save if elements don't exist - just skip YouTube fields
      const youtubeInput = editYoutube ? (editYoutube.value || '').trim() : '';
      const startTimeInput = editStartTime ? (editStartTime.value || '').trim() : '';
      
      console.log('YouTube inputs:', { youtubeInput, startTimeInput, editYoutube: !!editYoutube, editStartTime: !!editStartTime });
      
      let youtube = null;
      let startTime = null;
      
      if (youtubeInput) {
        const videoId = parseYouTubeUrl(youtubeInput);
        console.log('Parsed YouTube URL:', youtubeInput, '-> Video ID:', videoId);
        if (videoId) {
          youtube = videoId;
        } else {
          // Only show error if it looks like a URL attempt (contains youtube.com or youtu.be)
          // Otherwise, just ignore invalid input (user might be typing)
          if (youtubeInput.includes('youtube.com') || youtubeInput.includes('youtu.be')) {
            console.warn('Invalid YouTube URL format:', youtubeInput);
            showToast('Invalid YouTube URL format. Leave blank or use a valid video URL.');
            return;
          }
          // If it's a partial video ID (like "g1lmQ&list=..."), try to extract just the ID part
          // Check if it looks like it might be part of a video ID (alphanumeric, 11 chars or less)
          const partialMatch = youtubeInput.match(/([a-zA-Z0-9_-]{11})/);
          if (partialMatch && partialMatch[1]) {
            console.log('Found potential video ID in partial input:', partialMatch[1]);
            youtube = partialMatch[1];
          } else {
            // If it doesn't look like a URL or partial ID, just ignore it (don't block save)
            console.log('Ignoring non-URL input in YouTube field:', youtubeInput);
          }
        }
      }
      
      if (startTimeInput) {
        const parsedTime = parseTime(startTimeInput);
        console.log('Parsed start time input:', startTimeInput, '-> Parsed:', parsedTime);
        if (parsedTime !== null) {
          startTime = parsedTime;
          console.log('Parsed start time:', startTime);
        } else {
          // Only block save if it clearly looks like a time format attempt (contains digits and colons)
          // Allow random text to be ignored
          if (/^\d+[:]\d+/.test(startTimeInput) || /^\d+$/.test(startTimeInput)) {
            console.warn('Invalid start time format:', startTimeInput);
            showToast('Invalid start time format (use seconds like "30" or time like "0:30")');
            return;
          }
          // If it doesn't look like a time format, just ignore it and continue
          console.log('Ignoring non-time input in startTime field:', startTimeInput);
        }
      }
      
      console.log('Creating newItem with:', { text, song, artist, youtube, startTime });
      
      const newItem = {
        t: text || song,
        s: song,
        a: artist
      };
      
      // Add YouTube properties if provided
      if (youtube) {
        newItem.youtube = youtube;
        console.log('Added youtube property:', youtube);
      }
      if (startTime !== null && startTime !== undefined) {
        newItem.startTime = startTime;
        console.log('Added startTime property:', startTime);
      }

      const pending = window.BlingusKaraoke?.getPending?.();
      if (pending?.localKaraoke) {
        newItem.localKaraoke = pending.localKaraoke;
        if (!newItem.youtube) newItem.youtube = pending.youtube || pending.localKaraoke;
      } else if (currentEditingItem?.localKaraoke) {
        newItem.localKaraoke = currentEditingItem.localKaraoke;
        if (!newItem.youtube) newItem.youtube = currentEditingItem.youtube || currentEditingItem.localKaraoke;
      }
      
      console.log('Final newItem:', newItem);
      console.log('About to process save logic for section:', section, 'category:', category);

      // Removed: adult spell branching logic - all user items saved to regular section
      // const wasAdultSpell = section === 'spells' && currentEditingItem?.adult;
      // const isAdultSpell = section === 'spells' && editAdult && editAdult.checked;
      
      if (currentEditingIndex !== null && currentEditingIndex !== undefined && currentEditingIndex >= 0) {
        // Editing existing user item - simplified without adult/regular branching
        if (!userItems[section]) {
          userItems[section] = {};
        }
        if (!userItems[section][category]) {
          userItems[section][category] = [];
        }
        userItems[section][category][currentEditingIndex] = newItem;
        showToast('Item updated');
      } else if (currentEditingIndex === -1 && isDefaultItem) {
        // Editing a default item - hide original and add/update edited version
        const originalItem = currentEditingItem;
        const originalId = getItemId(section, originalItem);
        // Adult defaults live under adultSpells (deleteEditItem already does this)
        const deleteSection = (section === 'spells' && originalItem?.adult) ? 'adultSpells' : section;

        if (!deletedDefaults[deleteSection]) {
          deletedDefaults[deleteSection] = {};
        }
        if (!deletedDefaults[deleteSection][category]) {
          deletedDefaults[deleteSection][category] = [];
        }
        if (!deletedDefaults[deleteSection][category].includes(originalId)) {
          deletedDefaults[deleteSection][category].push(originalId);
        }

        if (!userItems[section]) {
          userItems[section] = {};
        }
        if (!userItems[section][category]) {
          userItems[section][category] = [];
        }
        // Prefer updating an existing override instead of stacking duplicates
        const existingIdx = userItems[section][category].findIndex((x) =>
          x && x.t === newItem.t && x.s === newItem.s && x.a === newItem.a
        );
        if (existingIdx >= 0) {
          userItems[section][category][existingIdx] = newItem;
          showToast('Item updated');
        } else {
          userItems[section][category].push(newItem);
          showToast('Default item edited (original hidden)');
        }
        saveDeletedDefaults(deletedDefaults);
      } else {
        // Adding new item (simplified)
        if (!userItems[section]) {
          userItems[section] = {};
        }
        if (!userItems[section][category]) {
          userItems[section][category] = [];
        }
        userItems[section][category].push(newItem);
        showToast('Item added');
      }
    }
    
    console.log('=== SAVE COMPLETE - About to persist ===');
    console.log('About to save userItems:', userItems);
    console.log('UserItems keys:', Object.keys(userItems));
    
    try {
      saveUserItems(userItems);
      console.log('✓ Successfully saved user items to localStorage');
      debugLog('Saved user items:', userItems);
      
      // Small delay to ensure save completes before closing modal
      setTimeout(() => {
        console.log('Closing modal and rendering...');
        closeEditModal();
        render();
        console.log('✓ Modal closed and render completed');
      }, 100);
    } catch (error) {
      console.error('✗ ERROR in saveEditItem:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      showToast('Error saving item: ' + error.message);
    }
  }
  
  function deleteEditItem() {
    const section = currentEditingSection;
    const category = currentEditingCategory;
    const isDefaultItem = currentEditingItem?._isDefaultItem;
    
    if (currentEditingIndex === -1 && isDefaultItem) {
      // Deleting a default item - add to deletedDefaults
      const itemId = getItemId(section, currentEditingItem._text || currentEditingItem._actionText || currentEditingItem);
      const deleteSection = (section === 'spells' && currentEditingItem?.adult) ? 'adultSpells' : section;
      
      if (!deletedDefaults[deleteSection]) {
        deletedDefaults[deleteSection] = {};
      }
      if (!deletedDefaults[deleteSection][category]) {
        deletedDefaults[deleteSection][category] = [];
      }
      if (!deletedDefaults[deleteSection][category].includes(itemId)) {
        deletedDefaults[deleteSection][category].push(itemId);
      }
      saveDeletedDefaults(deletedDefaults);
      showToast('Default item deleted');
      render();
      return;
    }
    
    if (currentEditingIndex === null || currentEditingIndex === undefined || currentEditingIndex < 0) {
      showToast('Cannot delete: Invalid item');
      return;
    }
    
    const isActions = section === 'actions' || section === 'criticalHits' || section === 'criticalFailures' || section === 'skillChecks';
    
    if (isActions) {
      if (userItems[section] && userItems[section][category]) {
        userItems[section][category].splice(currentEditingIndex, 1);
        if (userItems[section][category].length === 0) {
          delete userItems[section][category];
        }
      }
    } else {
      if (section === 'spells' && currentEditingItem?.adult) {
        if (userItems.adultSpells[category]) {
          userItems.adultSpells[category].splice(currentEditingIndex, 1);
          if (userItems.adultSpells[category].length === 0) {
            delete userItems.adultSpells[category];
          }
        }
      } else {
        if (userItems[section][category]) {
          userItems[section][category].splice(currentEditingIndex, 1);
          if (userItems[section][category].length === 0) {
            delete userItems[section][category];
          }
        }
      }
    }
    
    saveUserItems(userItems);
    debugLog('Saved user items after delete:', userItems);
    closeEditModal();
    showToast('Item deleted');
    render();
  }

  sectionSelect.addEventListener('change', () => { 
    const clamped = allowedCatalogSection(sectionSelect.value);
    if (clamped !== sectionSelect.value) sectionSelect.value = clamped;
    buildCategories(); 
    const section = sectionSelect.value;
    const isWorkflow = !!window.ActionWorkflow?.isWorkflowSection(section);
    const hideSearch = isWorkflow || section === 'character' || section === 'soundboard';
    // Hide search on Outcomes, Character, and Sounds
    const searchRow = document.getElementById('searchToolbarRow');
    if (searchRow) searchRow.style.display = hideSearch ? 'none' : '';
    const filtersRow = document.getElementById('filtersToolbarRow');
    if (filtersRow && hideSearch) filtersRow.style.display = 'none';
    // Ensure a category is selected after building categories
    setTimeout(() => {
      if (isWorkflow) {
        window.ActionWorkflow.applyTabPreset(section);
      } else if (categorySelect.options.length > 0 && !categorySelect.value) {
        categorySelect.selectedIndex = 0;
      }
      render();
    }, RENDER_DELAY_MS);
  });
  categorySelect.addEventListener('change', render);
  // Dark mode toggle
  const darkModeToggle = $('#darkModeToggle');
  function applyDarkMode(enabled) {
    if (enabled) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    localStorage.setItem(darkModeKey, enabled ? 'true' : 'false');
  }
  
  // Load dark mode preference
  const savedDarkMode = localStorage.getItem(darkModeKey) === 'true';
  if (darkModeToggle) {
    if (savedDarkMode) {
      darkModeToggle.checked = true;
      applyDarkMode(true);
    }
    darkModeToggle.addEventListener('change', (e) => {
      applyDarkMode(e.target.checked);
      localStorage.setItem(darkModeKey, e.target.checked ? 'true' : 'false');
      scheduleFileSave();
      // Re-render to update card backgrounds that use inline styles
      render();
    });
  } else if (savedDarkMode) {
    applyDarkMode(true);
  }
  if (searchInput) searchInput.addEventListener('input', render);
  if (clearBtn) clearBtn.addEventListener('click', () => { searchInput.value = ''; render(); });
  
  // Clear cache button - only show on web server
  const clearCacheBtn = $('#clearCacheBtn');
  if (clearCacheBtn && isOnServer) {
    clearCacheBtn.classList.remove('btn--cache');
    clearCacheBtn.addEventListener('click', () => {
      // Force a hard reload with cache-busting
      const url = new URL(window.location.href);
      url.searchParams.set('nocache', Date.now());
      // Also try to clear service worker cache if present
      if ('serviceWorker' in navigator && 'caches' in window) {
        caches.keys().then(names => {
          names.forEach(name => caches.delete(name));
        }).catch(() => {});
      }
      // Force reload
      window.location.href = url.toString();
    });
  }

  // Modal event listeners
  addEditBtn.addEventListener('click', () => {
    const section = sectionSelect.value;
    const category = categorySelect.value;
    if (section === 'actions' || section === 'criticalHits' || section === 'criticalFailures' || section === 'skillChecks') {
      openEditModal(section, category, null, null);
    } else {
      openEditModal(section, category, { t: '', s: '', a: '' }, null);
    }
  });

  if (correctSongBtn) {
    correctSongBtn.addEventListener('click', (e) => {
      e.preventDefault();
      correctSongCredits('song');
    });
  }
  if (correctArtistBtn) {
    correctArtistBtn.addEventListener('click', (e) => {
      e.preventDefault();
      correctSongCredits('artist');
    });
  }
  if (generateParodyBtn) {
    generateParodyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      generateParodyLyrics();
    });
  }
  if (refreshParodyBtn) {
    refreshParodyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      generateParodyLyrics();
    });
  }
  if (keepParodyBtn) {
    keepParodyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!(editText?.value || '').trim()) {
        showToast('Generate or type lyrics first');
        return;
      }
      saveEditItem();
    });
  }
  if (speakParodyBtn) {
    speakParodyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      speakGenerated(editText?.value || '', speakParodyBtn);
    });
  }
  if (editParodyBtn) {
    editParodyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (parodyAiReview) parodyAiReview.hidden = true;
      if (parodyAiStatus) {
        parodyAiStatus.hidden = false;
        parodyAiStatus.textContent = 'Edit the lyrics, then Save.';
      }
      editText?.focus();
    });
  }
  
  // Multiple ways to attach save button listener to ensure it works
  const saveBtnElement = document.getElementById('saveEditBtn');
  
  if (saveBtnElement) {
    console.log('Save button found, attaching listener');
    saveBtnElement.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      console.log('=== SAVE BUTTON CLICKED ===');
      console.log('Event:', e);
      console.log('Calling saveEditItem...');
      try {
        saveEditItem();
      } catch (err) {
        console.error('ERROR calling saveEditItem:', err);
        showToast('Error: ' + err.message);
      }
      return false;
    });
  } else {
    console.error('✗ saveEditBtn not found by getElementById!');
  }
  
  // Also use the $ selector version
  if (saveEditBtn) {
    console.log('saveEditBtn also found via $ selector');
    // Don't attach twice if it's the same element
    if (saveEditBtn !== saveBtnElement) {
      saveEditBtn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        console.log('Save button clicked (via $ selector)');
        saveEditItem();
        return false;
      });
    }
  } else {
    console.error('✗ saveEditBtn not found via $ selector either!');
  }
  
  // Use event delegation as ultimate fallback
  document.addEventListener('click', function(e) {
    if (e.target && (e.target.id === 'saveEditBtn' || e.target.closest('#saveEditBtn'))) {
      e.preventDefault();
      e.stopPropagation();
      console.log('Save button clicked (via document delegation)');
      saveEditItem();
      return false;
    }
  });
  
  // YouTube player modal event listeners
  if (youtubePlayerClose) {
    youtubePlayerClose.addEventListener('click', closeYouTubePlayer);
  }
  if (youtubePlayerCloseBtn) {
    youtubePlayerCloseBtn.addEventListener('click', closeYouTubePlayer);
  }
  if (youtubePlayerModal) {
    youtubePlayerModal.addEventListener('click', (e) => {
      if (e.target === youtubePlayerModal) {
        closeYouTubePlayer();
      }
    });
  }
  
  // Test YouTube playback button
  if (testYoutubeBtn) {
    testYoutubeBtn.addEventListener('click', () => {
      const youtubeInput = editYoutube.value.trim();
      const startTimeInput = editStartTime.value.trim();
      
      if (!youtubeInput) {
        showToast('Please enter a YouTube URL or video ID, or search for karaoke');
        return;
      }
      
      const videoId = parseYouTubeUrl(youtubeInput);
      if (!videoId) {
        showToast('Invalid YouTube URL format');
        return;
      }
      
      const startTime = startTimeInput ? parseTime(startTimeInput) : 0;
      const title = editSong.value.trim() || 'Karaoke Track';
      const pending = window.BlingusKaraoke?.getPending?.();
      const localId = pending?.localKaraoke || currentEditingItem?.localKaraoke || null;
      showYouTubePlayer(videoId, startTime || 0, title, localId);
    });
  }
  
  // Karaoke search — in-app search and download
  if (youtubeSearchBtn) {
    youtubeSearchBtn.addEventListener('click', () => {
      const song = editSong.value.trim();
      const artist = editArtist.value.trim();
      if (!song || !artist) {
        showToast('Enter song and artist first');
        return;
      }
      if (!window.BlingusKaraoke) {
        const searchUrl = findKaraokeVideo(song, artist);
        if (searchUrl) window.open(searchUrl, '_blank');
        return;
      }
      window.BlingusKaraoke.openSearch(song, artist, (pending, row) => {
        const videoId = pending.youtube || pending.localKaraoke;
        editYoutube.value = videoId || '';
        // Persist onto the in-memory edit item so Save still works if pending is cleared
        if (currentEditingItem && typeof currentEditingItem === 'object') {
          currentEditingItem.localKaraoke = pending.localKaraoke || videoId;
          currentEditingItem.youtube = videoId;
        }
        if (localKaraokeStatus) {
          localKaraokeStatus.style.display = 'block';
          localKaraokeStatus.textContent = '✅ Downloaded: ' + (row.title || pending.localKaraoke) + ' — click Save to keep';
        }
        if (youtubeSuggestionText && song && artist) {
          youtubeSuggestionText.textContent = 'Re-download or change karaoke for "' + song + '" by ' + artist;
        }
        showToast('Karaoke ready — save item to keep link');
      });
    });
  }
  
  cancelEditBtn.addEventListener('click', closeEditModal);
  deleteEditBtn.addEventListener('click', () => {
    if (confirm('Are you sure you want to delete this item?')) {
      deleteEditItem();
    }
  });
  modalClose.addEventListener('click', closeEditModal);
  editModal.addEventListener('click', (e) => {
    // Only close if clicking directly on the modal background (not on content or buttons)
    // Don't interfere with clicks on buttons or inputs inside the modal
    if (e.target === editModal && !e.target.closest('.modal__content')) {
      console.log('Clicked on modal background, closing modal');
      closeEditModal();
    }
  });
  
  // Generator modal functions
  function showGeneratorModal(title, text, generatorType = null) {
    generatorTitle.textContent = title;
    generatorText.textContent = text;
    generatorModal.classList.add('show');
    generatorModal.setAttribute('aria-hidden', 'false');

    // Store text and generator type for copy button
    generatorCopyBtn.dataset.textToCopy = text;
    generatorCopyBtn.dataset.generatorType = generatorType || '';
  }

  function closeGeneratorModal() {
    generatorModal.classList.remove('show');
    generatorModal.setAttribute('aria-hidden', 'true');
  }

  // --- Party target picker for insults / compliments / intros ---
  const generatorTargetModal = document.getElementById('generatorTargetModal');
  const generatorTargetTitle = document.getElementById('generatorTargetTitle');
  const generatorTargetHint = document.getElementById('generatorTargetHint');
  const generatorTargetParty = document.getElementById('generatorTargetParty');
  const generatorTargetName = document.getElementById('generatorTargetName');
  const generatorTargetRemember = document.getElementById('generatorTargetRemember');
  const generatorTargetGenerateBtn = document.getElementById('generatorTargetGenerateBtn');
  const generatorTargetCancelBtn = document.getElementById('generatorTargetCancelBtn');
  const generatorTargetClose = document.getElementById('generatorTargetClose');
  let pendingGeneratorKind = null;
  let selectedPartyName = '';

  const GENERATOR_TARGET_META = {
    insults: {
      title: '🗡️ Insult who?',
      hint: 'Pick a party member or type who you are roasting.',
      empty: 'No insults available',
      resultTitle: '🗡️ Insult',
      type: 'insults',
    },
    compliments: {
      title: '💬 Compliment who?',
      hint: 'Pick a party member or type who you are praising.',
      empty: 'No compliments available',
      resultTitle: '💬 Compliment',
      type: 'compliments',
    },
    introductions: {
      title: '🎭 Introduce who?',
      hint: 'Pick a party member (intros are written per character) or type a name to match.',
      empty: 'No introductions available',
      resultTitle: '🎭 Chaucer Introduction',
      type: 'introductions',
    },
  };

  function closeGeneratorTargetModal() {
    if (!generatorTargetModal) return;
    generatorTargetModal.classList.remove('show');
    generatorTargetModal.setAttribute('aria-hidden', 'true');
    pendingGeneratorKind = null;
    selectedPartyName = '';
  }

  function renderPartyTargetChips() {
    if (!generatorTargetParty) return;
    generatorTargetParty.innerHTML = '';
    const members = loadPartyMembers();
    if (!members.length) {
      const empty = document.createElement('span');
      empty.className = 'generator-target-hint';
      empty.textContent = 'No party members yet — type a name below.';
      generatorTargetParty.appendChild(empty);
      return;
    }
    members.forEach((name) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'generator-target-chip' + (selectedPartyName === name ? ' is-selected' : '');
      chip.setAttribute('role', 'option');
      chip.setAttribute('aria-selected', selectedPartyName === name ? 'true' : 'false');

      const label = document.createElement('span');
      label.textContent = name;
      chip.appendChild(label);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'generator-target-chip__remove';
      remove.title = 'Remove from party list';
      remove.setAttribute('aria-label', 'Remove ' + name);
      remove.textContent = '×';
      remove.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        removePartyMember(name);
        if (selectedPartyName === name) {
          selectedPartyName = '';
          if (generatorTargetName) generatorTargetName.value = '';
        }
        renderPartyTargetChips();
      });
      chip.appendChild(remove);

      chip.addEventListener('click', () => {
        selectedPartyName = name;
        if (generatorTargetName) generatorTargetName.value = name;
        renderPartyTargetChips();
        if (generatorTargetName) generatorTargetName.focus();
      });
      generatorTargetParty.appendChild(chip);
    });
  }

  function openGeneratorTargetPicker(kind) {
    const meta = GENERATOR_TARGET_META[kind];
    if (!meta || !generatorTargetModal) {
      showToast('Target picker unavailable');
      return;
    }
    const pool = getMergedGenerators(meta.type);
    if (!pool.length) {
      showToast(meta.empty);
      return;
    }
    pendingGeneratorKind = kind;
    selectedPartyName = '';
    if (generatorTargetTitle) generatorTargetTitle.textContent = meta.title;
    if (generatorTargetHint) generatorTargetHint.textContent = meta.hint;
    if (generatorTargetName) generatorTargetName.value = '';
    if (generatorTargetRemember) generatorTargetRemember.checked = true;
    renderPartyTargetChips();
    generatorTargetModal.classList.add('show');
    generatorTargetModal.setAttribute('aria-hidden', 'false');
    if (generatorTargetName) {
      setTimeout(() => generatorTargetName.focus(), 0);
    }
  }

  function runTargetedGenerator() {
    const kind = pendingGeneratorKind;
    const meta = GENERATOR_TARGET_META[kind];
    if (!meta) return;

    const typed = generatorTargetName ? generatorTargetName.value.trim() : '';
    const name = typed || selectedPartyName;
    if (!name) {
      showToast('Pick a party member or type a name');
      return;
    }

    if (generatorTargetRemember && generatorTargetRemember.checked) {
      addPartyMember(name);
    }

    const pool = getMergedGenerators(meta.type);
    if (!pool.length) {
      showToast(meta.empty);
      closeGeneratorTargetModal();
      return;
    }

    let text = null;
    if (kind === 'introductions') {
      text = pickIntroductionForName(name, pool);
      if (!text) {
        showToast('No introduction matches "' + name + '" — pick Brawn, Puck, Vadania, Bo, or Blingus, or add one in Manage Generators');
        return;
      }
    } else {
      const line = pool[Math.floor(Math.random() * pool.length)];
      text = formatDirectedLine(name, line);
    }

    closeGeneratorTargetModal();
    showGeneratorModal(meta.resultTitle + ' — ' + name, text, meta.type);
  }

  if (generatorTargetGenerateBtn) {
    generatorTargetGenerateBtn.addEventListener('click', runTargetedGenerator);
  }
  if (generatorTargetCancelBtn) {
    generatorTargetCancelBtn.addEventListener('click', closeGeneratorTargetModal);
  }
  if (generatorTargetClose) {
    generatorTargetClose.addEventListener('click', closeGeneratorTargetModal);
  }
  if (generatorTargetModal) {
    generatorTargetModal.addEventListener('click', (e) => {
      if (e.target === generatorTargetModal) closeGeneratorTargetModal();
    });
  }
  if (generatorTargetName) {
    generatorTargetName.addEventListener('input', () => {
      const typed = generatorTargetName.value.trim();
      const match = loadPartyMembers().find((m) => m.toLowerCase() === typed.toLowerCase());
      selectedPartyName = match || '';
      renderPartyTargetChips();
    });
    generatorTargetName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runTargetedGenerator();
      }
    });
  }

  // Random-line modal event listeners (still used by legacy "Feeling Chaotic")
  generatorCopyBtn.addEventListener('click', () => {
    const text = generatorCopyBtn.dataset.textToCopy;
    const generatorType = generatorCopyBtn.dataset.generatorType;
    if (text) {
      // Track generators in history with section='generators' and category=generatorType
      if (generatorType) {
        copyToClipboard(text, 'generators', generatorType);
      } else {
        copyToClipboard(text);
      }
      showToast('Copied to clipboard!');
    }
  });

  generatorCloseBtn.addEventListener('click', closeGeneratorModal);
  generatorModalClose.addEventListener('click', closeGeneratorModal);
  generatorModal.addEventListener('click', (e) => {
    if (e.target === generatorModal) {
      closeGeneratorModal();
    }
  });

  // Export/Import functionality - attach to existing buttons in HTML
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      // Export COMPLETE dataset including all defaults and user customizations
      // Use getAllUserData() to ensure consistency and include all fields (including YouTube settings)
      const data = getAllUserData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `blingus-bardbook-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Data exported!');
    });
  }

  const importBtn = document.getElementById('importBtn');
  if (importBtn) {
    importBtn.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target.result);
          if (confirm('This will overwrite your current data. Continue?')) {
            // Import all data types (backward compatible - only import if present)
            let importedCount = 0;
            const importedCategories = [];
            
            // Note: Default items (spells, bardic, etc.) are in the code and don't need importing
            // But we check for them in case someone wants to verify the export is complete
            
            if (data.userItems !== undefined) {
              localStorage.setItem(userItemsKey, JSON.stringify(data.userItems));
              importedCount++;
              importedCategories.push('user items');
              debugLog('Imported userItems:', data.userItems);
              // Log YouTube settings specifically for debugging
              const youtubeItems = [];
              Object.keys(data.userItems).forEach(section => {
                if (data.userItems[section]) {
                  Object.keys(data.userItems[section]).forEach(category => {
                    if (Array.isArray(data.userItems[section][category])) {
                      data.userItems[section][category].forEach(item => {
                        if (item.youtube || item.localKaraoke || item.startTime !== undefined) {
                          youtubeItems.push({ section, category, item });
                        }
                      });
                    }
                  });
                }
              });
              if (youtubeItems.length > 0) {
                console.log('Found YouTube settings in import:', youtubeItems.length, 'items with YouTube data');
                debugLog('YouTube items:', youtubeItems);
                importedCategories.push(`${youtubeItems.length} items with karaoke settings (YouTube/local)`);
              } else {
                console.log('No YouTube settings found in imported userItems');
              }
            }
            if (data.deletedDefaults !== undefined) {
              localStorage.setItem(deletedDefaultsKey, JSON.stringify(data.deletedDefaults));
              importedCount++;
              importedCategories.push('deleted defaults');
            }
            if (data.history !== undefined) {
              localStorage.setItem(historyKey, JSON.stringify(data.history));
              importedCount++;
              importedCategories.push('history');
            }
            if (data.generators !== undefined) {
              // Ensure generators structure is correct - normalize the data
              let generators = data.generators;
              
              // Handle different possible structures
              if (typeof generators === 'object' && generators !== null) {
                // If it's already the correct structure
                generators = {
                  battleCries: Array.isArray(generators.battleCries) ? generators.battleCries : [],
                  insults: Array.isArray(generators.insults) ? generators.insults : [],
                  compliments: Array.isArray(generators.compliments) ? generators.compliments : []
                };
              } else {
                // Fallback to empty structure
                generators = { battleCries: [], insults: [], compliments: [] };
              }
              
              localStorage.setItem(generatorsKey, JSON.stringify(generators));
              importedCount++;
              importedCategories.push('generators');
              debugLog('Imported generators:', generators);
            }
            if (data.editedGeneratorDefaults !== undefined) {
              localStorage.setItem(editedDefaultsKey, JSON.stringify(data.editedGeneratorDefaults));
              importedCount++;
              importedCategories.push('edited generator defaults');
            }
            if (data.deletedGeneratorDefaults !== undefined) {
              localStorage.setItem(deletedGeneratorDefaultsKey, JSON.stringify(data.deletedGeneratorDefaults));
              importedCount++;
              importedCategories.push('deleted generator defaults');
            }
            if (data.darkMode !== undefined) {
              localStorage.setItem(darkModeKey, data.darkMode ? 'true' : 'false');
              importedCount++;
              importedCategories.push('dark mode');
            }
            if (data.partyMembers !== undefined) {
              localStorage.setItem(partyMembersKey, JSON.stringify(data.partyMembers));
              importedCount++;
              importedCategories.push('party members');
            }
            if (data.workflowCatalog && window.WorkflowCatalog?.importState) {
              window.WorkflowCatalog.importState(data.workflowCatalog);
              importedCount++;
              importedCategories.push('lists');
            }
            if (applyLoadedCharacter(data)) {
              importedCount++;
              importedCategories.push('character');
            }
            if (applyLoadedPersonality(data)) {
              importedCount++;
              importedCategories.push('personality');
            }
            if (window.OutcomeGenerate?.importMood && (data.mood !== undefined || data.moodCustom !== undefined)) {
              window.OutcomeGenerate.importMood(data.mood, data.moodCustom);
              importedCount++;
              importedCategories.push('mood');
            } else if (data.mood !== undefined && window.OutcomeGenerate?.setMood) {
              window.OutcomeGenerate.setMood(data.mood);
              importedCount++;
              importedCategories.push('mood');
            }
            if (data.rating !== undefined && window.OutcomeGenerate?.setRating) {
              window.OutcomeGenerate.setRating(data.rating);
              importedCount++;
              importedCategories.push('rating');
            }
            if (data.humor !== undefined && window.OutcomeGenerate?.setHumor) {
              window.OutcomeGenerate.setHumor(data.humor);
              importedCount++;
              importedCategories.push('humor');
            }
            
            const message = importedCount > 0 
              ? `Imported ${importedCount} categories: ${importedCategories.join(', ')}. Reloading...`
              : 'No data found to import.';
            showToast(message);
            if (importedCount > 0) {
              setTimeout(() => location.reload(), AUTO_SAVE_DEBOUNCE_MS);
            }
          }
        } catch (error) {
          showToast('Import failed: Invalid file');
        }
      };
      reader.readAsText(file);
    });
    input.click();
    });
  }

  // History modal functions
  function showHistoryModal() {
    const history = loadHistory();
    clearElement(historyList);
    
    if (history.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.style.cssText = 'text-align: center; padding: 20px; opacity: 0.7;';
      emptyMsg.textContent = 'No recently used items yet. Copy some items to see them here!';
      historyList.appendChild(emptyMsg);
    } else {
      const isDark = document.body.classList.contains('dark-mode');
      history.forEach(entry => {
        const historyItem = document.createElement('button');
        historyItem.style.textAlign = 'left';
        historyItem.style.padding = '12px';
        historyItem.style.border = '1px solid var(--burnt)';
        historyItem.style.borderRadius = '6px';
        historyItem.style.cursor = 'pointer';
        historyItem.style.background = isDark ? '#3d3d5e' : 'white';
        historyItem.style.color = 'var(--ink)';
        historyItem.style.fontSize = '14px';
        historyItem.style.width = '100%';
        historyItem.style.transition = 'background 0.2s ease';
        historyItem.textContent = entry.text;
        historyItem.title = `Section: ${entry.section || 'N/A'}, Category: ${entry.category || 'N/A'}`;
        historyItem.addEventListener('click', () => {
          copyToClipboard(entry.text, entry.section, entry.category);
          showToast('Copied to clipboard!');
        });
        historyItem.addEventListener('mouseenter', () => {
          historyItem.style.background = isDark ? '#4d4d6e' : '#f0f0f0';
        });
        historyItem.addEventListener('mouseleave', () => {
          historyItem.style.background = isDark ? '#3d3d5e' : 'white';
        });
        historyList.appendChild(historyItem);
      });
    }
    
    historyModal.classList.add('show');
    historyModal.setAttribute('aria-hidden', 'false');
  }

  function closeHistoryModal() {
    historyModal.classList.remove('show');
    historyModal.setAttribute('aria-hidden', 'true');
  }

  // Attach listener to existing history button in HTML
  const historyBtn = document.getElementById('historyBtn');
  if (historyBtn) {
    historyBtn.addEventListener('click', showHistoryModal);
  }

  function openPersonalitySettings() {
    if (window.OutcomeGenerate?.openPersonalityModal) {
      window.OutcomeGenerate.openPersonalityModal();
    } else {
      showToast('Personality settings failed to load');
    }
  }

  const personalityBtn = document.getElementById('personalityBtn');
  if (personalityBtn) {
    personalityBtn.addEventListener('click', openPersonalitySettings);
  }
  const settingsPersonalityBtn = document.getElementById('settingsPersonalityBtn');
  if (settingsPersonalityBtn) {
    settingsPersonalityBtn.addEventListener('click', openPersonalitySettings);
  }

  const settingsModal = document.getElementById('settingsModal');
  const settingsBtn = document.getElementById('settingsBtn');
  function showSettingsModal() {
    if (!settingsModal) return;
    settingsModal.classList.add('show');
    settingsModal.setAttribute('aria-hidden', 'false');
  }
  function closeSettingsModal() {
    if (!settingsModal) return;
    settingsModal.classList.remove('show');
    settingsModal.setAttribute('aria-hidden', 'true');
  }
  if (settingsBtn) {
    settingsBtn.addEventListener('click', showSettingsModal);
  }
  document.getElementById('settingsModalClose')?.addEventListener('click', closeSettingsModal);
  document.getElementById('settingsCloseBtn')?.addEventListener('click', closeSettingsModal);
  if (settingsModal) {
    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) closeSettingsModal();
    });
  }

  // File storage button - attach to existing button in HTML
  const fileStorageBtn = document.getElementById('fileStorageBtn');
  
  // Function to setup file storage button UI (called after PHP check)
  function setupFileStorageButton() {
    if (!fileStorageBtn) return; // Safety check
    
    if (phpApiAvailable || isOnServer) {
      // On server: show server storage status with PHP indicator
      fileStorageBtn.textContent = '💾 PHP Server Storage';
      fileStorageBtn.className = 'btn btn--server';
      fileStorageBtn.title = 'Data is automatically saved to server using PHP API';
      fileStorageBtn.disabled = false;
      fileStorageBtn.addEventListener('click', async () => {
        try {
          await saveDataToServer();
          showToast('✓ Data saved to server');
        } catch (error) {
          const errorMsg = error.message || 'Unknown error';
          console.error('Save failed:', errorMsg);
          showToast(`✗ Failed to save: ${errorMsg}`);
        }
      });
      
      // Add server storage status indicator to footer
      const footer = $('.footer');
      if (footer) {
        const storageStatus = document.createElement('div');
        storageStatus.id = 'storageStatus';
        storageStatus.style.cssText = 'margin-top: 8px; font-size: 12px; color: var(--burnt); opacity: 0.8; display: flex; align-items: center; justify-content: center; gap: 6px; text-align: center;';
        const icon = document.createElement('span');
        icon.style.color = '#667eea';
        icon.textContent = '🔷';
        const strong = document.createElement('strong');
        strong.textContent = 'Server Storage Active:';
        const text = createTextNode(' Data saved to server via PHP API');
        storageStatus.appendChild(icon);
        storageStatus.appendChild(document.createTextNode(' '));
        storageStatus.appendChild(strong);
        storageStatus.appendChild(text);
        footer.appendChild(storageStatus);
      }
    } else {
      // Local: use File System Access API
      fileStorageBtn.textContent = fileSystemSupported ? '📁 Select Data Folder' : '📁 File Storage (N/A)';
      fileStorageBtn.title = fileSystemSupported 
        ? 'Select a folder to store data files (will create a "data" subdirectory)' 
        : 'File System Access API not supported. Requires Chrome/Edge/Brave (Chromium) and HTTPS or localhost. Firefox/Safari not supported.';
      fileStorageBtn.disabled = !fileSystemSupported;
      if (!fileSystemSupported) {
        fileStorageBtn.addEventListener('click', () => {
          const browserInfo = navigator.userAgent.includes('Firefox') ? 'Firefox' : 
                             navigator.userAgent.includes('Brave') ? 'Brave' :
                             navigator.userAgent.includes('Safari') && !navigator.userAgent.includes('Chrome') ? 'Safari' : 'Unknown';
          const protocol = window.location.protocol;
          
          let message = 'File System Access API not available. ';
          if (browserInfo === 'Firefox') {
            message += 'Firefox does not support this feature. Please use Chrome, Edge, or Brave.';
          } else if (protocol === 'http:' && !isLocalhost) {
            message += 'Requires HTTPS (or localhost). Your site is using HTTP.';
          } else {
            message += `Requires Chrome/Edge/Brave browser and HTTPS (or localhost). Detected: ${browserInfo}, Protocol: ${protocol}`;
          }
          showToast(message);
        });
      } else {
        fileStorageBtn.addEventListener('click', async () => {
          const success = await promptForDataDirectory();
          if (success) {
            // Save current data to file
            await saveDataToFile();
            showToast('✓ Data directory set and data saved');
          }
        });
      }
    }
  }

  // Set up button initially with default state (will be updated after PHP check)
  // Don't call setupFileStorageButton() here - wait for PHP check in initFileStorage()
  if (fileStorageBtn) {
    fileStorageBtn.textContent = fileSystemSupported ? '📁 Select Data Folder' : '📁 File Storage (N/A)';
    fileStorageBtn.disabled = !fileSystemSupported;
  }

  // Note: All buttons are now in HTML, no need to create or append them

  // History modal event listeners
  historyCloseBtn.addEventListener('click', closeHistoryModal);
  historyModalClose.addEventListener('click', closeHistoryModal);
  historyModal.addEventListener('click', (e) => {
    if (e.target === historyModal) {
      closeHistoryModal();
    }
  });

  // Generator Management event listeners
  if (manageGeneratorsBtn) {
    manageGeneratorsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        showGeneratorManageModal();
      } catch (error) {
        console.error('Error in showGeneratorManageModal:', error);
      }
    });
  } else {
    const btn = document.getElementById('manageGeneratorsBtn');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          showGeneratorManageModal();
        } catch (error) {
          console.error('Error in showGeneratorManageModal:', error);
        }
      });
    }
  }
  if (generatorManageCloseBtn) {
    generatorManageCloseBtn.addEventListener('click', closeGeneratorManageModal);
  }
  if (generatorManageClose) {
    generatorManageClose.addEventListener('click', closeGeneratorManageModal);
  }
  if (generatorManageModal) {
    generatorManageModal.addEventListener('click', (e) => {
      if (e.target === generatorManageModal) {
        closeGeneratorManageModal();
      }
    });
  }
  if (generatorTypeSelect) {
    generatorTypeSelect.addEventListener('change', refreshGeneratorsList);
  }
  if (addGeneratorBtn) {
    addGeneratorBtn.addEventListener('click', openGeneratorEditModal);
  }
  if (saveGeneratorBtn) {
    saveGeneratorBtn.addEventListener('click', saveGeneratorItem);
  }
  if (cancelGeneratorBtn) {
    cancelGeneratorBtn.addEventListener('click', closeGeneratorEditModal);
  }
  if (deleteGeneratorBtn) {
    deleteGeneratorBtn.addEventListener('click', deleteGeneratorItem);
  }
  if (generatorEditClose) {
    generatorEditClose.addEventListener('click', closeGeneratorEditModal);
  }
  if (generatorEditModal) {
    generatorEditModal.addEventListener('click', (e) => {
      if (e.target === generatorEditModal) {
        closeGeneratorEditModal();
      }
    });
  }

  // Keyboard navigation
  let selectedCardIndex = -1;
  document.addEventListener('keydown', (e) => {
    // Handle Escape key for modals
    if (e.key === 'Escape') {
      if (settingsModal?.classList.contains('show')) {
        closeSettingsModal();
        return;
      }
      if (editModal.classList.contains('show')) {
        closeEditModal();
        return;
      }
      if (generatorModal.classList.contains('show')) {
        closeGeneratorModal();
        return;
      }
      if (historyModal.classList.contains('show')) {
        closeHistoryModal();
        return;
      }
      if (generatorManageModal && generatorManageModal.classList.contains('show')) {
        closeGeneratorManageModal();
        return;
      }
      if (generatorEditModal && generatorEditModal.classList.contains('show')) {
        closeGeneratorEditModal();
        return;
      }
    }
    
    // Don't interfere with modal or input fields
    if ((editModal && editModal.classList.contains('show')) || 
        (generatorManageModal && generatorManageModal.classList.contains('show')) ||
        (generatorEditModal && generatorEditModal.classList.contains('show')) ||
        document.activeElement.tagName === 'INPUT' || 
        document.activeElement.tagName === 'TEXTAREA' ||
        document.activeElement.tagName === 'SELECT') {
      return;
    }

    const cards = Array.from(content.querySelectorAll('.card:not(.random-card):not(.history-card)'));
    
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedCardIndex = Math.min(selectedCardIndex + 1, cards.length - 1);
      if (cards[selectedCardIndex]) {
        cards[selectedCardIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
        cards[selectedCardIndex].focus();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedCardIndex = Math.max(selectedCardIndex - 1, 0);
      if (cards[selectedCardIndex]) {
        cards[selectedCardIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
        cards[selectedCardIndex].focus();
      }
    } else if (e.key === 'Enter' && selectedCardIndex >= 0 && cards[selectedCardIndex]) {
      e.preventDefault();
      cards[selectedCardIndex].click();
    }
  });

  // Initialize on page load
  debugLog('Initializing...');
  
  // Initialize file storage and load data
  (async function initializeFileStorage() {
    const initialized = await initFileStorage();
    if (initialized) {
      // Data was loaded from server into localStorage, now reload all JavaScript variables
      debugLog('Server data loaded, reloading JavaScript variables from localStorage...');
      userItems = loadUserItems();
      deletedDefaults = loadDeletedDefaults();
      migrateEnlargeReduceUserData();
      
      // Trigger a re-render to show loaded data
      setTimeout(() => {
        const section = sectionSelect.value;
        if (section === 'actions') {
          renderActions();
        } else if (section === 'criticalHits') {
          renderCriticalHits();
        } else if (section === 'criticalFailures') {
          renderCriticalFailures();
        } else {
          render();
        }
      }, 100);
    } else {
      // Not using server storage, try local file system
      try {
        const loaded = await loadDataFromFile();
        if (loaded) {
          // Reload data from localStorage (which was updated by loadDataFromFile)
          userItems = loadUserItems();
          deletedDefaults = loadDeletedDefaults();
          migrateEnlargeReduceUserData();
              // Trigger a re-render to show loaded data
          setTimeout(() => {
            render();
          }, 100);
        }
      } catch (error) {
        debugLog('Local file system load failed:', error);
      }
    }
  })();
  
  // Ensure section select has a value
  if (!sectionSelect.value && sectionSelect.options.length > 0) {
    sectionSelect.selectedIndex = 0;
    debugLog(`Initial section selected: ${sectionSelect.value}`);
  }
  
  try {
    buildCategories();
  } catch (error) {
    console.error('Error in buildCategories during init:', error);
  }
  
  // Ensure a category is selected
  if (categorySelect.options.length > 0 && !categorySelect.value) {
    categorySelect.selectedIndex = 0;
    debugLog(`Initial category selected: ${categorySelect.value}`);
  }
  debugLog('Initial render...');
  if (window.ActionWorkflow) {
    window.ActionWorkflow.init({
      onChange: () => {
        if (sectionSelect.value === 'character') return;
        render();
      }
    });
    if (window.ActionWorkflow.isWorkflowSection(sectionSelect.value)) {
      window.ActionWorkflow.showPanel(true);
      window.ActionWorkflow.applyTabPreset(sectionSelect.value);
    }
  }
  try {
    render();
  } catch (error) {
    console.error('Error in render during init:', error);
    clearElement(content);
    const errorCard = document.createElement('div');
    errorCard.className = 'card';
    errorCard.textContent = 'Error loading content. Please refresh the page.';
    content.appendChild(errorCard);
  }
  
  debugLog('Initialization complete');
})();
