<?php
/**
 * PHP CLI test for lore sampler functions.
 * No HTTP, no Anthropic, no key files.
 * 
 * Usage: php test/lore-sampler-test.php
 */

require_once __DIR__ . '/../api/lore-sampler.php';

// Test that generate-outcome.php can be required without redeclaration
// and that the sampler produces correct output for the POST path
function test_no_fatal_error() {
    echo "TEST 0: Verify generate-outcome.php requires cleanly and produces legend\n";
    echo "--------------------------------------------------------------------------------\n";
    
    // First verify syntax with php -l
    exec('php -l ' . __DIR__ . '/../api/generate-outcome.php 2>&1', $lintOutput, $lintCode);
    if ($lintCode !== 0) {
        echo "FAIL: generate-outcome.php has syntax errors\n";
        echo implode("\n", $lintOutput) . "\n";
        exit(1);
    }
    
    // Check that lore-sampler.php doesn't redeclare when generate-outcome.php is loaded
    // We do this by requiring generate-outcome in a subprocess
    $testScript = <<<'PHP'
<?php
error_reporting(E_ALL);
require_once __DIR__ . '/../api/generate-outcome.php';
echo "OK";
PHP;
    
    $testFile = __DIR__ . '/test-require.php';
    file_put_contents($testFile, $testScript);
    exec('php ' . escapeshellarg($testFile) . ' 2>&1', $requireOutput, $requireCode);
    unlink($testFile);
    
    $requireResult = implode("\n", $requireOutput);
    if (strpos($requireResult, 'Cannot redeclare') !== false) {
        echo "FAIL: Function redeclaration detected\n";
        echo $requireResult . "\n";
        exit(1);
    }
    
    // Now test that the sampler produces LEGEND INSTRUCTION for strong trigger
    $block = sampleLoreHooks('blingus', 'storytime', 'A legend of history', 'Desert', '', '');
    if (strpos($block, 'LEGEND INSTRUCTION:') === false) {
        echo "FAIL: Sampler does not produce LEGEND INSTRUCTION for strong trigger\n";
        echo "Block: " . substr($block, 0, 300) . "\n";
        exit(1);
    }
    
    echo "PASS: generate-outcome.php requires without redeclaration\n";
    echo "PASS: Sampler produces LEGEND INSTRUCTION for strong trigger\n";
    echo "\n";
}

function assert_true($condition, $message) {
    if (!$condition) {
        echo "FAIL: $message\n";
        exit(1);
    }
    echo "PASS: $message\n";
}

