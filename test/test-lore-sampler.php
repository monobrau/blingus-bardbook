<?php
/**
 * Test/verification script for the lore sampler.
 * Demonstrates the assembled prompt for each character and rating combination.
 * Run: php test/test-lore-sampler.php
 */

// Load the lore-sampling function from generate-outcome.php
require_once __DIR__ . '/../api/generate-outcome.php';

function testLoreSampler() {
    echo "LORE SAMPLER VERIFICATION\n";
    echo str_repeat("=", 80) . "\n\n";
    
    $testCases = [
        [
            'speakerId' => 'blingus',
            'outcome' => 'toast',
            'intent' => '',
            'scene' => 'Tavern',
            'name' => 'Puck',
            'rating' => 'pg-13',
            'description' => 'Blingus toast to Puck in a tavern (PG-13)'
        ],
        [
            'speakerId' => 'blingus',
            'outcome' => 'roleplay',
            'intent' => 'Blingus FM show',
            'scene' => 'Radio studio',
            'name' => '',
            'rating' => '',
            'description' => 'Blingus FM radio show (radio-only hooks should be included)'
        ],
        [
            'speakerId' => 'vadania',
            'outcome' => 'roleplay',
            'intent' => '',
            'scene' => 'Forest trail',
            'name' => '',
            'rating' => 'g',
            'description' => 'Vadania trail watch (G-rated, no raunch hooks)'
        ],
        [
            'speakerId' => 'bruck',
            'outcome' => 'battleCry',
            'intent' => '',
            'scene' => 'Combat',
            'name' => '',
            'rating' => '',
            'description' => 'Brawn battle cry (table-real hooks only)'
        ],
        [
            'speakerId' => 'blingus',
            'outcome' => 'eulogy',
            'intent' => '',
            'scene' => 'Campfire',
            'name' => 'Harshnag',
            'rating' => '',
            'description' => 'Blingus eulogy for Harshnag (should include legend hook)'
        ],
        [
            'speakerId' => 'puck',
            'outcome' => 'toast',
            'intent' => '',
            'scene' => 'Inn',
            'name' => '',
            'rating' => 'r',
            'description' => 'Puck toast at inn (R-rated, raunch hooks allowed)'
        ],
    ];
    
    foreach ($testCases as $i => $test) {
        echo "\n" . str_repeat("-", 80) . "\n";
        echo "TEST CASE " . ($i + 1) . ": " . $test['description'] . "\n";
        echo str_repeat("-", 80) . "\n";
        echo "Speaker: {$test['speakerId']}\n";
        echo "Outcome: {$test['outcome']}\n";
        echo "Scene: {$test['scene']}\n";
        echo "Intent: " . ($test['intent'] ?: '(none)') . "\n";
        echo "Name: " . ($test['name'] ?: '(none)') . "\n";
        echo "Rating: " . ($test['rating'] ?: 'unset') . "\n";
        echo "\nSAMPLED LORE:\n";
        echo str_repeat("-", 80) . "\n";
        
        $loreBlock = sampleLoreHooks(
            $test['speakerId'],
            $test['outcome'],
            $test['intent'],
            $test['scene'],
            $test['name'],
            $test['rating']
        );
        
        if ($loreBlock === '') {
            echo "(No lore sampled - files may be missing or no eligible hooks)\n";
        } else {
            echo $loreBlock . "\n";
        }
        
        echo str_repeat("-", 80) . "\n";
    }
    
    echo "\n" . str_repeat("=", 80) . "\n";
    echo "VERIFICATION COMPLETE\n\n";
    echo "Expected behaviors:\n";
    echo "1. Blingus toast should include Blingus + shared table-real hooks\n";
    echo "2. FM show should include radio-only hooks\n";
    echo "3. Vadania G-rated should exclude raunch hooks\n";
    echo "4. Brawn battle cry should have table-real hooks, no legends\n";
    echo "5. Eulogy should include exactly 1 legend hook\n";
    echo "6. R-rated toast should allow raunch hooks\n";
    echo "7. All cases should include doNotInvent bans\n";
    echo "8. Hooks should be limited to roughly 4-6 per batch\n";
    echo "\nIf lore files are missing, the sampler should return empty string (graceful failure).\n";
}

testLoreSampler();
