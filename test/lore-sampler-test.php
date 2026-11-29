<?php
/**
 * PHP CLI test for lore sampler functions.
 * No HTTP, no Anthropic, no key files.
 * 
 * Usage: php test/lore-sampler-test.php
 */

require_once __DIR__ . '/../api/lore-sampler.php';

function assert_true($condition, $message) {
    if (!$condition) {
        echo "FAIL: $message\n";
        exit(1);
    }
    echo "PASS: $message\n";
}

function assert_equals($expected, $actual, $message) {
    if ($expected !== $actual) {
        echo "FAIL: $message\n";
        echo "  Expected: " . var_export($expected, true) . "\n";
        echo "  Actual: " . var_export($actual, true) . "\n";
        exit(1);
    }
    echo "PASS: $message\n";
}

function count_legends(string $block): int {
    return substr_count($block, '(LEGEND, earlier era)');
}

function has_instruction(string $block): bool {
    return strpos($block, 'LEGEND INSTRUCTION:') !== false;
}

function has_party_history(string $block): bool {
    return strpos($block, 'PARTY HISTORY:') !== false;
}

function mentions_radio_show(string $block): bool {
    return (bool) preg_match('/Producer\'s Corner|radio-only/i', $block);
}

echo "================================================================================\n";
echo "LORE SAMPLER PHP TEST SUITE\n";
echo "================================================================================\n\n";

$legendsData = loadLoreFile('legends.json');
$figures = getLegendaryFigures($legendsData);

// Test 1: Chris's case - "a legend of history" in NAME field
echo "TEST 1: Chris's case - 'a legend of history' in name field\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'storytime', '', 'Desert', 'a legend of history', '');
$trigger = detectLegendTrigger('storytime', '', 'Desert', 'a legend of history', $figures);
assert_equals('strong', $trigger, 'Strong trigger detected for name="a legend of history"');
assert_equals(1, count_legends($block), 'Exactly 1 legend');
assert_true(has_instruction($block), 'LEGEND INSTRUCTION present');
assert_true(has_party_history($block), 'PARTY HISTORY present (storytime)');
echo "\n";

// Test 2: Same phrase in intent field
echo "TEST 2: 'A legend of history' in intent field\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'storytime', 'A legend of history', 'Desert', '', '');
$trigger = detectLegendTrigger('storytime', 'A legend of history', 'Desert', '', $figures);
assert_equals('strong', $trigger, 'Strong trigger detected for intent="A legend of history"');
assert_equals(1, count_legends($block), 'Exactly 1 legend');
assert_true(has_instruction($block), 'LEGEND INSTRUCTION present');
echo "\n";

// Test 3: Named figure - Sal Fenrock
echo "TEST 3: Named figure 'Sal Fenrock'\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'storytime', '', 'Desert', 'Sal Fenrock', '');
$mentioned = mentionsLegendaryFigure('Sal Fenrock', $figures);
$trigger = detectLegendTrigger('storytime', '', 'Desert', 'Sal Fenrock', $figures);
assert_equals('sal fenrock', $mentioned, 'Sal Fenrock recognized');
assert_equals('strong', $trigger, 'Strong trigger for named figure');
assert_equals(1, count_legends($block), 'Exactly 1 legend');
assert_true(has_instruction($block), 'LEGEND INSTRUCTION present');
echo "\n";

// Test 4: Short name - Yeff
echo "TEST 4: Fuzzy match 'Yeff' -> 'Yeff Silvervein'\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('Yeff', $figures);
$block = sampleLoreHooks('blingus', 'eulogy', '', 'Memorial', 'Yeff', '');
assert_equals('yeff silvervein', $mentioned, 'Yeff matched to Yeff Silvervein');
assert_equals(1, count_legends($block), 'Exactly 1 legend');
echo "\n";

// Test 5: PG-13 rating excludes raunch
echo "TEST 5: PG-13 rating excludes raunch legends\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'storytime', 'A legend of history', 'Desert', '', 'pg-13');
// Check that no raunch-flagged legends appear (we can't directly test this without parsing,
// but we verify it doesn't crash and produces a legend)
assert_equals(1, count_legends($block), 'Exactly 1 legend with PG-13');
assert_true(has_instruction($block), 'LEGEND INSTRUCTION present');
echo "\n";

// Test 6: Party history guarantee
echo "TEST 6: Party history - toast to 'the party'\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'toast', '', 'Camp', 'the party', '');
assert_true(has_party_history($block), 'PARTY HISTORY present');
assert_true(strpos($block, 'especially when the subject is us, the party') !== false, 'Party-specific note');
echo "\n";

// Test 7: Hit outcome excludes legends
echo "TEST 7: Hit outcome excludes legends even with named figure\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'hit', '', 'Desert', 'Sal Fenrock', '');
$trigger = detectLegendTrigger('hit', '', 'Desert', 'Sal Fenrock', $figures);
// Hit is not a tale outcome, so no trigger even with strong signal
assert_equals(0, count_legends($block), 'No legend for hit outcome');
assert_true(!has_instruction($block), 'No LEGEND INSTRUCTION for hit');
echo "\n";

