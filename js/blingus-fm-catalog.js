/**
 * Blingus FM Catalog
 * Shows the Blingus FM track list in the Karaoke tab
 */
window.BlingusFMCatalog = (function () {
  'use strict';

  let catalogContainer = null;
  let catalogLoaded = false;

  function init() {
    // Check if we're on a Blingus site
    const isBlingus = document.body.classList.contains('book-blingus');
    if (!isBlingus) return;
    
    // Create UI if it doesn't exist
    if (!catalogContainer || !catalogContainer.parentNode) {
      createCatalogUI();
    }
    
    // Show only if on spells/karaoke section, hide otherwise
    const currentSection = document.getElementById('sectionSelect')?.value;
    if (currentSection === 'spells') {
      show();
    } else {
      hide();
    }
  }

  function createCatalogUI() {
    // Find the content area
    const content = document.getElementById('content');
    if (!content) return;
    
    // Create Blingus FM catalog container (initially hidden) as a sibling BEFORE #content
    catalogContainer = document.createElement('div');
    catalogContainer.id = 'blingusFMCatalog';
    catalogContainer.className = 'blingus-fm-catalog';
    catalogContainer.style.display = 'none'; // Start hidden, show() will reveal on spells tab
    catalogContainer.innerHTML = `
      <div class="blingus-fm-catalog__list" id="blingusFMCatalogList">
        <p class="blingus-fm-catalog__loading">Loading catalog...</p>
      </div>
    `;
    
    // Insert as sibling BEFORE #content so it won't be removed by clearElement(content)
    content.parentNode.insertBefore(catalogContainer, content);
    
    // Load and render tracks
    if (!catalogLoaded) {
      loadCatalog();
    }
  }

  async function loadCatalog() {
    if (catalogLoaded) return;
    
    try {
      const manifest = await window.BlingusFMPlayer.getManifest();
      renderCatalog(manifest);
      catalogLoaded = true;
    } catch (e) {
      console.error('Failed to load Blingus FM catalog:', e);
      const list = document.getElementById('blingusFMCatalogList');
      if (list) {
        list.innerHTML = '<p class="blingus-fm-catalog__error">Failed to load catalog. Check console for details.</p>';
      }
    }
  }

  function renderCatalog(tracks) {
    const list = document.getElementById('blingusFMCatalogList');
    if (!list) return;
    
    if (tracks.length === 0) {
      list.innerHTML = '<p class="blingus-fm-catalog__empty">No tracks available yet.</p>';
      return;
    }
    
    list.innerHTML = '';
    
    // Create track list container with grid layout
    const trackListContainer = document.createElement('div');
    trackListContainer.className = 'blingus-fm-catalog__grid';
    
    tracks.forEach(track => {
      const card = document.createElement('div');
      card.className = 'blingus-fm-catalog__track-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Play ${track.title}, track ${track.trackNumber}`);
      
      // Track number badge
      const trackNum = document.createElement('div');
      trackNum.className = 'blingus-fm-catalog__track-num';
      trackNum.textContent = track.trackNumber;
      
      // Title
      const title = document.createElement('div');
      title.className = 'blingus-fm-catalog__track-title';
      title.textContent = track.title;
      
      // Duration and backup singers badge
      const footer = document.createElement('div');
      footer.className = 'blingus-fm-catalog__track-footer';
      
      const duration = document.createElement('span');
      duration.className = 'blingus-fm-catalog__track-duration';
      duration.textContent = formatDuration(track.durationSec);
      footer.appendChild(duration);
      
      // Add backup singers badge if present
      if (track.instrumentalWithBackups) {
        const badge = document.createElement('span');
        badge.className = 'blingus-fm-catalog__backup-badge';
        badge.textContent = '🎵';
        badge.title = 'Has backup singers';
        footer.appendChild(badge);
      }
      
      card.appendChild(trackNum);
      card.appendChild(title);
      card.appendChild(footer);
      
      // Click handler
      const openPlayer = () => {
        window.BlingusFMPlayer.openPlayer(track);
      };
      card.addEventListener('click', openPlayer);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPlayer();
        }
      });
      
      trackListContainer.appendChild(card);
    });
    
    // Wrap in collapsible section if CollapsibleSections is available
    if (window.CollapsibleSections) {
      const collapsibleSection = window.CollapsibleSections.create(
        'blingus-fm-tracks',
        '🎤 Blingus FM Original Tracks',
        trackListContainer
      );
      list.appendChild(collapsibleSection);
    } else {
      // Fallback: just append without collapsible wrapper
      list.appendChild(trackListContainer);
    }
  }

  function formatDuration(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function show() {
    // Ensure UI exists (idempotent)
    if (!catalogContainer || !catalogContainer.parentNode) {
      init();
    }
    
    if (catalogContainer) {
      catalogContainer.style.display = 'block';
    }
  }

  function hide() {
    if (catalogContainer) {
      catalogContainer.style.display = 'none';
    }
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    show,
    hide,
    reload: loadCatalog,
  };
})();
