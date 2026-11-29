<?php
/**
 * Lore sampling functions for the outcome generator.
 * Can be required separately for testing.
 */

/**
 * Load and parse a lore JSON file. Returns null on failure (graceful).
 */
function loadLoreFile(string $filename): ?array {
    $path = __DIR__ . '/../js/data/lore/' . $filename;
    if (!is_readable($path)) {
        return null;
    }
    $raw = @file_get_contents($path);
    if ($raw === false) {
        return null;
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return null;
    }
    return $data;
}

/**
 * Check if text contains legend-trigger synonyms (word boundaries enforced).
 */
function hasLegendSynonyms(string $text): bool {
    $triggers = [
        'legend', 'legendary', 'old tale', 'ancient history',
        'ballad of heroes', 'saga', 'the old days', 'tell us about',
        'have you heard of', 'hero of old', 'tales of old',
        'years ago', 'long ago', 'once upon'
    ];
    $lower = strtolower($text);
    foreach ($triggers as $trigger) {
        // Use word boundaries to avoid false positives
        $pattern = '/\b' . preg_quote($trigger, '/') . '\b/';
        if (preg_match($pattern, $lower)) {
            return true;
        }
    }
    return false;
}

/**
 * Extract all legendary figure names from legends data.
 */
function getLegendaryFigures(?array $legendsData): array {
    if ($legendsData === null || !isset($legendsData['hooks'])) {
        return [];
    }
    $figures = [];
    foreach ($legendsData['hooks'] as $hook) {
        if (isset($hook['characters']) && is_array($hook['characters'])) {
            foreach ($hook['characters'] as $char) {
                $figures[] = strtolower(trim($char));
            }
        }
    }
    return array_unique($figures);
}

/**
 * Check if name mentions a legendary figure (fuzzy match with word boundaries).
 * Returns the matched figure name or null.
 */
function mentionsLegendaryFigure(string $name, array $figures): ?string {
    if ($name === '') {
        return null;
    }
    
    // Normalize input
    $lower = strtolower(trim($name));
    
    // Stoplist: common words that are also name parts
    $stoplist = [
        'party', 'smith', 'ice', 'dex', 'alter', 'harp', 'harper', 
        'john', 'fancy', 'pants', 'duke', 'blue', 'brick', 'iowa'
    ];
    
    // Build unique first names for standalone matching
    $firstNames = [];
    $fullFigures = [];
    foreach ($figures as $figure) {
        $fullFigures[] = $figure;
        $parts = preg_split('/\s+/', $figure);
        if (count($parts) > 0) {
            $firstName = $parts[0];
            if (!isset($firstNames[$firstName])) {
                $firstNames[$firstName] = [];
            }
            $firstNames[$firstName][] = $figure;
        }
    }
    
    // Exact full name match with word boundaries
    foreach ($fullFigures as $figure) {
        $pattern = '/\b' . preg_quote($figure, '/') . '\b/';
        if (preg_match($pattern, $lower)) {
            return $figure;
        }
    }
    
    // Match on distinctive name tokens (at least 4 chars, not in stoplist)
    foreach ($figures as $figure) {
        $parts = preg_split('/\s+/', $figure);
        foreach ($parts as $part) {
            if (strlen($part) >= 4 && !in_array($part, $stoplist, true)) {
                $pattern = '/\b' . preg_quote($part, '/') . '\b/';
                if (preg_match($pattern, $lower)) {
                    return $figure;
                }
            }
        }
    }
    
    // Match unique first names (3+ chars, not in stoplist) as whole words
    foreach ($firstNames as $firstName => $matches) {
        if (strlen($firstName) >= 3 && count($matches) === 1 && !in_array($firstName, $stoplist, true)) {
            $pattern = '/\b' . preg_quote($firstName, '/') . '\b/';
            if (preg_match($pattern, $lower)) {
                return $matches[0];
            }
        }
    }
    
    // Special case: 'iowa' only matches with 'smith' (Iowa Smith)
    if (preg_match('/\biowa\s+smith\b/', $lower)) {
        foreach ($figures as $figure) {
            if (strpos($figure, 'iowa smith') !== false) {
                return $figure;
            }
        }
    }
    
    return null;
}

/**
 * Detect legend trigger strength: 'strong' (force), 'weak' (prioritize), or null.
 */
