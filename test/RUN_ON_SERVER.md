# PHP Test Instructions

**Note**: PHP is not available in the Cloud Agent VM. The test must be run on your server where PHP is installed.

## Run Commands

```bash
# Check syntax
php -l api/lore-sampler.php
php -l api/generate-outcome.php

# Run tests
php test/lore-sampler-test.php
```

## Expected Results

All tests should pass with exit code 0:

1. ✅ No fatal error when including generate-outcome.php (no redeclaration)
2. ✅ Strong trigger in name field: 'a legend of history'
3. ✅ Strong trigger in intent field: 'A legend of history'
4. ✅ Named figure 'Sal Fenrock' recognized
5. ✅ Fuzzy match 'Yeff' → 'Yeff Silvervein'
6. ✅ Party history guarantee on toast
7. ✅ Hit outcome excludes legends
8. ✅ False positives blocked: salt, salad, Salvation
9. ✅ 'blacksmith' does not match Iowa Smith
10. ✅ 'the party' does not match Arty
11. ✅ Bare synonyms return NULL: "history of", "back in a second", "story of our lunch"
12. ✅ 'iowa' alone does not match (stoplist)
13. ✅ 'Iowa Smith' full name matches
14. ✅ Weak trigger: 'the old days'
15. ✅ PG-13: zero raunch across 200 trials
16. ✅ Plain storytime: 10-40% legend rate over 400 trials
17. ✅ Radio hooks on studio: at least 1 in 40 trials
18. ✅ 'Angus' does not trigger party-specific note

## What Was Fixed

### Issue 1: FATAL - function redeclaration ❌→✅
- **Problem**: generate-outcome.php had orphaned sampler functions after the require
- **Fix**: Deleted lines 59-349 containing all duplicate functions
- **Test**: `php -l` check verifies no syntax errors

### Issue 2: UI chip missing ❌→✅
- **Problem**: No 'A legend of history' chip in Outcomes UI
- **Fix**: Added chip to storytime, eulogy, songOfRest in js/action-workflow.js
- **Result**: Chip sends value that triggers strong legend + instruction

### Issue 3: Bare synonyms triggered ❌→✅
- **Problem**: 'history', 'back in', 'story of' matched in compound phrases
- **Fix**: Removed bare phrases, kept multiword: 'ancient history', 'the old days', 'tales of old'
- **Test**: "history of the tavern bill" → NULL (not weak)

### Issue 4: 'iowa' matched Iowa Smith ❌→✅
- **Problem**: Unique-first-name check ran before special case
- **Fix**: Added 'iowa' to stoplist
- **Test**: 'iowa' → NULL, 'Iowa Smith' → matches

### Issue 5: Radio hooks 0/40 ❌→✅
- **Problem**: Party event + 5 table-real filled all 6 slots
- **Fix**: Reduce table-real to 4 when `$sceneTriggersRadio` is true
- **Test**: At least 1 radio hook in 40 studio storytimes

### Issue 6: Weak assertions ❌→✅
- **Problem**: Tests didn't assert strongly enough
- **Fix**: 
  - PG-13: zero raunch across 200 trials
  - Plain storytime: 10-40% rate over 400 trials
  - History phrases: assert NULL not just "not strong"
  - Radio: assert >0 over 40 trials

## Files Changed

- `api/generate-outcome.php` - removed 291 lines of orphaned functions
- `api/lore-sampler.php` - fixed synonyms, stoplist, radio slot logic
- `js/action-workflow.js` - added 'A legend of history' chips
- `test/lore-sampler-test.php` - comprehensive 17-test suite

## Verification Checklist

- [ ] `php -l api/lore-sampler.php` → No syntax errors
- [ ] `php -l api/generate-outcome.php` → No syntax errors
- [ ] `php test/lore-sampler-test.php` → Exit 0, all tests pass
- [ ] Paste actual output into PR #11 body
- [ ] Test live API call: storytime + Desert + name="a legend of history" → generates legend