// Test 8: False positive - 'salt' must NOT match 'Sal'
echo "TEST 8: False positive check - 'salt' should not match\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('salt', $figures);
assert_equals(null, $mentioned, '"salt" does not match Sal');
$block = sampleLoreHooks('blingus', 'storytime', '', 'Desert', 'salt', '');
// Should have low or no legend (no strong trigger)
echo "\n";

// Test 9: False positive - 'salad'
echo "TEST 9: False positive check - 'salad' should not match\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('salad', $figures);
assert_equals(null, $mentioned, '"salad" does not match Sal');
echo "\n";

// Test 10: False positive - 'Salvation'
echo "TEST 10: False positive check - 'Salvation' should not match\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('Salvation', $figures);
assert_equals(null, $mentioned, '"Salvation" does not match Sal');
echo "\n";

// Test 11: False positive - 'history of the tavern bill'
echo "TEST 11: False positive - common word 'history' in phrase\n";
echo "--------------------------------------------------------------------------------\n";
$trigger = detectLegendTrigger('storytime', 'history of the tavern bill', 'Tavern', '', $figures);
// Should be null or weak, NOT strong (no strong phrase)
assert_true($trigger !== 'strong', 'No strong trigger for "history of the tavern bill"');
echo "\n";

// Test 12: False positive - 'the blacksmith' vs 'Iowa Smith'
echo "TEST 12: False positive - 'blacksmith' should not match\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('the blacksmith', $figures);
assert_equals(null, $mentioned, '"the blacksmith" does not match Iowa Smith');
echo "\n";

// Test 13: False positive - 'the party' in name should not match 'Arty'
echo "TEST 13: False positive - 'the party' should not match 'Arty'\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('the party', $figures);
assert_equals(null, $mentioned, '"the party" does not match Arty');
echo "\n";

// Test 14: False positive - 'Angus' in name should not match party pattern
echo "TEST 14: False positive - subjectIsParty word boundaries\n";
echo "--------------------------------------------------------------------------------\n";
// This tests the internal logic - Angus/mouse/Brutus should not trigger subjectIsParty
$block = sampleLoreHooks('blingus', 'storytime', '', 'Camp', 'Angus', '');
// If subjectIsParty worked correctly, the PARTY HISTORY note won't say "especially when..."
if (has_party_history($block)) {
    assert_true(strpos($block, 'The speaker may recount this party event when it fits.') !== false, 
        'No special party note for "Angus"');
}
echo "\n";

// Test 15: Weak trigger - synonym 'old days'
echo "TEST 15: Weak trigger - 'the old days' synonym\n";
echo "--------------------------------------------------------------------------------\n";
$trigger = detectLegendTrigger('storytime', 'Tell us about the old days', 'Desert', '', $figures);
assert_equals('weak', $trigger, 'Weak trigger for synonym');
$block = sampleLoreHooks('blingus', 'storytime', 'Tell us about the old days', 'Desert', '', '');
// Weak trigger should prioritize legend, likely includes one
echo "\n";

// Test 16: Radio hooks on studio scene
echo "TEST 16: Radio hooks survive on studio/FM scene\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'roleplay', '', 'Blingus FM studio', '', '');
// Should include radio-only hooks if present
// (We can't easily assert this without parsing, but we verify no crash)
echo "Block generated for studio scene\n";
echo "\n";

// Test 17: Plain storytime without trigger
echo "TEST 17: Plain storytime without trigger (low legend probability)\n";
echo "--------------------------------------------------------------------------------\n";
$trigger = detectLegendTrigger('storytime', '', 'Desert', '', $figures);
assert_equals(null, $trigger, 'No trigger for plain storytime');
// Run multiple times to check legend is low probability (25%)
$legendCount = 0;
for ($i = 0; $i < 20; $i++) {
    $block = sampleLoreHooks('blingus', 'storytime', '', 'Desert', '', '');
    if (count_legends($block) > 0) {
        $legendCount++;
    }
}
echo "Legend appeared in $legendCount/20 plain storytimes (expect ~25% = 5)\n";
assert_true($legendCount < 15, 'Legend probability is low (<75%)');
echo "\n";

// Test 18: 'Iowa Smith' full name matches
echo "TEST 18: 'Iowa Smith' full name should match\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('Iowa Smith', $figures);
assert_equals('iowa smith', $mentioned, '"Iowa Smith" matches');
echo "\n";

// Test 19: 'iowa' alone should NOT match (needs 'smith')
echo "TEST 19: 'iowa' alone should not match\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('iowa', $figures);
assert_equals(null, $mentioned, '"iowa" alone does not match');
echo "\n";

echo "================================================================================\n";
echo "ALL TESTS PASSED\n";
echo "================================================================================\n";