function detectLegendTrigger(
    string $outcome,
    string $intent,
    string $scene,
    string $name,
    array $legendaryFigures
): ?string {
    // Strong triggers: explicit phrases in BOTH name and intent
    $strongPhrases = ['a legend of history', 'tell a legend', 'legend of'];
    foreach ($strongPhrases as $phrase) {
        if (stripos($name, $phrase) !== false || stripos($intent, $phrase) !== false) {
            return 'strong';
        }
    }
    
    // Check for named legendary figure
    if ($name !== '' && mentionsLegendaryFigure($name, $legendaryFigures) !== null) {
        return 'strong';
    }
    
    // Weak triggers: synonyms in name or intent
    if (hasLegendSynonyms($name) || hasLegendSynonyms($intent)) {
        return 'weak';
    }
    
    // Weak triggers: storytelling situations
    $weakIntents = ['tall tale', 'once upon a time', 'campfire', 'tavern tale'];
    foreach ($weakIntents as $weak) {
        if (stripos($intent, $weak) !== false) {
            return 'weak';
        }
    }
    
    // Weak triggers: historical-leaning outcomes
    if (in_array($outcome, ['introduction', 'eulogy'], true)) {
        if (hasLegendSynonyms($name) || hasLegendSynonyms($scene)) {
            return 'weak';
        }
    }
    
    return null;
}

/**
 * Sample a few lore hooks for the active character.
 * Returns a prompt block to inject, or empty string if lore is unavailable.
 */
