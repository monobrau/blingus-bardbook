# Blingus FM Catalog Visibility Testing

## Changes in PR #10

### Part 1: Responsive Grid Layout
- Converted single-column list to CSS Grid responsive layout
- Desktop (1280px): ~3-4 cards across
- Tablet (768px): ~2 cards across
- Mobile (390px): 1 card, full width
- Compact cards with track number badge, title, duration, backup singers badge (🎵)

### Part 2: Tab Visibility Fix
- Catalog now shows **ONLY** on Karaoke tab
- Hidden on all other tabs: Bardic, Outcomes, Character, Sound Board, History, News, Settings
- Works on initial load, after render(), and on tab switch

## Testing Instructions

### Prerequisites
- Access to live Blingus site (monobrau.dev or local PHP environment)
- Test on branch: `cursor/blingus-fm-grid-layout-afd3`

### Desktop Testing (1280px)

#### Test 1: Karaoke Tab - Grid Layout
1. Navigate to `?character=blingus`
2. Click **Karaoke** tab
3. **VERIFY:**
   - ✅ Blingus FM catalog is **VISIBLE**
   - ✅ Grid layout with ~3-4 cards across
   - ✅ 12 track cards displayed
   - ✅ Each card shows: track number (top-right), title, duration
   - ✅ 5 cards have backup singers badge (🎵): tracks 26, 28, 30, 70, 93
   - ✅ Hover effect works (card lifts, accent border)
   - ✅ Cards are clickable

**Screenshot: `desktop-1280-karaoke-grid.png`**

#### Test 2: Character Tab - Catalog Hidden
1. Click **Character** tab
2. **VERIFY:**
   - ✅ Blingus FM catalog is **HIDDEN** (not visible anywhere)
   - ✅ Character tab content displays normally

**Screenshot: `desktop-1280-character-no-catalog.png`**

#### Test 3: All Other Tabs
Test each tab and verify catalog is **HIDDEN**:
- Bardic (outcomes)
- Sound Board (soundboard)
- History (history)
- News (news)
- Settings (settings)

#### Test 4: Tab Switching
1. Start on Character tab
2. Switch to Karaoke → catalog appears
3. Switch to Sound Board → catalog disappears
4. Switch back to Karaoke → catalog reappears
5. **VERIFY:** Smooth show/hide transitions

### Tablet Testing (768px)

#### Test 5: Karaoke Tab - Tablet Grid
1. Resize viewport to 768px × 1024px
2. Click **Karaoke** tab
3. **VERIFY:**
   - ✅ Grid layout with ~2 cards across
   - ✅ All 12 cards visible
   - ✅ Backup badges present

**Screenshot: `tablet-768-karaoke-grid.png`**

#### Test 6: Character Tab - Tablet
1. Click **Character** tab
2. **VERIFY:**
   - ✅ Catalog hidden

### Mobile Testing (390px)

#### Test 7: Karaoke Tab - Mobile Stack
1. Resize viewport to 390px × 844px
2. Click **Karaoke** tab
3. **VERIFY:**
   - ✅ Single column layout (1 card full width)
   - ✅ All 12 cards stacked vertically
   - ✅ Cards remain clickable
   - ✅ Backup badges visible

**Screenshot: `mobile-390-karaoke-grid.png`**

#### Test 8: Character Tab - Mobile
1. Click **Character** tab
2. **VERIFY:**
   - ✅ Catalog hidden

**Screenshot: `mobile-390-character-no-catalog.png`**

### Edge Cases

#### Test 9: Initial Load with Non-Karaoke Tab Saved
1. Navigate to Blingus site on Character tab
2. Refresh page
3. **VERIFY:**
   - ✅ Character tab is active
   - ✅ Catalog is hidden (not briefly visible)

#### Test 10: After render() Call
1. Navigate to Karaoke tab
2. Trigger a render (e.g., switch characters, collapse/expand sections)
3. **VERIFY:**
   - ✅ Catalog remains visible on Karaoke
   - ✅ Collapsible section state is preserved

#### Test 11: Keyboard Navigation
1. On Karaoke tab, use Tab key to focus cards
2. Press Enter or Space on a focused card
3. **VERIFY:**
   - ✅ Player opens
   - ✅ Focus outline visible

### Non-Blingus Characters

#### Test 12: Puck/Vadania/Brawn
1. Navigate to `?character=puck`
2. Check all tabs
3. **VERIFY:**
   - ✅ Catalog is **NEVER** visible (Blingus-only feature)

## Implementation Details

### Files Changed
1. **js/tab-navigation.js**
   - Added catalog show/hide in `switchToSection()`
   - Shows on `section === 'spells'`, hides otherwise

2. **js/blingus-fm-catalog.js**
   - Updated `init()` to hide on non-spells tabs
   - Ensures correct initial state

3. **script.js**
   - Removed redundant show/hide logic
   - Now centrally managed by tab-navigation.js

### CSS Grid Breakpoints
```css
/* Desktop (>768px) */
.blingus-fm-catalog__grid {
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

/* Tablet (≤768px) */
@media (max-width: 768px) {
  .blingus-fm-catalog__grid {
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 12px;
  }
}

/* Mobile (≤480px) */
@media (max-width: 480px) {
  .blingus-fm-catalog__grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}
```

## Expected Behavior Summary

| Tab | Catalog Visible? |
|-----|------------------|
| Bardic | ❌ Hidden |
| **Karaoke** | **✅ VISIBLE** |
| Character | ❌ Hidden |
| Sound Board | ❌ Hidden |
| History | ❌ Hidden |
| News | ❌ Hidden |
| Settings | ❌ Hidden |

## Grid Layout Summary

| Viewport | Expected Columns | Card Width |
|----------|------------------|------------|
| 1280px+ | 3-4 cards | ~280-320px each |
| 768px | 2 cards | ~364px each |
| 390px | 1 card | Full width |

## Backup Singers Badges

Tracks with 🎵 badge (5 total):
- Track 26: Times Two to Fire
- Track 28: Treasure Haul
- Track 30: Simon Phoenix, Paladin
- Track 70: Billy
- Track 93: Come On Arty

---

**Testing completed by:** _________________

**Date:** _________________

**All tests passed:** ☐ Yes  ☐ No (see notes below)

**Notes:**
