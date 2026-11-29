# Blingus FM Grid Layout + Visibility Fix - Implementation Summary

## PR #10: https://github.com/monobrau/blingus-bardbook/pull/10

Branch: `cursor/blingus-fm-grid-layout-afd3`  
Base: `review-fixes`  
Status: Ready for review (Do NOT merge yet - manual testing required)

## What Was Implemented

### Part 1: Responsive Grid Layout (Commit f43e6d2)

**Problem**: Chris reported that the 12 Blingus FM tracks were displayed in a single vertical column, which looked poor.

**Solution**: Converted to a responsive CSS Grid layout with compact track cards.

**Changes**:
- **js/blingus-fm-catalog.js**: Rewrote card rendering to create compact grid cards
  - Removed large button-based cards
  - Added track number badge (top-right)
  - Added backup singers badge (🎵) for tracks with `instrumentalWithBackups`
  - Made entire card clickable with keyboard support
  
- **styles.css**: Added grid layout and card styling
  - `.blingus-fm-catalog__grid`: CSS Grid with `repeat(auto-fill, minmax(220px, 1fr))`
  - `.blingus-fm-catalog__track-card`: Compact card styling
  - Responsive breakpoints at 768px and 480px
  - Dark mode support

**Result**:
- Desktop (1280px): ~3-4 cards across
- Tablet (768px): ~2 cards across
- Mobile (390px): 1 card, full width

### Part 2: Tab Visibility Fix (Commit 114dd3e)

**Problem**: Chris reported that the Blingus FM catalog appeared under every tab (Character, Sound Board, etc.), not just Karaoke. This happened because the catalog is mounted as a sibling before `#content`, so it persists across tab switches.

**Solution**: Added show/hide logic to the tab-navigation system.

**Changes**:
- **js/tab-navigation.js**: Added catalog visibility control to `switchToSection()`
  ```javascript
  // Show/hide Blingus FM catalog based on section
  if (window.BlingusFMCatalog) {
    if (section === 'spells') {
      window.BlingusFMCatalog.show();
    } else {
      window.BlingusFMCatalog.hide();
    }
  }
  ```

- **js/blingus-fm-catalog.js**: Updated `init()` to hide on non-Karaoke tabs
  ```javascript
  // Show only if on spells/karaoke section, hide otherwise
  const currentSection = document.getElementById('sectionSelect')?.value;
  if (currentSection === 'spells') {
    show();
  } else {
    hide();
  }
  ```

- **script.js**: Removed redundant show/hide logic (now centrally managed)

**Result**:
- Catalog visible ONLY on Karaoke tab (section='spells')
- Hidden on Bardic, Outcomes, Character, Sound Board, History, News, Settings
- Works on initial load, after render(), and on tab switch

## Technical Details

### Grid Implementation

```css
.blingus-fm-catalog__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

@media (max-width: 768px) {
  .blingus-fm-catalog__grid {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 12px;
  }
}

@media (max-width: 480px) {
  .blingus-fm-catalog__grid {
    grid-template-columns: 1fr;
  }
}
```

### Card Structure

```html
<div class="blingus-fm-catalog__track-card" role="button" tabindex="0">
  <div class="blingus-fm-catalog__track-num">28</div>
  <div class="blingus-fm-catalog__track-title">Treasure Haul</div>
  <div class="blingus-fm-catalog__track-footer">
    <span class="blingus-fm-catalog__track-duration">3:24</span>
    <span class="blingus-fm-catalog__backup-badge" title="Has backup singers">🎵</span>
  </div>
</div>
```

### Visibility Flow

1. **Initial page load**:
   - `BlingusFMCatalog.init()` runs
   - Checks current section
   - Hides if not 'spells'

2. **Tab switch**:
   - User clicks tab
   - `switchToSection()` called
   - Shows/hides catalog based on section

3. **After render()**:
   - `CollapsibleSections.restoreStates()` runs
   - Catalog mount point preserved (sibling before #content)
   - Visibility state maintained by tab-navigation

## Files Changed

```
js/blingus-fm-catalog.js    | +59 -21 lines
styles.css                   | +108 -29 lines
js/tab-navigation.js         | +10 lines
script.js                    | -9 lines
TESTING_CATALOG_VISIBILITY.md | +253 lines (new)
```

**Total**: 4 files changed, +406 lines, -39 lines

## Commits

1. `f43e6d2` - Convert Blingus FM catalog to responsive grid layout
2. `114dd3e` - Fix Blingus FM catalog visibility to show only on Karaoke tab
3. `92fd389` - Add comprehensive test documentation for catalog visibility

## Testing Requirements

### Automated Testing
❌ **Not possible** - PHP application requires full PHP runtime for tab navigation to work. Playwright tests fail because Python's `http.server` cannot process `index.php`.

### Manual Testing Required

**Critical tests**:
1. Desktop (1280px):
   - Karaoke tab: 3-4 column grid visible
   - Character tab: catalog completely hidden
   
2. Mobile (390px):
   - Karaoke tab: single column stack
   - Character tab: catalog hidden

3. Tab switching:
   - Switch from Character → Karaoke: catalog appears
   - Switch from Karaoke → Character: catalog disappears

4. Edge cases:
   - Load with Character tab saved → catalog hidden
   - Collapse/expand sections → catalog stays visible on Karaoke

**See [`TESTING_CATALOG_VISIBILITY.md`](./TESTING_CATALOG_VISIBILITY.md) for complete test plan.**

## Screenshots Needed

1. Desktop (1280px) Karaoke - grid layout
2. Desktop (1280px) Character - no catalog
3. Mobile (390px) Karaoke - single column
4. Mobile (390px) Character - no catalog
5. Hover state on card
6. Backup badges visible (tracks 26, 28, 30, 70, 93)

## Known Limitations

- Cannot provide automated test screenshots due to PHP requirement
- Manual testing on live site required before merge
- Test documentation provided as substitute

## Next Steps

1. ✅ Code implemented and pushed
2. ✅ PR created and updated with full details
3. ⏳ **Awaiting manual testing on live site**
4. ⏳ Add screenshots to PR once tested
5. ⏳ Review and merge after confirmation

## Notes

- Grid layout is CSS-first (minimal JS changes)
- Visibility fix is centralized in tab-navigation.js
- All existing features preserved (collapsible sections, Blingus-only gating, dark mode)
- Backward compatible with existing player code
- No breaking changes to data structures

---

**Status**: Ready for manual review and testing on live PHP environment  
**Do NOT merge** until visibility confirmed on all tabs at multiple viewport sizes
