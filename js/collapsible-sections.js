/**
 * Collapsible Sections
 * Provides collapse/expand functionality for grouped content sections
 */
(function() {
  'use strict';

  const STORAGE_KEY_PREFIX = 'collapsedSections_';
  
  /**
   * Get the current character lock for localStorage keys
   */
  function getCharacterLock() {
    return window.$lock || 'blingus';
  }
  
  /**
   * Load collapsed state from localStorage
   */
  function loadCollapsedState(sectionId) {
    const key = `${STORAGE_KEY_PREFIX}${getCharacterLock()}`;
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const state = JSON.parse(stored);
        return state[sectionId] === true;
      }
    } catch (e) {
      console.warn('Failed to load collapsed state:', e);
    }
    return false; // Default: expanded
  }
  
  /**
   * Save collapsed state to localStorage
   */
  function saveCollapsedState(sectionId, isCollapsed) {
    const key = `${STORAGE_KEY_PREFIX}${getCharacterLock()}`;
    try {
      const stored = localStorage.getItem(key);
      const state = stored ? JSON.parse(stored) : {};
      state[sectionId] = isCollapsed;
      localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save collapsed state:', e);
    }
  }
  
  /**
   * Create a collapsible section wrapper
   * @param {string} sectionId - Unique ID for this section
   * @param {string} headerText - Text to display in the header
   * @param {HTMLElement} contentElement - The content to make collapsible
   * @returns {HTMLElement} The wrapper element
   */
  function createCollapsibleSection(sectionId, headerText, contentElement) {
    const wrapper = document.createElement('div');
    wrapper.className = 'collapsible-section';
    wrapper.dataset.sectionId = sectionId;
    
    const header = document.createElement('button');
    header.className = 'collapsible-section__header';
    header.type = 'button';
    header.setAttribute('aria-expanded', 'true');
    
    const chevron = document.createElement('span');
    chevron.className = 'collapsible-section__chevron';
    chevron.textContent = '▼';
    chevron.setAttribute('aria-hidden', 'true');
    
    const title = document.createElement('span');
    title.className = 'collapsible-section__title';
    title.textContent = headerText;
    
    header.appendChild(chevron);
    header.appendChild(title);
    
    const content = document.createElement('div');
    content.className = 'collapsible-section__content';
    content.appendChild(contentElement);
    
    wrapper.appendChild(header);
    wrapper.appendChild(content);
    
    // Load saved state
    const isCollapsed = loadCollapsedState(sectionId);
    if (isCollapsed) {
      toggleSection(wrapper, false);
    }
    
    // Toggle handler
    header.addEventListener('click', () => {
      const currentlyExpanded = header.getAttribute('aria-expanded') === 'true';
      toggleSection(wrapper, !currentlyExpanded);
      saveCollapsedState(sectionId, currentlyExpanded); // Save opposite of current
    });
    
    return wrapper;
  }
  
  /**
   * Toggle a section's collapsed state
   */
  function toggleSection(wrapper, expand) {
    const header = wrapper.querySelector('.collapsible-section__header');
    const content = wrapper.querySelector('.collapsible-section__content');
    const chevron = wrapper.querySelector('.collapsible-section__chevron');
    
    if (expand) {
      header.setAttribute('aria-expanded', 'true');
      content.style.display = '';
      chevron.textContent = '▼';
      wrapper.classList.remove('collapsible-section--collapsed');
    } else {
      header.setAttribute('aria-expanded', 'false');
      content.style.display = 'none';
      chevron.textContent = '►';
      wrapper.classList.add('collapsible-section--collapsed');
    }
  }
  
  /**
   * Create collapse all / expand all controls
   * @param {string} containerId - ID of container to scope the controls to
   * @returns {HTMLElement} The controls element
   */
  function createCollapseAllControls(containerId) {
    const controls = document.createElement('div');
    controls.className = 'collapse-all-controls';
    
    const collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className = 'btn btn--small collapse-all-controls__btn';
    collapseBtn.textContent = 'Collapse All';
    
    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'btn btn--small collapse-all-controls__btn';
    expandBtn.textContent = 'Expand All';
    
    collapseBtn.addEventListener('click', () => {
      const container = document.getElementById(containerId) || document;
      const sections = container.querySelectorAll('.collapsible-section');
      sections.forEach(section => {
        toggleSection(section, false);
        const sectionId = section.dataset.sectionId;
        if (sectionId) {
          saveCollapsedState(sectionId, true);
        }
      });
    });
    
    expandBtn.addEventListener('click', () => {
      const container = document.getElementById(containerId) || document;
      const sections = container.querySelectorAll('.collapsible-section');
      sections.forEach(section => {
        toggleSection(section, true);
        const sectionId = section.dataset.sectionId;
        if (sectionId) {
          saveCollapsedState(sectionId, false);
        }
      });
    });
    
    controls.appendChild(collapseBtn);
    controls.appendChild(expandBtn);
    
    return controls;
  }
  
  /**
   * Restore collapsed states after a render (for sections already in DOM)
   */
  function restoreCollapsedStates() {
    document.querySelectorAll('.collapsible-section').forEach(wrapper => {
      const sectionId = wrapper.dataset.sectionId;
      if (sectionId) {
        const isCollapsed = loadCollapsedState(sectionId);
        toggleSection(wrapper, !isCollapsed);
      }
    });
  }
  
  // Export to window
  window.CollapsibleSections = {
    create: createCollapsibleSection,
    createControls: createCollapseAllControls,
    restoreStates: restoreCollapsedStates,
    toggle: toggleSection
  };
})();