function assert_false($condition, $message) {
    if ($condition) {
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

function has_radio_hook(string $block): bool {
    // Check if block contains a radio-only hook by checking all lore files
    // Radio hooks are tagged as 'radio-only'
    $files = ['blingus.json', 'puck.json', 'bruck.json', 'vadania.json', 'shared.json', 'legends.json'];
    
    foreach ($files as $file) {
        $data = loadLoreFile($file);
        if ($data === null || !isset($data['hooks'])) {
            continue;
        }
        
        // Check if any radio-only hook text appears in the block
        foreach ($data['hooks'] as $hook) {
            if (isset($hook['tag']) && $hook['tag'] === 'radio-only' && isset($hook['text'])) {
                if (strpos($block, $hook['text']) !== false) {
                    return true;
                }
            }
        }
    }
    return false;
}

function contains_raunch_hook(string $block): bool {
    // Check if block contains a legend hook with raunch flag set
    $legendsData = loadLoreFile('legends.json');
    if ($legendsData === null || !isset($legendsData['hooks'])) {
        return false;
    }
    
    // Check if any raunch-flagged hook text appears in the block
    foreach ($legendsData['hooks'] as $hook) {
        if (!empty($hook['raunch']) && isset($hook['text'])) {
            if (strpos($block, $hook['text']) !== false) {
                return true;
            }
        }
    }
    return false;
}

echo "================================================================================\n";
echo "LORE SAMPLER PHP TEST SUITE\n";
echo "================================================================================\n\n";

test_no_fatal_error();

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
assert_true(strpos($block, 'he/him') !== false, 'Sal Fenrock pronouns (he/him) present in block');
echo "\n";

// Test 4: Short name - Yeff
echo "TEST 4: Fuzzy match 'Yeff' -> 'Yeff Silvervein'\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('Yeff', $figures);
$block = sampleLoreHooks('blingus', 'eulogy', '', 'Memorial', 'Yeff', '');
assert_equals('yeff silvervein', $mentioned, 'Yeff matched to Yeff Silvervein');
assert_equals(1, count_legends($block), 'Exactly 1 legend');
echo "\n";

// Test 5: Party history guarantee
echo "TEST 5: Party history - toast to 'the party'\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'toast', '', 'Camp', 'the party', '');
assert_true(has_party_history($block), 'PARTY HISTORY present');
assert_true(strpos($block, 'especially when the subject is us, the party') !== false, 'Party-specific note');
echo "\n";

// Test 6: Hit outcome excludes legends
echo "TEST 6: Hit outcome excludes legends even with named figure\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'hit', '', 'Desert', 'Sal Fenrock', '');
$trigger = detectLegendTrigger('hit', '', 'Desert', 'Sal Fenrock', $figures);
assert_equals(0, count_legends($block), 'No legend for hit outcome');
assert_false(has_instruction($block), 'No LEGEND INSTRUCTION for hit');
echo "\n";

// Test 7: False positives - 'salt', 'salad', 'Salvation' must NOT match
echo "TEST 7: False positive checks - salt, salad, Salvation\n";
echo "--------------------------------------------------------------------------------\n";
assert_equals(null, mentionsLegendaryFigure('salt', $figures), '"salt" does not match');
assert_equals(null, mentionsLegendaryFigure('salad', $figures), '"salad" does not match');
assert_equals(null, mentionsLegendaryFigure('Salvation', $figures), '"Salvation" does not match');
echo "\n";

// Test 8: False positive - 'the blacksmith' vs 'Iowa Smith'
echo "TEST 8: False positive - 'blacksmith' should not match\n";
echo "--------------------------------------------------------------------------------\n";
assert_equals(null, mentionsLegendaryFigure('the blacksmith', $figures), '"the blacksmith" does not match');
echo "\n";

// Test 9: False positive - 'the party' should not match 'Arty'
echo "TEST 9: False positive - 'the party' should not match 'Arty'\n";
echo "--------------------------------------------------------------------------------\n";
assert_equals(null, mentionsLegendaryFigure('the party', $figures), '"the party" does not match');
echo "\n";

// Test 10: False positives - bare synonym phrases must return NULL trigger
echo "TEST 10: False positive synonym checks - must return NULL\n";
echo "--------------------------------------------------------------------------------\n";
$trigger1 = detectLegendTrigger('storytime', 'history of the tavern bill', 'Tavern', '', $figures);
$trigger2 = detectLegendTrigger('storytime', 'back in a second', 'Tavern', '', $figures);
$trigger3 = detectLegendTrigger('storytime', 'story of our lunch', 'Tavern', '', $figures);
assert_equals(null, $trigger1, '"history of the tavern bill" returns NULL');
assert_equals(null, $trigger2, '"back in a second" returns NULL');
assert_equals(null, $trigger3, '"story of our lunch" returns NULL');
echo "\n";

// Test 11: 'iowa' alone should NOT match (stoplist)
echo "TEST 11: 'iowa' alone should not match (stoplist)\n";
echo "--------------------------------------------------------------------------------\n";
assert_equals(null, mentionsLegendaryFigure('iowa', $figures), '"iowa" alone does not match');
echo "\n";

// Test 12: 'Iowa Smith' full name SHOULD match
echo "TEST 12: 'Iowa Smith' full name should match\n";
echo "--------------------------------------------------------------------------------\n";
$mentioned = mentionsLegendaryFigure('Iowa Smith', $figures);
assert_equals('iowa smith', $mentioned, '"Iowa Smith" matches');
echo "\n";

// Test 13: Weak trigger - synonym 'the old days'
echo "TEST 13: Weak trigger - 'the old days' synonym\n";
echo "--------------------------------------------------------------------------------\n";
$trigger = detectLegendTrigger('storytime', 'Tell us about the old days', 'Desert', '', $figures);
assert_equals('weak', $trigger, 'Weak trigger for synonym');
echo "\n";

// Test 14: PG-13 rating excludes raunch (200 trials)
echo "TEST 14: PG-13 rating excludes raunch legends (200 trials)\n";
echo "--------------------------------------------------------------------------------\n";
$raunchCount = 0;
for ($i = 0; $i < 200; $i++) {
    $block = sampleLoreHooks('blingus', 'storytime', 'A legend of history', 'Desert', '', 'pg-13');
    if (contains_raunch_hook($block)) {
        $raunchCount++;
    }
}
assert_equals(0, $raunchCount, 'Zero raunch hooks with PG-13 rating across 200 trials');
echo "\n";

// Test 15: Plain storytime legend rate is 10-40% over 400 trials
echo "TEST 15: Plain storytime legend rate (400 trials)\n";
echo "--------------------------------------------------------------------------------\n";
$legendCount = 0;
for ($i = 0; $i < 400; $i++) {
    $block = sampleLoreHooks('blingus', 'storytime', '', 'Desert', '', '');
    if (count_legends($block) > 0) {
        $legendCount++;
    }
}
$rate = ($legendCount / 400) * 100;
echo "Legend rate: " . number_format($rate, 1) . "% ($legendCount/400)\n";
assert_true($rate >= 10 && $rate <= 40, 'Legend rate between 10% and 40%');
echo "\n";

// Test 16: Radio hooks survive on studio scenes (storytime + studio, N trials)
echo "TEST 16: Radio hooks on studio storytime (40 trials)\n";
echo "--------------------------------------------------------------------------------\n";
$radioCount = 0;
for ($i = 0; $i < 40; $i++) {
    $block = sampleLoreHooks('blingus', 'storytime', '', 'Blingus FM studio', '', '');
    if (has_radio_hook($block)) {
        $radioCount++;
    }
}
echo "Radio hooks appeared in $radioCount/40 studio storytimes\n";
assert_true($radioCount >= 25, 'At least 25 of 40 studio storytimes contain a radio hook');
echo "\n";

// Test 17: subjectIsParty word boundaries
echo "TEST 17: subjectIsParty word boundaries - 'Angus' should not trigger party note\n";
echo "--------------------------------------------------------------------------------\n";
$block = sampleLoreHooks('blingus', 'storytime', '', 'Camp', 'Angus', '');
if (has_party_history($block)) {
    // Should have generic note, NOT party-specific
    assert_false(strpos($block, 'especially when the subject is us, the party') !== false, 
        'No party-specific note for "Angus"');
}
echo "PASS: No party-specific note for 'Angus'\n";
echo "\n";

echo "================================================================================\n";
echo "ALL TESTS PASSED\n";
echo "================================================================================\n";