function sampleLoreHooks(
    string $speakerId,
    string $outcome,
    string $intent,
    string $scene,
    string $name,
    string $rating
): string {
    $characterFile = $speakerId . '.json';
    $charData = loadLoreFile($characterFile);
    $sharedData = loadLoreFile('shared.json');
    $legendsData = loadLoreFile('legends.json');
    
    if ($charData === null && $sharedData === null) {
        return '';
    }
    
    $allHooks = [];
    if ($charData !== null && isset($charData['hooks']) && is_array($charData['hooks'])) {
        $allHooks = array_merge($allHooks, $charData['hooks']);
    }
    if ($sharedData !== null && isset($sharedData['hooks']) && is_array($sharedData['hooks'])) {
        $allHooks = array_merge($allHooks, $sharedData['hooks']);
    }
    
    $doNotInvent = [];
    if ($charData !== null && isset($charData['doNotInvent']) && is_array($charData['doNotInvent'])) {
        $doNotInvent = array_merge($doNotInvent, $charData['doNotInvent']);
    }
    if ($sharedData !== null && isset($sharedData['doNotInvent']) && is_array($sharedData['doNotInvent'])) {
        $doNotInvent = array_merge($doNotInvent, $sharedData['doNotInvent']);
    }
    
    $isRadioRequest = (
        stripos($scene, 'fm') !== false
        || stripos($scene, 'radio') !== false
        || stripos($scene, 'blingus fm') !== false
        || stripos($scene, 'studio') !== false
        || stripos($scene, 'broadcast') !== false
        || stripos($intent, 'fm') !== false
        || stripos($intent, 'radio') !== false
        || stripos($intent, 'studio') !== false
    );
    
    // Party history outcomes - guarantee at least one Witchlight event
    $isPartyHistoryOutcome = in_array($outcome, [
        'toast', 'eulogy', 'songOfRest', 'storytime'
    ], true) || ($outcome === 'roleplay' && (
        stripos($intent, 'story') !== false || 
        stripos($intent, 'tale') !== false ||
        stripos($intent, 'recount') !== false
    ));
    
    // Check if subject is party (with word boundaries)
    $subjectIsParty = (
        preg_match('/\b(us|we|our|the\s+party|our\s+journey)\b/i', $name) ||
        preg_match('/\b(our\s+journey|what\s+we)\b/i', $intent)
    );
    
    $isTaleOutcome = in_array($outcome, [
        'toast', 'roleplay', 'introduction', 'motivation', 'eulogy',
        'bardic', 'song', 'storytime', 'songOfRest'
    ], true);
    
    $isTavernScene = (
        stripos($scene, 'tavern') !== false
        || stripos($scene, 'inn') !== false
        || stripos($scene, 'camp') !== false
        || stripos($scene, 'listening for rumors') !== false
    );
    
    $allowRaunch = (
        $rating === 'r'
        || $rating === 'x'
        || $rating === ''
    );
    
    // Detect legend triggers
    $legendaryFigures = getLegendaryFigures($legendsData);
    $legendTrigger = detectLegendTrigger($outcome, $intent, $scene, $name, $legendaryFigures);
    $forceLegend = ($legendTrigger === 'strong');
    $prioritizeLegend = ($legendTrigger === 'weak');
    
    // Filter current-campaign hooks
    $eligibleHooks = [];
    $partyEventHooks = [];
    foreach ($allHooks as $hook) {
        if (!is_array($hook) || !isset($hook['text'], $hook['tag'])) {
            continue;
        }
        
        $tag = $hook['tag'] ?? '';
        $raunchFlag = !empty($hook['raunch']);
        
        if ($tag === 'radio-only' && !$isRadioRequest) {
            continue;
        }
        
        if ($tag === 'legend') {
            continue;
        }
        
        if ($raunchFlag && !$allowRaunch) {
            continue;
        }
        
        $eligibleHooks[] = $hook;
        
        // Track party event hooks (table-real from shared or character)
        if ($tag === 'table-real') {
            $era = $hook['era'] ?? '';
            if ($era === 'witchlight') {
                $partyEventHooks[] = $hook;
            }
        }
    }
    
    // Sample legend (only for tale outcomes)
    $legendHook = null;
    $legendInstruction = '';
    if ($isTaleOutcome && ($forceLegend || $prioritizeLegend) && $legendsData !== null && isset($legendsData['hooks']) && is_array($legendsData['hooks'])) {
        $eligibleLegends = [];
        $matchedFigure = mentionsLegendaryFigure($name, $legendaryFigures);
        
        foreach ($legendsData['hooks'] as $hook) {
            if (!is_array($hook) || !isset($hook['text'], $hook['tag'])) {
                continue;
            }
            if ($hook['tag'] !== 'legend') {
                continue;
            }
            $raunchFlag = !empty($hook['raunch']);
            if ($raunchFlag && !$allowRaunch) {
                continue;
            }
            
            // If named figure mentioned, strongly prefer that hook
            if ($matchedFigure !== null && isset($hook['characters']) && is_array($hook['characters'])) {
                foreach ($hook['characters'] as $char) {
                    if (strtolower($char) === $matchedFigure) {
                        $eligibleLegends[] = ['hook' => $hook, 'score' => 100];
                        continue 2;
                    }
                }
            }
            
            // Match by scene keywords or topics
            $topics = $hook['topics'] ?? [];
            $score = 0;
            if (is_array($topics)) {
                // Explicit storytime support
                if ($outcome === 'storytime') {
                    $score += 10;
                }
                if ($outcome === 'toast' && in_array('toast', $topics, true)) {
                    $score += 10;
                } elseif ($isTavernScene && (in_array('tavern', $topics, true) || in_array('roleplay', $topics, true))) {
                    $score += 10;
                } elseif (in_array($outcome, ['introduction', 'motivation', 'eulogy'], true) && in_array('bardic', $topics, true)) {
                    $score += 10;
                } elseif (in_array('song', $topics, true)) {
                    $score += 5;
                }
                
                // Scene keyword matching
                $sceneKeywords = ['desert', 'hell', 'jungle', 'dragon', 'undead', 'giants', 'treasure'];
                foreach ($sceneKeywords as $keyword) {
                    if (stripos($scene, $keyword) !== false && in_array($keyword, $topics, true)) {
                        $score += 5;
                    }
                }
            }
            
            if ($score > 0 || $prioritizeLegend) {
                $eligibleLegends[] = ['hook' => $hook, 'score' => $score];
            }
        }
        
        if (count($eligibleLegends) > 0) {
            // Sort by score descending
            usort($eligibleLegends, function($a, $b) {
                return $b['score'] - $a['score'];
            });
            
            // Pick from top-scored (allow some randomness in ties)
            $topScore = $eligibleLegends[0]['score'];
            $topScored = array_filter($eligibleLegends, function($item) use ($topScore) {
                return $item['score'] === $topScore;
            });
            $legendHook = $topScored[array_rand($topScored)]['hook'];
            
            if ($forceLegend) {
                $legendInstruction = 'Tell this legend as a tale from an earlier age; these figures are not present in the current scene. Use the listed pronouns for legendary figures. If a figure\'s pronouns aren\'t listed, don\'t assign a gender—use their name or neutral wording.';
            }
        }
    }
    
    // Fallback for plain storytime without trigger: low probability legend (25%)
    if ($legendHook === null && $outcome === 'storytime' && !$forceLegend && !$prioritizeLegend && $legendsData !== null && isset($legendsData['hooks']) && is_array($legendsData['hooks'])) {
        // Only 25% chance for untriggered storytime
        if (mt_rand(1, 100) <= 25) {
            $eligibleLegends = [];
            foreach ($legendsData['hooks'] as $hook) {
                if (!is_array($hook) || !isset($hook['text'], $hook['tag'])) {
                    continue;
                }
                if ($hook['tag'] !== 'legend') {
                    continue;
                }
                $raunchFlag = !empty($hook['raunch']);
                if ($raunchFlag && !$allowRaunch) {
                    continue;
                }
                $topics = $hook['topics'] ?? [];
                if (is_array($topics) && in_array('song', $topics, true)) {
                    $eligibleLegends[] = $hook;
                }
            }
            if (count($eligibleLegends) > 0) {
                $legendHook = $eligibleLegends[array_rand($eligibleLegends)];
            }
        }
    }
    
    shuffle($eligibleHooks);
    $selectedTableReal = [];
    $selectedRadio = [];
    $selectedCatchphrase = [];
    $selectedPartyEvent = null;
    
    // Guarantee one party event for party-history outcomes
    if ($isPartyHistoryOutcome && count($partyEventHooks) > 0) {
        $selectedPartyEvent = $partyEventHooks[array_rand($partyEventHooks)];
    }
    
    // Reserve room for radio hooks on radio scenes
    $maxTableReal = $isRadioRequest ? 4 : 5;
    
    foreach ($eligibleHooks as $hook) {
        $tag = $hook['tag'] ?? '';
        $isCatchphrase = !empty($hook['catchphrase']);
        
        // Skip if this is the guaranteed party event
        if ($selectedPartyEvent !== null && $hook === $selectedPartyEvent) {
            continue;
        }
        
        if ($tag === 'table-real') {
            if (count($selectedTableReal) < $maxTableReal) {
                $selectedTableReal[] = $hook;
            }
        } elseif ($tag === 'radio-only') {
            if (count($selectedRadio) < 2) {
                $selectedRadio[] = $hook;
            }
        }
        
        if ($isCatchphrase && count($selectedCatchphrase) < 1) {
            $selectedCatchphrase[] = $hook;
        }
    }
    
    // Build sampled hooks: party event first, then table-real, radio, catchphrase
    // Reserve slot for radio hooks before slicing
    $sampledHooks = [];
    if ($selectedPartyEvent !== null) {
        $sampledHooks[] = $selectedPartyEvent;
    }
    $sampledHooks = array_merge($sampledHooks, $selectedTableReal);
    
    // Calculate how many slots remain for radio hooks
    $remainingSlots = 6 - count($sampledHooks);
    if ($remainingSlots > 0 && count($selectedRadio) > 0) {
        // Add radio hooks before catchphrase
        $sampledHooks = array_merge($sampledHooks, array_slice($selectedRadio, 0, min($remainingSlots, count($selectedRadio))));
        $remainingSlots = 6 - count($sampledHooks);
    }
    
    // Add catchphrase if room
    if ($remainingSlots > 0 && count($selectedCatchphrase) > 0) {
        $sampledHooks = array_merge($sampledHooks, $selectedCatchphrase);
    }
    
    // Final slice to 6
    $sampledHooks = array_slice($sampledHooks, 0, 6);
    
    if ($legendHook !== null) {
        $sampledHooks[] = $legendHook;
    }
    
    if (count($sampledHooks) === 0 && count($doNotInvent) === 0) {
        return '';
    }
    
    $lines = [];
    $lines[] = '';
    $lines[] = 'TABLE LORE THIS BATCH:';
    
    if (count($sampledHooks) > 0) {
        $lines[] = 'Hooks the generator may lean on when they fit this selection:';
        foreach ($sampledHooks as $hook) {
            $text = $hook['text'] ?? '';
            $tag = $hook['tag'] ?? '';
            if ($tag === 'legend') {
                // Append pronouns for legendary figures
                $pronounNote = '';
                if (isset($hook['characters']) && is_array($hook['characters']) && $legendsData !== null && isset($legendsData['pronouns'])) {
                    $pronounsList = [];
                    foreach ($hook['characters'] as $character) {
                        if (isset($legendsData['pronouns'][$character])) {
                            $pronounsList[] = $character . ': ' . $legendsData['pronouns'][$character];
                        }
                    }
                    if (count($pronounsList) > 0) {
                        $pronounNote = ' (' . implode(', ', $pronounsList) . ')';
                    }
                }
                $lines[] = '- (LEGEND, earlier era) ' . $text . $pronounNote;
            } else {
                $lines[] = '- ' . $text;
            }
        }
        
        if ($legendInstruction !== '') {
            $lines[] = '';
            $lines[] = 'LEGEND INSTRUCTION: ' . $legendInstruction;
        }
        
        if ($isPartyHistoryOutcome && $selectedPartyEvent !== null) {
            $partyNote = $subjectIsParty
                ? 'The speaker may recount this party event, especially when the subject is us, the party, or this place.'
                : 'The speaker may recount this party event when it fits.';
            $lines[] = '';
            $lines[] = 'PARTY HISTORY: ' . $partyNote;
        }
    }
    
    if (count($doNotInvent) > 0) {
        $lines[] = '';
        $lines[] = 'DO NOT INVENT (standing bans for this character):';
        $doNotInventSlice = array_slice($doNotInvent, 0, 5);
        foreach ($doNotInventSlice as $ban) {
            $lines[] = '- ' . $ban;
        }
    }
    
    return implode("\n", $lines);
}
