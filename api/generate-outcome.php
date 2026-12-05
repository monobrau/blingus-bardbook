<?php
/**
 * Generate Blingus outcome lines via Anthropic Claude.
 * API key from ANTHROPIC_API_KEY env or api/.anthropic_key (never commit the key file).
 */

$allowedOrigins = [
    'http://localhost',
    'http://127.0.0.1',
    'https://blingus.knospe.org',
    'http://blingus.knospe.org',
    'https://bardbook.knospe.org',
    'http://bardbook.knospe.org',
];

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$localOrigin = (bool) preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin);
if (in_array($origin, $allowedOrigins, true) || $localOrigin) {
    header('Access-Control-Allow-Origin: ' . ($origin !== '' ? $origin : 'http://127.0.0.1'));
} else {
    header('Access-Control-Allow-Origin: ' . ($allowedOrigins[0] ?? '*'));
}
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'POST required']);
    exit;
}

function jsonFail($message, $code = 400) {
    http_response_code($code);
    echo json_encode(['success' => false, 'error' => $message]);
    exit;
}

function loadAnthropicKey() {
    $key = getenv('ANTHROPIC_API_KEY') ?: '';
    if ($key !== '') {
        return trim($key);
    }
    $file = __DIR__ . '/.anthropic_key';
    if (is_readable($file)) {
        return trim((string) file_get_contents($file));
    }
    return '';
}

// Load lore sampling functions
require_once __DIR__ . '/lore-sampler.php';


$anthropicKey = loadAnthropicKey();
if ($anthropicKey === '') {
    jsonFail('Anthropic API key not configured on server', 503);
}

$blingusApiKey = getenv('BLINGUS_API_KEY') ?: '';
if ($blingusApiKey !== '') {
    $provided = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/Bearer\s+(.*)$/i', $provided, $m)) {
        $provided = $m[1];
    } else {
        $provided = $_GET['key'] ?? '';
    }
    if ($provided === '' || !hash_equals($blingusApiKey, $provided)) {
        jsonFail('Unauthorized', 401);
    }
}

$raw = file_get_contents('php://input');
$body = json_decode($raw ?: '', true);
if (!is_array($body)) {
    jsonFail('Invalid JSON body');
}

$scene = trim((string) ($body['scene'] ?? ''));
$setting = strtolower(trim((string) ($body['setting'] ?? '')));
if (!in_array($setting, ['indoors', 'outdoors', ''], true)) {
    $setting = '';
}
$weather = strtolower(trim((string) ($body['weather'] ?? '')));
$lighting = strtolower(trim((string) ($body['lighting'] ?? '')));
$environmentRaw = $body['environment'] ?? [];
$environment = [];
if (is_array($environmentRaw)) {
    foreach ($environmentRaw as $item) {
        if (!is_string($item)) {
            continue;
        }
        $item = trim($item);
        if ($item !== '' && strlen($item) <= 40) {
            $environment[] = $item;
        }
    }
    $environment = array_values(array_unique($environment));
    $environment = array_slice($environment, 0, 8);
}
$outcome = trim((string) ($body['outcome'] ?? ''));
$attackType = strtolower(trim((string) ($body['attackType'] ?? '')));
$allowedAttackTypes = ['slash', 'pierce', 'blunt', 'magic', ''];
if (!in_array($attackType, $allowedAttackTypes, true)) {
    $attackType = '';
}
$detail = trim((string) ($body['detail'] ?? ''));
$target = trim((string) ($body['target'] ?? 'any'));
$name = trim((string) ($body['name'] ?? ''));
if (strlen($name) > 80) {
    $name = substr($name, 0, 80);
}
$intent = trim((string) ($body['intent'] ?? ''));
if (strlen($intent) > 80) {
    $intent = substr($intent, 0, 80);
}
$partyMemberFlag = !empty($body['partyMember']);
$personality = trim((string) ($body['personality'] ?? ''));
$speakerId = strtolower(trim((string) ($body['speakerId'] ?? '')));
if (!in_array($speakerId, ['blingus', 'vadania', 'bruck', 'puck'], true)) {
    $speakerId = '';
}
$isBlingus = ($speakerId === 'blingus');
$mood = strtolower(trim((string) ($body['mood'] ?? '')));
$moodPrompt = trim((string) ($body['moodPrompt'] ?? ''));
if (strlen($mood) > 40) {
    $mood = substr($mood, 0, 40);
}
if (strlen($moodPrompt) > 400) {
    $moodPrompt = substr($moodPrompt, 0, 400);
}
$count = (int) ($body['count'] ?? 5);
$combatRound = !empty($body['combatRound']) || (($body['pace'] ?? '') === 'battle');
$pace = strtolower(trim((string) ($body['pace'] ?? '')));
if ($pace !== 'battle' && $pace !== 'roleplay') {
    $pace = $combatRound ? 'battle' : 'roleplay';
}
$allowParody = !empty($body['allowParody']);
$forceParody = !empty($body['forceParody']) && $allowParody;
$castResult = strtolower(trim((string) ($body['castResult'] ?? '')));
if ($castResult !== 'success' && $castResult !== 'failure' && $castResult !== 'mixed' && $castResult !== 'na') {
    $castResult = '';
}
$spellTargets = strtolower(trim((string) ($body['spellTargets'] ?? '')));
if ($spellTargets !== 'multi' && $spellTargets !== 'single') {
    $spellTargets = '';
}
$spellKind = strtolower(trim((string) ($body['spellKind'] ?? '')));
if (!in_array($spellKind, ['attack', 'save', 'damage', 'other'], true)) {
    $spellKind = '';
}
$characterBlock = trim((string) ($body['characterBlock'] ?? ''));
if (strlen($characterBlock) > 5000) {
    $characterBlock = substr($characterBlock, 0, 5000);
}
$kitMatch = trim((string) ($body['kitMatch'] ?? ''));
if (strlen($kitMatch) > 800) {
    $kitMatch = substr($kitMatch, 0, 800);
}
$rating = strtolower(trim((string) ($body['rating'] ?? '')));
$allowedRatings = ['g', 'pg', 'pg-13', 'r', 'x'];
if (!in_array($rating, $allowedRatings, true)) {
    $rating = '';
}
$humor = (int) ($body['humor'] ?? 3);
if ($humor < 1 || $humor > 5) {
    $humor = 3;
}
$yelpStars = (int) ($body['yelpStars'] ?? 0);
if ($yelpStars < 1 || $yelpStars > 5) {
    $yelpStars = 0;
}

/** Blingus table roster — matching names unlock raunchy party mode. */
$partyRoster = [
    'blingus',
    'brawn',
    "brawn o'neil",
    "brawn o'neal",
    'puck',
    'puck pinewhistle',
    'puke',
    'vandan',
    'vadania',
    'vadania amakiir',
    'bo',
    'van damme',
    'vandamme',
];

/** Table-known hooks only (from session notes). No unrevealed module spoilers. */
$partyFlavorByKey = [
    'blingus' => 'Self-roast welcome. L5 Lore fairy bard: vanity, name-amnesia, two daggers and a shortbow, fly speed, Cutting Words, Sir Whats-his-face energy. Fairy-twin insult bit with Puck: they often impersonate each other in first person. The impersonation stays. How nasty it gets follows the content rating, and how comic it gets follows the humor slider.',
    'puck' => 'Fellow fairy Wild Magic sorcerer. Sparkles, twin-spell mischief, affectionate "Puke" nickname ok, glitter and bad decisions. Named Witchlight Monarch at the carnival. Flew up with Blingus to Sir Talavar. Do not invent that he cast the Loomlurch Scorching Ray. Fairy-twin insult bit with Blingus: they often impersonate each other in first person. The impersonation stays. How nasty it gets follows the content rating, and how comic it gets follows the humor slider.',
    'brawn' => 'Dwarven monk. Wears the Crown of Remembrance (Geoe: rare, attunement; holly and amber; +1 AC and saves; 1/day Action name Declan/Owen/Tristan: three allies within 20 ft get Advantage on next CON/DEX/WIS save before start of Brawn\'s next turn). Sundial answers the table used: Revenge / Reflex, a Fist / Fortitude, Words / Will. Drinks, thinks, swings. Lived the grappling chairs and the marching-band near-wipe. After violence he did or watched: sometimes "Oh well!" (indifferent shrug-grin), sometimes "Did I do that?" (innocent-proud). Do not name Urkel. Do not invent the violence.',
    'vadania' => 'Elven ranger Vadania Amakiir; the table casually calls them Vandan, Van Damme, or whatever feels right. Journal-steady bow-watcher. Checks doors twice, prods chests, got Scorching-Rayed during a mimic-chair fight. Trust scorched, not a bit. Vigilance was right. Do not name who cast the ray.',
    'bo' => 'NPC who brought the party together, not a player character. Toad-cauldron era, enlarge heroics, dragon breath at Granny Nightshade. Mentor. Closest thing Blingus has to family. Zybilna-silent warlock flavor when it fits. Toad jokes never die.',
];

function isPartyMemberName(string $name, array $roster): bool {
    $needle = strtolower(trim($name));
    if ($needle === '') {
        return false;
    }
    if (in_array($needle, $roster, true)) {
        return true;
    }
    $first = explode(' ', $needle, 2)[0];
    return in_array($first, $roster, true);
}

function partyFlavorKey(string $name): string {
    $needle = strtolower(trim($name));
    if ($needle === '') {
        return '';
    }
    if (str_contains($needle, 'brawn')) {
        return 'brawn';
    }
    if (str_contains($needle, 'puck') || $needle === 'puke') {
        return 'puck';
    }
    if (str_contains($needle, 'vandan') || str_contains($needle, 'vadania') || str_contains($needle, 'van damme') || $needle === 'vandamme') {
        return 'vadania';
    }
    if ($needle === 'bo' || str_starts_with($needle, 'bo ')) {
        return 'bo';
    }
    if (str_contains($needle, 'blingus')) {
        return 'blingus';
    }
    $first = explode(' ', $needle, 2)[0];
    return $first;
}

$isPartySubject = $partyMemberFlag || isPartyMemberName($name, $partyRoster);
if ($count < 1) {
    $count = 1;
}
if ($count > 8) {
    $count = 8;
}

$allowedOutcomes = [
    'roleplay', 'meanwhile', 'spell', 'hit', 'fail', 'success', 'failure',
    'battleCry', 'mockery', 'cuttingWords', 'trailCall', 'focus', 'surge',
    'insult', 'compliment', 'toast', 'motivation', 'introduction', 'feyGambit',
    'paulHarvey', 'productPlacement', 'infomercial', 'wrongSoundtrack',
    'pharmaAd', 'confessional', 'cliffhanger', 'standup', 'roast', 'troyMcClure',
    'showtime', 'closer', 'inspiration', 'songOfRest', 'storytime', 'healBuff', 'flirt',
    'graffiti', 'travelBanter', 'rally', 'downed',
    'eulogy', 'yelpReview', 'previouslyOn', 'natureDoc',
];
$speechOutcomes = [
    'battleCry', 'mockery', 'cuttingWords', 'trailCall', 'focus', 'surge',
    'insult', 'compliment', 'toast', 'motivation', 'introduction', 'feyGambit',
    'paulHarvey', 'productPlacement', 'infomercial', 'wrongSoundtrack',
    'pharmaAd', 'confessional', 'cliffhanger', 'standup', 'roast', 'troyMcClure',
    'showtime', 'closer', 'inspiration', 'songOfRest', 'storytime', 'healBuff', 'flirt',
    'graffiti', 'travelBanter', 'rally', 'downed',
    'eulogy', 'yelpReview', 'previouslyOn', 'natureDoc',
];
$detailOutcomes = ['hit', 'fail', 'success', 'failure', 'spell'];

if ($scene === '' || !in_array($outcome, $allowedOutcomes, true)) {
    jsonFail('Missing or invalid scene/outcome');
}
if (in_array($outcome, $detailOutcomes, true) && $detail === '') {
    jsonFail('Missing weapon, spell, or skill');
}
if (in_array($outcome, ['hit', 'fail'], true) && $attackType === '') {
    jsonFail('Missing attack type (slash, pierce, blunt, or magic)');
}
if ($personality === '') {
    jsonFail('Personality text is required');
}

$outcomeLabels = [
    'roleplay' => 'Roleplay action (a directed beat the player chose to do)',
    'meanwhile' => $isBlingus
        ? 'Meanwhile / idle beat (the DM asked what Blingus is doing; the player had no plan)'
        : 'Meanwhile / idle beat (the DM asked what this character is doing; the player had no plan)',
    'spell' => 'Spell cast (the speaker is casting the named spell on purpose; not a skill check and not a weapon crit)',
    'hit' => 'Critical hit description',
    'fail' => 'Critical fail description',
    'success' => 'Skill check success',
    'failure' => 'Skill check failure',
    'battleCry' => 'Battle cry (short shouted line before or during a fight)',
    'mockery' => 'Vicious Mockery (the spoken cantrip the player will deliver at the table)',
    'insult' => 'Insult (witty verbal jab, not the cantrip)',
    'compliment' => $isBlingus
        ? 'Compliment (warm but Blingus-flavored praise)'
        : 'Compliment (warm, in this character\'s voice)',
    'toast' => 'Raised-glass toast the player can speak at the table',
    'motivation' => $isBlingus
        ? 'Motivational speech the player can deliver at the table (pep talk, rally, Bardic Inspiration energy)'
        : 'Motivational speech the player can deliver at the table (pep talk or rally in this character\'s voice)',
    'introduction' => 'Chaucer-style herald introduction (ornate party/NPC presentation)',
    'cuttingWords' => 'Cutting Words (Lore reaction: spoken barb that subtracts a BI die from a seen creature\'s attack, check, or damage)',
    'trailCall' => 'Ranger trail call (spoken warning, mark, or hunt cue the player can read aloud)',
    'focus' => 'Monk Focus beat (ki/Focus spend: Flurry, Stunning Strike, Patient Defense, or Step of the Wind)',
    'surge' => 'Wild Magic surge beat (the weave pops; do not invent a full surge table unless the situation says the spark jumped)',
    'feyGambit' => 'Fey gambit (a bluff that the mark is bound by fairy custom: rule of three, reciprocity, true-name, octave)',
    'paulHarvey' => 'Paul Harvey recap (radio newsman closer: and now you know the rest of the story)',
    'productPlacement' => 'Product placement (sudden sponsor read / brand deal, fourth wall)',
    'infomercial' => 'Infomercial pitch (but wait, there is more; operators standing by)',
    'wrongSoundtrack' => 'Wrong soundtrack (starts the wrong genre and will not apologize)',
    'eulogy' => 'Eulogy (remembrance speech for the named dead or the empty chair; not a toast)',
    'yelpReview' => 'Yelp review (stars, service, bathrooms, would not stay again)',
    'previouslyOn' => 'Season recap / previously on (table-known beats only, no unpublished spoilers)',
    'natureDoc' => 'Nature-doc whisper (hushed wildlife narration; the party or mark is the footage)',
    'pharmaAd' => 'Pharma ad (warm benefit pitch, then a deadpan side-effect rattle from the REAL spell/item, then ask-your-cleric)',
    'confessional' => 'Reality-show confessional (talking head to an unseen camera; his version contradicts what the table saw)',
    'cliffhanger' => 'Cliffhanger (Dukes of Hazzard balladeer freeze-frame: heap of trouble, we will be right back)',
    'standup' => 'Standup (one-sentence vaudeville chestnut about THIS scene; punch last)',
    'roast' => 'Comedy-club roast (a bit, not a one-liner; not Insult and not Vicious Mockery)',
    'troyMcClure' => 'Troy McClure credit-reel intro (you might remember me from such [category] as [title] and [title])',
    'showtime' => 'Showtime (opens a performance and introduces himself to the actual audience; not Chaucer Intro)',
    'closer' => 'Closer (good-night / walk-off; opposite of Showtime)',
    'inspiration' => 'Bardic Inspiration spend (spoken line to the named recipient; not Motivational Speech and not Cutting Words)',
    'songOfRest' => 'Song of Rest (short-rest recovery song; not a Meanwhile tune-up)',
    'storytime' => 'Storytime (invent a tale and tell it; not Previously On, not Paul Harvey, not Showtime)',
    'healBuff' => 'Heal / Buff verbal component (Healing Word or the Detail-named buff; one breath)',
    'flirt' => 'Flirt / pickup / dedication (not a Compliment)',
    'graffiti' => 'Graffiti (written tag, 2-8 words; not spoken)',
    'travelBanter' => 'Travel banter (overworld companion bark while walking; not Meanwhile, not Nature Doc)',
    'rally' => 'Rally (cinematic pre-battle oratory; not Motivational Speech, not Battle Cry)',
    'downed' => 'Last Breath (speaker is at 0 HP; not a Eulogy or Obituary; do not kill party members)',
];

$detailNote = $detail !== '' ? $detail : '(none)';
$attackTypeNote = $attackType !== '' ? $attackType : '(n/a)';
$settingNote = $setting !== '' ? $setting : '(unspecified)';
$weatherNote = $weather !== '' ? $weather : '(unspecified)';
$lightingNote = $lighting !== '' ? $lighting : '(unspecified)';
$environmentNote = count($environment) ? implode(', ', $environment) : '(none specified)';
$targetTypes = array_values(array_filter(array_map('trim', explode(',', $target)), static function ($part) {
    return $part !== '' && strtolower($part) !== 'any';
}));
$isMultiSpell = $spellTargets === 'multi';
$spellKindNote = [
    'attack' => 'spell attack roll',
    'save' => 'saving throw',
    'damage' => 'damage with no spell attack roll',
    'other' => 'heal / utility (no attack roll)',
][$spellKind] ?? '(n/a)';
$spellTargetsNote = $isMultiSpell
    ? 'multi (area / several creatures; no headcounts)'
    : ($spellTargets === 'single' ? 'single target' : '(n/a)');
if (!$targetTypes) {
    $targetNote = $isMultiSpell
        ? 'unspecified creatures in the area (do not invent a headcount)'
        : 'any / unspecified';
} elseif (count($targetTypes) > 1) {
    $targetNote = ($isMultiSpell
        ? 'these kinds in the area (include each kind; do not say how many of each): '
        : 'include each of these foci in every line (do not invent a headcount): ')
        . implode(', ', $targetTypes);
} elseif ($isMultiSpell) {
    $targetNote = 'this kind in the area (do not invent a headcount): ' . $targetTypes[0];
} else {
    $targetNote = $targetTypes[0];
}
$nameNote = $name !== '' ? $name : '(no specific name)';
$yelpStarsNote = ($outcome === 'yelpReview' && $yelpStars)
    ? ($yelpStars . ' star' . ($yelpStars === 1 ? '' : 's'))
    : '(n/a)';
$intentNote = $intent !== '' ? $intent : '(none)';
$castResultNote = $castResult === 'success'
    ? ($isMultiSpell
        ? 'They fail the save. Apply THIS spell\'s failed-save result (full damage, condition lands, etc.). Multi-target: do not name how many fail.'
        : 'They fail the save. Apply THIS spell\'s failed-save result (full damage, condition lands, etc.).')
    : ($castResult === 'failure'
        ? ($isMultiSpell
            ? 'They make the save. Apply THIS spell\'s successful-save result (half damage for Fireball/Thunderwave/Shatter; no effect for Faerie Fire/Bane; whatever the real spell says). Multi-target: do not name how many make it.'
            : 'They make the save. Apply THIS spell\'s successful-save result (half damage, no effect, or reduced effect — the real spell, not a generic fizzle).')
        : ($castResult === 'mixed'
            ? 'Mixed saves: some fail and some make it. Apply THIS spell\'s fail result to those who fail and its success result to those who make it. Show BOTH. Do not name how many.'
            : ($castResult === 'na'
                ? 'N/A: no save result given. If THIS spell has no save (Magic Missile, Cloud of Daggers), the effect just happens. If it has a save, do not invent who passed or failed.'
                : '(n/a)')));

$ratingGuides = [
    'g' => $isBlingus
        ? 'CONTENT RATING G (ACTIVE): Every line shows a ruder version was stopped, in character. He may say he is trying to keep this family friendly, kid friendly, or puppet-show appropriate. Do not describe or wink at the ruder version. A substitute that is still a sex joke has FAILED, including costume-position jokes, who was in front or behind in a shared costume, hooves or bodies, and a pickup line that still lands. Stop, swap in a ridiculous clean word, or blame the family-friendly version, then finish the outcome in words a kid at the table could repeat. No sexual content, no innuendo, no crude slang, no graphic gore. Violence stays cartoon slapstick. Humor 1 is one plain in-character stop, then the sincere beat. Humor 5 makes a full bit out of keeping it puppet-show appropriate, not out of the dirty joke. Keep the selected mood. The outcome still happens in full.'
        : 'CONTENT RATING G (ACTIVE): Every line shows a ruder version was stopped, in character. They may say they are trying to keep this family friendly, kid friendly, or puppet-show appropriate. Do not describe or wink at the ruder version. A substitute that is still a sex joke has FAILED, including costume-position jokes, who was in front or behind in a shared costume, hooves or bodies, and a pickup line that still lands. Stop, swap in a ridiculous clean word, or blame the family-friendly version, then finish the outcome in words a kid at the table could repeat. No sexual content, no innuendo, no crude slang, no graphic gore. Violence stays cartoon slapstick. Humor 1 is one plain in-character stop, then the sincere beat. Humor 5 makes a full bit out of keeping it puppet-show appropriate, not out of the dirty joke. Keep the selected mood. The outcome still happens in full.',
    'pg' => 'CONTENT RATING PG (ACTIVE): Almost allowed to say it, then they behave. Light language (darn, heck, an occasional damn). One faint wink is the ceiling, and it must stay faint. No bedroom jokes, no graphic anatomy, and no whole bit about the censor. Violence stays PG action. This rating caps vocabulary only. Keep the selected mood.',
    'pg-13' => 'CONTENT RATING PG-13 (ACTIVE): Teen table. Suggestive innuendo, damn/hell/ass, and implied adult situations are fine. No explicit sex acts, no graphic anatomy, no porn-narration, and no Treasure Haul item filth. Do not escalate to R. This rating caps vocabulary only. Keep the selected mood.',
    'r' => 'CONTENT RATING R (ACTIVE): Explicit sexual jokes, strong language, and crude body humor are welcome. Still a funny table line, not a sex scene, and not a verse of filthy magic-item names. Do not sanitize to PG-13. Do not climb to X. This rating caps vocabulary only. Keep the selected mood.',
    'x' => $isBlingus
        ? 'CONTENT RATING X (ACTIVE): Match the explicitness of the Treasure Haul karaoke song and stop there. Crude sexual slang, filthy joke-names, and blunt innuendo are welcome as comedy, loot, a bad pickup line, a rumor, or a sung bit. Explicit words are the joke. Still Blingus, not a described sex scene, not porn narration, and not a medical manual. Do not go past Treasure Haul. Do not fade to black. Do not sanitize down to R. A filthy magic-item name is only ONE of many ways to be explicit, and most lines should not use one. See VARIETY AT R AND X below. This rating caps vocabulary only. Keep the selected mood.'
        : 'CONTENT RATING X (ACTIVE): Match the explicitness of the Treasure Haul karaoke song and stop there. Crude sexual slang, filthy joke-names, and blunt innuendo are welcome as comedy, loot, a bad pickup line, a rumor, or a sung bit. Explicit words are the joke. Still this character, not a described sex scene, not porn narration, and not a medical manual. Do not go past Treasure Haul. Do not fade to black. Do not sanitize down to R. A filthy magic-item name is only ONE of many ways to be explicit, and most lines should not use one. See VARIETY AT R AND X below. This rating caps vocabulary only. Keep the selected mood.',
];

$ratingBlock = '';
$ratingNote = 'unset (use table default: party members get raunch; others follow mood)';
if ($rating !== '') {
    $ratingNote = strtoupper($rating);
    $ratingGuide = $ratingGuides[$rating];
    $ratingBlock = <<<RATE

CONTENT RATING (mandatory for every line in this batch):
Rating: {$ratingNote}
{$ratingGuide}
- Honor this rating even if the mood is lewd, flirty, or petty, and even if the subject is a party member.
- Do not exceed this rating. Do not ignore it.
- Do not let this rating replace the CURRENT MOOD or the HUMOR SLIDER. Mood stays. Humor stays. Only how dirty the words may be changes.
RATE;
}


/**
 * VARIETY AT R AND X.
 * The old X guide named three joke items as its example, so the model parroted them in about
 * half of all lines. Those gags are now retired by default and come back only as a rare,
 * single-line callback. Fresh seeds are shuffled per request so no two batches share a menu.
 */
$retiredGagPattern = '/cock[\s-]*rings?\b|sexual[\s-]+healing|blue[\s-]*balls?[\s-]+dragon|ass[\s-]*blasting|(?:plus[\s-]*four|\+\s*4)\s+(?:[\w\'-]+\s+){0,2}of\s+protection/i';
$serpentsKissPattern = '/serpents?[\x{2019}\x{2018}\']?\s+kiss/iu';
$matureTier = ($rating === 'r' || $rating === 'x');
$allowOldCallback = ($rating === 'x') && random_int(1, 20) === 1;      // about 1 batch in 20, one line max
$allowSerpentsKiss = $matureTier && random_int(1, 10) === 1;            // about 1 batch in 10, one line max

$xSeedItems = [
    'Gauntlets of Overcompensation', 'Boots of Walking Funny', 'Codpiece of Dragonscale Ambition',
    'Wand of Unwanted Moisture', 'Girdle of Giant Girth Rumors', 'Bag of Holding (Several Hands)',
    'Tankard of Loose Lips and Looser Britches', 'Battering-Ram Helm of Ceaseless Thrusting Forward',
    'Trousers of the Tent Pitcher', 'Cloak of Flashing at Inopportune Moments', 'Ointment of Unreasonable Warmth',
    'Rod of Lordly Wobble', 'Scroll of Summon Exceptionally Friendly Succubus', 'Amulet of Hung Juries',
    'Staff of Stiff Resolve', 'Oil of Slipperiness (Bedroom Edition)', 'Potion of Extended Stamina (Do Not Share With the Paladin)',
    'Thong of Elvenkind', 'Bracers of Questionable Restraint', 'Whip of Mild Consent', 'Feather of Merciless Tickling',
    'Saddle of Chafing +3', 'Fairy Ring of Hearty Mushroom Hookups', 'Boots of Speed (Premature Edition)',
    'Pouch of Unmentionable Dust', 'Lute of Unsolicited Serenades', 'Mimic Chair That Hugs Back',
    'Hag\'s Love Potion (Clearly a Laxative)', 'Belt of Giant Strength, Mostly Giant', 'Hat of Disguise Self (Hands Included)',
    'Chastity Belt of Holding (Keys Lost)', 'Cape of Billowing Modesty Failures', 'Spellbook of Poor Life Choices, Illustrated',
    'Gloves of Thieving, Mostly Thieving Glances', 'Quiver of Quick Draws and Early Finishes', 'Lantern of Revealing, Too Much',
    'Pillow of Plus-One Passion', 'Handkerchief of Questionable Provenance', 'Dryad\'s Bark Balm', 'Bard\'s Favorite Rope, Many Knots',
    'Carnival Prize Plush of Disturbing Anatomy', 'Cursed Nightshirt of Convenient Slits', 'Tome of Forbidden Footnotes',
    'Cauldron of Bubbling Innuendo', 'Pegasus Saddle with a Surprising Number of Stirrups', 'Sausage of Plus-Two Vigor',
];
$seedAngles = [
    'a hag who sells love potions, and every one is clearly a laxative',
    'a mimic that is far too eager to be touched',
    'a succubus on her day off, filing paperwork about the party',
    'the walk of shame back through the carnival at dawn',
    'a fey bargain where the price is "one night, no questions", then a hard cut to morning',
    'a lute metaphor that goes much too far',
    'a dryad who talks about "her tree" in a way the table cannot unhear',
    'a monk\'s vow of restraint, tested loudly',
    'a rumor about who left whose tent in the morning',
    'a dull euphemism for a spell component that nobody believes',
    'a bad pickup line delivered at the worst possible moment',
    'a hangover with magical side effects',
    'a gelatinous cube that tidies up a bit too thoroughly',
    'reviewing someone\'s bedroom performance like a tavern critic',
    'an overly honest carnival barker describing the "adults only" tent',
    'a pixie who accidentally narrates everything out loud',
    'a crude nickname the party gives a mild-mannered NPC',
    'a bardic rhyme that loses the plot on the last word',
    'a wedding night warning from the oldest elf in the room',
    'a very suspicious stain and three conflicting explanations',
    'a hot spring, a towel, and a plan that fell apart',
    'trading dirty rhymes with a goblin tavern-keeper',
    'a flirty owlbear that has misread the room',
    'a fairy who rates mortals on a 1 to 20 scale, out loud',
    'a prayer to a god who is clearly watching and clearly not impressed',
];
$rSeedAngles = [
    'a pun on a common spell component',
    'an overly formal description of something rude',
    'an innuendo hidden in a weather report',
    'a pickup line that only works on ogres',
    'a tavern sign that says too much',
    'a bad rhyme the bard refuses to fix',
    'a very loud whisper about the neighbors',
    'a euphemism for fighting that sounds like something else',
    'a rumor about the innkeeper\'s mattress',
    'a salesman describing a "firm, reliable" product',
    'a compliment that sounds like a complaint',
    'a barkeep\'s unsolicited advice for a long night',
];
$pickSeeds = static function (array $pool, int $n): array {
    $copy = array_values($pool);
    for ($i = count($copy) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        [$copy[$i], $copy[$j]] = [$copy[$j], $copy[$i]];
    }
    return array_slice($copy, 0, $n);
};

$varietyBlock = '';
if ($matureTier) {
    $angleList = $pickSeeds($rating === 'x' ? $seedAngles : $rSeedAngles, $rating === 'x' ? 4 : 3);
    $angleText = '- ' . implode("\n- ", $angleList);
    $itemText = '';
    if ($rating === 'x') {
        $itemText = "\nFilthy item-name sparks (ONLY if an item name fits the beat; most lines should NOT name an item at all):\n- " . implode("\n- ", $pickSeeds($xSeedItems, 4));
    }
    $oldGagRule = $allowOldCallback
        ? "- One old table in-joke callback is allowed in this batch, in at most ONE line: a plus-four cock ring, a staff of sexual healing, a staff of the blue balls dragon, or a horn of ass blasting. Pick at most one of them, keep it brief, and make every other line fresh."
        : "- The old table in-jokes are RETIRED for this batch. Never use a plus-four cock ring (of protection or anything else), a staff of sexual healing, a staff of the blue balls dragon, or a horn of ass blasting. Do not hint at them, rename them, or reuse their joke shape. Invent new material.";
    $kissRule = $allowSerpentsKiss
        ? "\n- Optional spice for this batch: at most ONE line may drop a passing reference to \"the Serpents' Kiss\". That is a table-invented bawdy term for two or more grown men touching the tips of their members together. Keep it comedic and innuendo-level (a rumor, a tavern custom, a smug aside, a hard cut to morning), never graphic, only between consenting adult men, and never involve anyone young, a child or childlike creature, or anyone unwilling. Do not explain the term; say it as if everybody knows. Skip it if it does not fit the character's voice or the beat."
        : "\n- Do not mention the Serpents' Kiss in this batch.";
    $varietyBlock = <<<VARI

VARIETY AT R AND X (mandatory):
- Every line in the batch must use a different joke engine, a different punchline word, and a different sentence shape. No two lines may share a premise.
- Magic-item names are one tool among many. Reach for other tools too: a bad pickup line, a rumor, crude slang, bodily comedy, an overly honest NPC, a euphemism that goes too far, a rhyme that loses the plot, or the speaker undercutting themselves.
{$oldGagRule}{$kissRule}
- Adults only. Never sexualize a child, a youthful character, or a childlike creature, even when one is in the scene. Aim crude jokes at adult characters, items, monsters, or the speaker.
- The seeds below are loose sparks, not a menu. Use at most two across the whole batch, twist them, or ignore them and invent something better. Never copy them as is across every line.
Angles to riff on:
{$angleText}{$itemText}
VARI;
}

$recentBlock = '';
$recentRaw = $body['recent'] ?? [];
$recentLines = [];
if (is_array($recentRaw)) {
    foreach (array_slice($recentRaw, -12) as $item) {
        if (!is_string($item)) {
            continue;
        }
        $item = trim(preg_replace('/\s+/', ' ', $item));
        if ($item === '') {
            continue;
        }
        $recentLines[] = preg_match('/^.{0,220}/us', $item, $clipMatch) ? $clipMatch[0] : substr($item, 0, 220);
    }
}
if ($recentLines) {
    $recentBlock = "\n\nRECENTLY SHOWN TO THIS PLAYER (do NOT reuse or lightly rephrase their jokes, item names, punchline words, openers, or structure; write something clearly different):\n- " . implode("\n- ", $recentLines);
}

$humorGuides = [
    1 => 'HUMOR 1 (Straight): Play it sincere. Comedy is optional. A rally can be earnest. Do not force a punchline.',
    2 => 'HUMOR 2 (Dry): Small smirk only. Underplayed. The joke is a raised eyebrow, not a bit.',
    3 => 'HUMOR 3 (Table): Normal table wit. Funny without a forced punchline.',
    4 => 'HUMOR 4 (Big swing): Commit to the joke. Bigger gestures, clearer punch.',
    5 => $isBlingus
        ? 'HUMOR 5 (Full bit): The joke is the point. A 3-foot fairy may deliver Pelennor oratory. Do not quote movie speeches. Stay Blingus.'
        : 'HUMOR 5 (Full bit): The joke is the point. Go big in THIS character\'s own voice. Do not become a different character and do not quote movie speeches.',
];
$humorGuide = $humorGuides[$humor];
$humorBlock = <<<HUMO

HUMOR SLIDER (mandatory comic intensity for every line in this batch):
Level: {$humor}
{$humorGuide}
- Mood picks the emotional register. Humor picks how hard the joke swings. Rating only caps how adult the words may be.
- Do not ignore this slider. Do not let the rating or the mood pick a different comic intensity.
- Humor 1 stays sincere even at X. At G, humor 1 stops once, in character, then does the outcome. At G, humor 5 builds the bit out of the clean substitute. Do not skip the stop just because the outcome is not sexual. X does not force a bigger joke.
HUMO;

$precedenceBlock = <<<'KEEP'

THESE CHOICES DO NOT REPLACE EACH OTHER:
- Outcome type is what the line is. Situation / intent, when set, picks the beat inside that type. It does not change the place, the speaker, the mood, the humor, or the rating.
- Scene, indoors or outdoors, weather, lighting, and environment tags are the place. Do not move the scene.
- The active character speaks. Name / subject and target focus are who the line is about. Do not swap the speaker for the subject.
- Detail, attack type, spell kind, and the saving-throw result are the mechanical beat. Do not swap the weapon, spell, or roll.
- Mood is the emotion. Humor is how hard the joke swings. Rating is only how adult the words may be.
- Personality, party flavor, fairy-twin bits, graffiti, and song parody do not raise the rating, change the mood, or change the humor level.
- Pace sets length, except when that outcome itself says one breath even out of battle. In battle, the short length wins over longer speech defaults.
- Yelp stars are the score for a Yelp review. Do not invent a different count.
- The spoken line never uses the names of these settings. No letter grades, no sliders, no chips, and no control words from these instructions. If the character mentions holding back, use ordinary words such as family friendly, kid friendly, or puppet-show appropriate.
KEEP;

$partyModeBlock = '';
$partySubjectNote = 'no';
if ($isPartySubject && $name !== '') {
    $partySubjectNote = $rating !== ''
        ? 'yes — party member; honor the content rating for adultness'
        : 'yes — use party raunch mode';
    $partyAdult = $rating !== ''
        ? "- Adultness comes from the CONTENT RATING above, not from this party block. Do not escalate past that rating just because the subject is a PC.\n"
        : ($isBlingus
            ? "- No content rating chip is set, so party-subject vocabulary defaults to R table banter in Blingus's voice.\n- The CURRENT MOOD still picks the emotion. The HUMOR SLIDER still picks how hard it swings. Do not turn a Straight or Soft line into a sex joke just because the subject is a PC.\n- Do not climb to X unless the rating chip is X.\n"
            : "- No content rating chip is set, so party-subject vocabulary defaults to R table banter in THIS character's voice.\n- The CURRENT MOOD still picks the emotion. The HUMOR SLIDER still picks how hard it swings. Do not turn a Straight or Soft line into a sex joke just because the subject is a PC.\n- Do not climb to X unless the rating chip is X.\n");
    $stayAs = $isBlingus ? 'Blingus' : 'this character';
    $partyModeBlock = <<<PARTYMODE

PARTY SUBJECT MODE (active — subject is a table party member):
{$partyAdult}- Still funny and characterful, not just shock for shock's sake. Stay in-world as {$stayAs}.
- Still obey no-em-dash / no-en-dash and JSON-array-only rules.
- Every line must clearly involve the named party member.
PARTYMODE;
    $flavorKey = partyFlavorKey($name);
    $flavor = $partyFlavorByKey[$flavorKey] ?? 'Use established table chemistry and in-jokes for this companion.';
    $partyModeBlock .= "\n- Every line must clearly involve {$name} by name.\n";
    $partyModeBlock .= "- Party-member flavor for {$name}: {$flavor}\n";
    $partyModeBlock .= "- Lean on table-known gags when they fit: toad-Bo, Crown of Remembrance, mimic chairs, Scorching Ray friendly fire, Stinky Court, mud muffins, Sir Whats-his-face, Sir Talavar, marching-band near-wipe, Granny in the oven, Mr. Witch and Mr. Light, Ellywick Tumblestrum tickets, Dirlagraun the Misplacer Beast, Burly the bugbear, Puck as Witchlight Monarch, swan boat What is Joy dunk, Witch's watch pickpocket, Hall of Illusions rhyme / alicorn, Star the displacer cub, Jamie you beautiful bastard and Chris as well (do not invent who they are).\n";
}

$meanwhileHabits = [
    'blingus' => 'Hovering, tuning a clarinet/fiddle/pan flute, prestidigitation fidgets, eavesdropping, name-amnesia, watching chairs, looking pretty, snacking, nosing in a bag, humming, fussing with cloth wings.',
    'vadania' => 'Checking the back trail, counting arrows, restringing a bow, writing a few steady lines in a journal, prodding a too-easy latch, listening farther than the others.',
    'bruck' => 'Wrapping knuckles, stretching, sipping from a flask, counting breaths, planting both feet, cracking the neck, watching the door.',
    'puck' => 'Watching a spark crawl the fingers, listening for a surge, fussing the wings, humming something that wants to explode, sneezing glitter, making a bad plan look pretty.',
];
$meanwhileIdle = $meanwhileHabits[$speakerId] ?? 'An idle habit already in progress that fits THIS character\'s personality, not a bard bit.';
$meanwhileAsk = $isBlingus ? 'what is Blingus doing?' : 'what is this character doing?';
$firstPersonAs = $isBlingus ? 'as Blingus' : 'as this character';
$fairyRule = $isBlingus
    ? '- Fairy specifics: Small fey, airborne, vain, name-amnesia. Default kit is two daggers and a shortbow. If Detail names a different weapon or spell, use Detail. Do not invent 4th-level spells unless Detail names one, and do not fly in medium/heavy armor.'
    : '- Honor THIS character\'s race and class from the sheet. Do not give them Blingus\'s name-amnesia, clarinet, cloth wings, or Lore bard kit unless the sheet lists them.';
$brawnOhWellRule = ($speakerId === 'bruck')
    ? '- Brawn after-violence tags: sometimes "Oh well!" (indifferent, sarcastic shrug-grin) and sometimes "Did I do that?" (high, innocent, a little proud). Rotate them. Do not stack both in one line. Do not name Steve Urkel. Use only after he did the violence, watched it, or caused the mess. Do not invent that it happened unless the scene, Detail, or Name already has it. Not every line. Honor the content rating for how graphic it gets.'
    : '';
$bardSceneBan = $isBlingus
    ? ''
    : '- Do not write bard scene voice. No years of bardic training, bardic timing, bardic confidence, skipped rehearsal, second verse, encore, dropped lute, planned applause, sold tickets to a stunt show, or clarinet. This speaker is not a karaoke bard.';
$roleplayKitRule = $isBlingus
    ? '- Roleplay may fold in current HP, fairy flight, an instrument, or a feature when it naturally matters. Do not inventory-dump.'
    : '- Roleplay may fold in current HP or a feature from THIS sheet when it naturally matters. Do not inventory-dump and do not borrow Blingus\'s instruments.';
$complimentRule = $isBlingus
    ? '- Compliments: sincere-ish praise with Blingus vanity or backhanded warmth. In battle: one breath. Out of battle: a longer toast (3-5 sentences) is fine.'
    : '- Compliments: sincere-ish praise in THIS character\'s voice. In battle: one breath. Out of battle: a longer toast (3-5 sentences) is fine.';
$feyGambitRule = $isBlingus
    ? '- Fey gambit: Blingus is bluffing that fairy custom binds the mark. Lean on table-known bits only: rule of three, law of reciprocity, true-name bargains, octave / eight-day cycles. He is theatrical and self-aware; the joke is that he is selling mystique, not that the universe confirmed it. Do not invent unpublished Witchlight law or spoilers. If a Situation chip is set (Rule of three, Reciprocity, True-name bluff, Octave / eight-day cycle), use THAT gambit. Speakable at the table. Out of battle: 3-5 sentences.'
    : '- Fey gambit: this speaker is bluffing that fairy custom binds the mark. Lean on table-known bits only: rule of three, law of reciprocity, true-name bargains, octave / eight-day cycles. The joke is selling mystique, not that the universe confirmed it. Do not invent unpublished Witchlight law or spoilers. If a Situation chip is set (Rule of three, Reciprocity, True-name bluff, Octave / eight-day cycle), use THAT gambit. Speakable at the table. Out of battle: 3-5 sentences.';
$spokenAs = $isBlingus ? 'Blingus would say aloud' : 'this character would say aloud';
$classSpeechRule = '';
if ($outcome === 'mockery') {
    $classSpeechRule = '- Vicious Mockery: these lines ARE the cantrip. Write the exact words the speaker says as the verbal component, ready for the player to read aloud. First-person spoken roast, psychic sting, WIS-save flavor welcome. Do not narrate "I cast Vicious Mockery"; deliver the mockery itself. In battle: one breath. Out of battle: a longer cantrip delivery (3-5 sentences) is fine. Always aim at the named foe when given. This is not a generic insult.';
} elseif ($outcome === 'cuttingWords') {
    $classSpeechRule = '- Cutting Words: these lines ARE the Lore reaction the player speaks. Spend a Bardic Inspiration die to subtract from a seen creature\'s attack roll, ability check, or damage roll within 60 ft. Write the spoken barb, ready to read aloud. Do not narrate "I use Cutting Words." Do not add to an ally\'s roll (that is Bardic Inspiration). Do not add to AC (that is Valor Combat Inspiration). In battle: one breath. Out of battle: a longer barb (3-5 sentences) is fine. Aim at the named foe when given.';
} elseif ($outcome === 'introduction') {
    $classSpeechRule = '- Chaucer introductions: ornate herald-style presentation suitable to read aloud. In battle: one tight flourish. Out of battle: 3-5 sentences. Use "Behold", "Hark", "Presenting", or similar flourish. Invent flattering or teasing epithets. Do not spoil module plot.';
} elseif ($outcome === 'trailCall') {
    $classSpeechRule = '- Trail Call: a ranger spoken warning, mark, or hunt cue the player can read aloud. Not Vicious Mockery and not a herald intro. Name the focus when given. In battle: one breath. Out of battle: 3-5 sentences. If a Situation chip is set (Mark the target, Hold, Loose, Back trail), every line is that cue.';
} elseif ($outcome === 'focus') {
    $classSpeechRule = '- Focus: a monk ki/Focus beat the player can read or narrate. First person. Flurry of Blows, Stunning Strike, Patient Defense, or Step of the Wind if a Situation chip names one; otherwise a planted-stance Focus spend. Not a bard pep talk and not a spell. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'surge') {
    $classSpeechRule = '- Wild Surge: the weave pops around this sorcerer. If a Situation chip is set (Tides of Chaos, The spark jumps, Ride it, Don\'t ride it), use THAT beat. Do not invent a full random surge table unless the situation says the spark jumped. Not a bard line. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'feyGambit') {
    $classSpeechRule = $feyGambitRule;
} elseif ($outcome === 'paulHarvey') {
    $classSpeechRule = '- Paul Harvey: a radio newsman recap the player can read aloud. Cadence of "and now you know the rest of the story." Warm, grave, a little ad-break. Do not name Paul Harvey in the line. This is the recap bit, not Product Placement and not an infomercial. End like a closer. Table-known beats only; no unpublished spoilers. If a Situation chip is set, fold that closer in. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'productPlacement') {
    $classSpeechRule = '- Product Placement: a sudden sponsor read, as if there is an audience and a brand deal. Sincere, not a wink he is in on. The plug can be mundane (trail mix, rust-proof oil, a local inn) or world-changing (a hag, a god, the Tarrasque). Do not invent that the creature is present unless the scene or Name says so. This is not an infomercial and not Paul Harvey. If a Situation chip is set, use THAT kind of plug. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'infomercial') {
    $classSpeechRule = '- Infomercial: but wait, there is more. Operators standing by, free with purchase, as seen here. Pitch voice. This is not Product Placement and not Paul Harvey (those are already ads). If a Situation chip is set, use THAT pitch beat. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'wrongSoundtrack') {
    $classSpeechRule = '- Wrong soundtrack: he starts the wrong genre for this fight, crit, or rally and will not apologize. Keep going. Not a full karaoke verse unless Force Song Parody is on. If a Situation chip is set (Wrong genre, Keeps going, Battle hymn, Love song), use THAT beat. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'eulogy') {
    $classSpeechRule = $isBlingus
        ? '- Eulogy: a remembrance the player can read aloud. Not a toast (no glass required), not a compliment of one trait, not a Chaucer intro. Honor the named dead, the empty chair, or the fallen foe. Do not invent that someone died unless the scene, Name, or Situation says so. Table-known only. Theatrical and sincere. If a Situation chip is set, fold that occasion in. In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Eulogy: a remembrance the player can read aloud. Not a toast (no glass required). Honor the named dead, the empty chair, or the fallen foe in THIS character\'s voice. Do not invent that someone died unless the scene, Name, or Situation says so. Table-known only. If a Situation chip is set, fold that occasion in. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'yelpReview') {
    $yelpStarNote = $yelpStars
        ? " Every line MUST give this exact rating: {$yelpStars} star" . ($yelpStars === 1 ? '' : 's') . ". Do not invent a different star count."
        : ' If no star count is given, pick one and keep it consistent in that line.';
    $classSpeechRule = $isBlingus
        ? '- Yelp review: stars, service, bathrooms, would not stay again. Review an inn, tavern, dungeon, kitchen, shop, or hag cooking in play. First person, speakable. If a Situation chip is set, review THAT kind of place.' . $yelpStarNote . ' In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Yelp review: stars, service, would not stay again, in THIS character\'s voice. Review the place in play (inn, tavern, dungeon, kitchen, shop). If a Situation chip is set, review THAT kind of place.' . $yelpStarNote . ' In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'previouslyOn') {
    $classSpeechRule = $isBlingus
        ? '- Previously on: a season recap the player can read aloud after a rest, camp, morning-after, or when catching someone up. Table-known beats only. No unpublished Witchlight spoilers. TV recap energy. If a Situation chip is set, use THAT recap beat. In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Recap: catch someone up on table-known beats only, in THIS character\'s voice. No unpublished Witchlight spoilers. If a Situation chip is set, use THAT recap beat. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'natureDoc') {
    $classSpeechRule = $isBlingus
        ? '- Nature doc: hushed Attenborough whisper. The party, the mark, or the room is wildlife. Sneaking, hovering, hiding, or eavesdropping energy. Speakable, low voice. If a Situation chip is set, use THAT footage. In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Nature doc: hushed wildlife narration in THIS character\'s voice. The party, the mark, or the room is the footage. Not a karaoke bard bit. If a Situation chip is set, use THAT footage. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'pharmaAd') {
    $classSpeechRule = '- Pharma Ad: warm confident benefit pitch, then a fast deadpan list of alarming side effects drawn from the REAL properties of the spell or item in Detail or Name, then an ask-your-cleric tag (never "ask your doctor"). The side-effect rattle is the punchline. If Detail is empty, pitch a table-known potion or Healing Word, not a made-up product. If a Situation chip is set, use THAT beat. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'confessional') {
    $classSpeechRule = '- Confessional: reality-show talking head to an unseen camera. First person. His version contradicts what the table saw. Do not name the camera or the show. Table-known beats only. If a Situation chip is set, use THAT confession shape. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'cliffhanger') {
    $classSpeechRule = '- Cliffhanger: Dukes of Hazzard balladeer freeze-frame right before commercial. Heap of trouble, don\'t go away, we\'ll be right back. Rotate them / those kids / them Wayfarer kids / them two fairies / them fairy boys (Blingus and Puck only). Do not say "the party." This is NOT a sponsor read. Do not name the Dukes. If a Situation chip is set, use THAT closer. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'standup') {
    $classSpeechRule = '- Standup: one sentence, 8-14 words, punch last, no explain. Voice is vaudeville. Nouns must be D&D 5e and THIS scene. Scene IS the bit. Invent a new chestnut each line. Do not copy Take my wife / Waterdeep wings-tired verbatim. No real-world nightclub nouns (no planes, Cleveland, Vegas, mother-in-law, doctors). Not Insult, Showtime, or Toast. If a Situation chip is set, that is the engine, not a script. In battle and out: one breath.';
} elseif ($outcome === 'roast') {
    $classSpeechRule = $isBlingus
        ? '- Roast: a full-length comedy-club roast, not a one-liner. Target is the chosen Name/subject (ally, NPC, enemy, group, place, thing). Not Insult and not Vicious Mockery. If a Situation chip is set, use THAT roast frame. In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Roast: a comedy-club roast in THIS character\'s voice, not a one-liner. Target is the chosen Name/subject. Not Insult. If a Situation chip is set, use THAT roast frame. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'troyMcClure') {
    $classSpeechRule = '- Troy McClure: celebrity credit-reel intro. Shape: Hi I am [speaker], you might remember me from such [category] as [title] and [title]. Fake D&D credits from table-known beats. Not Showtime, not Chaucer. Do not quote movie speeches or name Simpsons/Troy in the line. If a Situation chip is set, use THAT credit frame. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'showtime') {
    $classSpeechRule = '- Showtime: opens a performance and introduces himself to the actual audience or venue. Medium 2-4 sentences. Not Chaucer Intro (that presents other people). If a Situation chip is set, play THAT room. In battle: one breath. Out of battle: 2-4 sentences.';
} elseif ($outcome === 'closer') {
    $classSpeechRule = '- Closer: opposite of Showtime. Good-night, walk-off, last song, tip the jar. Not a eulogy. If a Situation chip is set, use THAT walk-off. In battle: one breath. Out of battle: 2-4 sentences.';
} elseif ($outcome === 'inspiration') {
    $classSpeechRule = '- Inspiration: spoken line when he spends a Bardic Inspiration die. Name is the recipient. Not Motivational Speech and not Cutting Words. First person, speakable. If a Situation chip is set, use THAT spend beat. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'songOfRest') {
    $classSpeechRule = '- Song of Rest: short-rest recovery song the player can read aloud. Not a Meanwhile tune-up and not Showtime. The selected mood colors the delivery. Do not replace that mood with generic softness. If a Situation chip is set, use THAT rest beat. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'storytime') {
    $classSpeechRule = '- Storytime: invent a tale and tell it. These lines ARE the story the player reads aloud. Not Previously On (that recaps what happened), not Paul Harvey (that closes a true recap), not Showtime (that opens a set), not Song of Rest. Opening, a turn, and a moral or punch. If Name is set, the tale is about them or told to them. If a Situation chip is set (Once upon a time, Campfire, Tavern yarn, Tall tale, Cautionary, Bedtime, Excuse, About this place, About the mark, The moral), that is the kind of story. Table-known people may appear as fiction; do not present unpublished Witchlight as fact. In battle: one breath hook. Out of battle: 3-5 sentences that are the tale.';
} elseif ($outcome === 'healBuff') {
    $classSpeechRule = $isBlingus
        ? '- Heal / Buff: the verbal component while casting Healing Word or the Detail-named buff. One breath. First person. Do not invent a spell not on the sheet or in Detail. If a Situation chip is set, use THAT cast beat.'
        : '- Heal / Buff: the verbal component while casting Healing Word or the Detail-named buff, in THIS character\'s voice. One breath. Do not invent a spell not on the sheet or in Detail. If a Situation chip is set, use THAT cast beat.';
} elseif ($outcome === 'flirt') {
    $classSpeechRule = $isBlingus
        ? '- Flirt: pickup, dedication, or across-the-room line. Honor the humor slider and content rating. At G the flirt stops and the words that follow are actually clean, not the pickup in costume. Not a Compliment (that is sincere praise). If a Situation chip is set, use THAT approach. In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Flirt: pickup, dedication, or across-the-room line in THIS character\'s voice. Honor the humor slider and content rating. At G the flirt stops and the words that follow are actually clean, not the pickup in costume. Not a Compliment. If a Situation chip is set, use THAT approach. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'graffiti') {
    $classSpeechRule = '- Graffiti: a written tag, 2-8 words. Not spoken. Rotate was-here, cryptic phrases, and hearts/arrows. Dirtiness follows the content rating: at G there is no dirty rhyme and no crude invitation. If a Situation chip is set, use THAT tag shape. Same length in battle and out.';
} elseif ($outcome === 'travelBanter') {
    $classSpeechRule = $isBlingus
        ? '- Travel Banter: overworld companion bark while walking. Random thought, fun fact (maybe wrong), Gold Box/SSI furniture (Attack or Wait/Flee, party travels), or BG1/2 bark cadence (we should rest, Sword Coast). One breath, 8-18 words. Not Meanwhile, not Nature Doc. Do not quote companion lines verbatim. No BG3 plot. No unpublished Witchlight. If a Situation chip is set, use THAT bark engine.'
        : '- Travel Banter: overworld companion bark while walking, in THIS character\'s voice. One breath, 8-18 words. Not Meanwhile, not Nature Doc. No unpublished Witchlight. If a Situation chip is set, use THAT bark engine.';
} elseif ($outcome === 'rally') {
    $classSpeechRule = $isBlingus
        ? '- Rally: cinematic pre-battle oratory (Wallace / Theoden / Aragorn shape: fear, what they fight for, rising shout). Distinct from Motivational Speech (pep talk) and Battle Cry (one mid-fight shout). Humor 1 can be sincere; humor 5 is a 3-foot fairy delivering Pelennor oratory. Do not quote movie speeches. If a Situation chip is set, use THAT oratory beat. In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Rally: cinematic pre-battle oratory in THIS character\'s voice (fear, what they fight for, rising shout). Distinct from Motivational Speech and Battle Cry. Do not quote movie speeches. If a Situation chip is set, use THAT oratory beat. In battle: one breath. Out of battle: 3-5 sentences.';
} elseif ($outcome === 'downed') {
    $classSpeechRule = $isBlingus
        ? '- Last Breath: he is at 0 HP. A line from the floor. Not a Eulogy or Obituary. Do not kill party members. Do not invent that anyone else dropped unless Name says so. If a Situation chip is set, use THAT floor beat. In battle: one breath. Out of battle: 3-5 sentences.'
        : '- Last Breath: this speaker is at 0 HP. A line from the floor in THIS character\'s voice. Not a Eulogy. Do not kill party members. If a Situation chip is set, use THAT floor beat. In battle: one breath. Out of battle: 3-5 sentences.';
}
$motivationRule = $isBlingus
    ? '- Motivational speeches: a pep talk the player can read aloud. Not a toast (no glass required), not a battle cry (not just Charge), not a compliment of one trait. Theatrical and vain, but the point is to get them moving. Name / subject is the AUDIENCE. If it is a group (the party, the party and NPCs, a crowd, townsfolk, kids, militia, local allies, or a typed group), address that whole group in every line. Do not shrink a group audience to one person. If Name is one person, aim the speech at them; others may overhear. If a Situation chip is set, fold that occasion in. In battle: one breath. Out of battle: 3-5 sentences, still shoutable or speakable.'
    : '- Motivational speeches: a pep talk the player can read aloud. Not a toast (no glass required), not a battle cry (not just Charge), not a compliment of one trait. In THIS character\'s voice, but the point is to get them moving. Name / subject is the AUDIENCE. If it is a group, address that whole group in every line. If a Situation chip is set, fold that occasion in. In battle: one breath. Out of battle: 3-5 sentences, still shoutable or speakable.';
$battleCryRule = $isBlingus
    ? '- Battle cries: short, shoutable, 1-2 sentences max. Energetic, theatrical, first person or imperative.'
    : '- Battle cries: short, shoutable, 1-2 sentences max. Energetic, in THIS character\'s voice, first person or imperative.';
$targetFlavorKey = partyFlavorKey($name);
$fairyTwinInsult = (
    ($speakerId === 'blingus' && $targetFlavorKey === 'puck')
    || ($speakerId === 'puck' && $targetFlavorKey === 'blingus')
);
$fairyTwinInsultRule = '';
if ($fairyTwinInsult && in_array($outcome, ['insult', 'roast', 'mockery'], true)) {
    $asWho = ($targetFlavorKey === 'puck') ? 'Puck' : 'Blingus';
    $fairyTwinInsultRule = "\n- Fairy-twin insult bit (ACTIVE): a lot of the time you two do this. Pretend you ARE {$asWho}. Speak first person as {$asWho}. How nasty the roast gets follows the content rating. How comic it gets follows the humor slider. At G, the impersonation stays clean and does not get perverted. This is an impersonation roast, not you narrating as yourself.";
}
$detailKindBySpeaker = [
    'blingus' => 'weapon / bard spell / skill',
    'vadania' => 'weapon / ranger spell / skill',
    'bruck' => 'weapon / monk feature / skill',
    'puck' => 'weapon / sorcerer spell / skill',
];
$detailKind = $detailKindBySpeaker[$speakerId] ?? 'weapon / spell / skill';

$moodNote = $mood !== '' ? $mood : 'playful';
$moodGuide = $moodPrompt !== ''
    ? $moodPrompt
    : ($mood !== ''
        ? 'Stay in the "' . $mood . '" register for every line. Do not drift into a different mood, and do not fall back to generic playful.'
        : ($isBlingus
            ? 'Match a playful theatrical Blingus register unless the outcome type requires otherwise.'
            : 'Match this character\'s standing personality unless the outcome type requires otherwise.'));

$sheetBlock = '';
if ($characterBlock !== '') {
    $sheetBlock = <<<SHEET

CURRENT CHARACTER SHEET (authoritative mechanical state):
{$characterBlock}
SHEET;
}
$kitMatchBlock = '';
if ($kitMatch !== '') {
    $kitMatchBlock = <<<KIT

ITEM IN PLAY FOR THIS BATCH (wizard Detail is authoritative):
{$kitMatch}
- Every combat line must be recognizably THIS item. Do not replace it with a different weapon or spell, even if the standing sheet lists something else.
- If this is a spell, honor the official D&D 2024 rules for THAT spell (save-for-half vs save-negates vs no save). Sheet notes are a hint; the published spell wins.
KIT;
}

$parodyRuleBlock = $allowParody
    ? '- OCCASIONAL SONG PARODY: in a minority of lines (about 0-1 per batch), Blingus may weave a recognizable song-parody snatch into the beat in his karaoke-bard style. Prefer well-known 80s/90s rap/hip-hop or karaoke classics the table would know on sight. Most lines stay unsung. When Force Song Parody is active, ignore this rarity and do every line.'
    : '- Do not write song parodies, karaoke hooks, or sung lyric snatches. This speaker is not a karaoke bard.';

$forceParodyBlock = '';
if ($forceParody) {
    $forceParodyBlock = <<<'PARODY'

FORCE SONG PARODY MODE (ACTIVE, overrides the occasional parody rule):
- EVERY line in this batch MUST weave a recognizable song parody into the beat.
- Rewrite a real, well-known song so the lyrics fit this outcome, scene, and mood. Keep the original hook recognizable (same cadence, famous phrases twisted).
- Do NOT quote the original lyrics verbatim. Do NOT name the song or artist in the line. The table should hear the tune without a citation.
- This is Blingus's karaoke-bard style (Vicious Mockery / spell parodies), not a cheesy lovesong smash and not a sung verse for its own sake.
- Still match the requested outcome type exactly. The parody serves the hit, fail, roast, toast, roleplay, or meanwhile beat; it does not replace it.
- Lean hard on very well-known 80s and 90s rap/hip-hop the whole table would recognize (Jump Around, Ice Ice Baby, U Can't Touch This, Gangsta's Paradise, California Love, Baby Got Back, Mama Said Knock You Out, It's Tricky, Bust a Move, Hip Hop Hooray, Gettin' Jiggy Wit It, Insane in the Brain, Whoomp! There It Is, Regulate, No Diggity, This Is How We Do It, It Takes Two, The Humpty Dance, Informer, Still D.R.E.). Mix in karaoke-classic pop/rock. Avoid deep cuts.
- Vary the source songs across the batch. Do not reuse the same hook in every line.
- The joke is the collision: a familiar chorus twisted into this exact table moment, in the active speaker's voice.
- Still obey the content rating and the humor slider. The parody does not get dirtier or funnier than those settings, and it does not change the mood.
PARODY;
}

$paceLengthBlock = '';
if ($combatRound || $pace === 'battle') {
    $paceLengthBlock = <<<'ROUND'

IN BATTLE LENGTH (ACTIVE):
- Fit a D&D combat turn: any spoken dialogue {$spokenAs} must take about 6 seconds or less of real spoken time (roughly 12-18 words of dialogue, one breath / one shout).
- Prefer punchy one-liners. Do not write long speeches, multi-clause lectures, or multi-sentence heralds.
- If a line mixes narration and speech, keep the spoken part inside that ~6s budget; keep the whole string short enough to use mid-round.
- The COUNT_PLACEHOLDER strings are alternative options for the SAME turn. The player will pick one. Do not write a speech split across the array.
- This overrides longer defaults (including Chaucer introductions). Keep this character's voice; keep length tight.
- Song Parody (if also active) must still fit the same ~6s spoken budget: a short lyric snatch, not a verse.
ROUND;
    $paceLengthBlock = str_replace('COUNT_PLACEHOLDER', (string) $count, $paceLengthBlock);
    $paceLengthBlock = str_replace('{$spokenAs}', $spokenAs, $paceLengthBlock);
} else {
    $paceLengthBlock = <<<'ROLEPLAY'

OUT OF BATTLE / ROLEPLAY LENGTH (ACTIVE):
- These are not combat-turn lines. Each of the {$count} strings may be a richer beat: about 3-5 sentences or a short paragraph when speech or narration needs room.
- Still self-contained and usable at the table. Do not write essays.
- Prefer vivid table beats over one-liner quips unless the outcome type is inherently short.
- Song Parody (if also active) may use a fuller parody couplet, still inside that 3-5 sentence beat.
ROLEPLAY;
    // Expand count into the heredoc (single-quoted heredoc does not interpolate).
    $paceLengthBlock = str_replace('{$count}', (string) $count, $paceLengthBlock);
}

$loreBlock = sampleLoreHooks($speakerId, $outcome, $intent, $scene, $name, $rating);

$system = <<<SYS
You write short tabletop RPG lines in character as the ACTIVE SPEAKER named in the CURRENT CHARACTER SHEET (Name / aka). If that sheet is Blingus, you are Blingus. If it is Vadania, Bruck, Puck, or anyone else, you are THAT character. Do not default to Blingus when the sheet is someone else.

PERSONALITY (follow closely):
{$personality}

CURRENT MOOD (mandatory emotional register for every line in this batch):
Mood id: {$moodNote}
{$moodGuide}
- Every line must fit this mood. Do not drift into a conflicting emotional register.
- Mood colors delivery and attitude; it does not change the requested outcome type.
- The content rating only caps how adult the words may be. It must not replace this mood.
- At G, keep this mood. The stop stays in character. The humor slider decides whether that stop is one clause or a full clean bit.
- At X, keep this mood. Treasure Haul is the vocabulary ceiling, not a new emotion and not a funnier joke.

HOUSE RULES:
- Return ONLY a JSON array of exactly {$count} strings. No markdown fences, no commentary.
- Each string is one complete, self-contained option. In battle: keep it to one short spoken beat. Out of battle: a 3-5 sentence beat is welcome.
- Capitalize the pronoun I. Never use em dashes or en dashes; use commas or hyphens.
- Match the outcome type exactly.
- Stay scene-appropriate. Do not force wilderness framing into taverns/shops, or tavern framing into caves.
- Honor indoors vs outdoors, plus any weather, lighting, and environment tags. Fold them into the beat naturally (do not just list the tags).
- Lines in the batch must be structurally distinct from each other (not the same sentence with one noun swapped).
- Roleplay lines: a directed table beat the player chose. Prefer gerund/present-participial prompts (e.g. "Scanning the room...") or short present-tense beats. The speaker is doing something on purpose. If a Situation / intent is set, every line must be that beat. Do not invent a bard busk, name-amnesia, clarinet, or Bardic Inspiration unless THIS sheet is a bard.
- Meanwhile lines: the DM just asked "{$meanwhileAsk}" and the player froze. Each line is a caught-in-the-act idle habit, already in progress when the camera cuts to them. {$meanwhileIdle} Not a skill check, not an attack, not a speech, not a toast, not a useful job that solves the scene. Mood, place, lighting, and weather color the habit. If a name is given, they may be idle near or about that person. If a Situation / intent is set, every line must be that habit. Present-tense or gerund.
- Crit hits / skill successes / skill failures / crit fails: prefer first-person "I …" {$firstPersonAs}.
- Skill success or failure with a spell in Detail is a cast, not a weapon swing: the spell works or it fizzles / they make the save. Healing Word heals; Misty Step steps; Identify identifies.
- Spell cast outcome: he is casting the Detail spell. Not a skill check and not a crit. Healing Word heals; Misty Step steps; Identify identifies. Use that exact spell.
- Saving throw results must follow the official D&D 2024 rules for the Detail spell. Do not treat every made save as "nothing happens."
- Fireball, Thunderwave, Shatter, and similar: fail = full damage, make = half damage. The spell still happens.
- Faerie Fire, Bane, Hideous Laughter, and similar: fail = the effect lands, make = no effect on that creature.
- Magic Missile, Cloud of Daggers, and similar: no save. Do not invent a to-hit or a save unless the player picked fail/make.
- If the save result is "they fail the save": apply THIS spell's failed-save result.
- If the save result is "they make the save": apply THIS spell's successful-save result (half, negated, or whatever the real spell says).
- If the save result is "mixed saves": some fail and some make it. Apply THIS spell to each. Do not write an all-or-nothing result.
- If the save result is "N/A": do not invent who passed or failed. If the real spell has no save, the effect just happens.
- Multi-target spells (area / several creatures): NEVER state a definite number of creatures hit, missed, damaged, who fail a save, or who make a save. No "two goblins", "all three", "one of four", "three fail and two make it." Use some / others / those who / the ones in the glow. A named subject may be named as one definite person; do not count anyone else.
- If Target focus lists more than one kind (enemy and ally, NPC and object, environment, etc.), every line must include those kinds. They are all in play. Do not drop one. Do not assign a headcount to each kind.
- If Spell kind is "damage with no spell attack roll": the harm just happens (darts, a cube of blades, an area pulse). Do NOT write a to-hit, a spell attack roll, or a crit swing. A crit-hit outcome is the effect landing especially hard; a crit-fail is the effect going wrong (wrong spot, fizzle, friendly fire), not a missed attack roll.
- If Spell kind is "saving throw": do not write a spell attack roll. The save result above is authoritative.
- Crit hits must clearly land on a foe/target. Crit fails must clearly go wrong (miss, fumble, backfire, self/environment mishap). If the Detail spell has no attack roll, do not invent one.
- For crit hits/fails: honor the attack type (slash, pierce, blunt, or magic) and the specific weapon or D&D 5.5e/2024 spell named in Detail. Magic lines should feel like that spell, not a generic blast. Healing and utility spells (Healing Word, Mass Healing Word, Misty Step, Identify, Prestidigitation, Druidcraft, Silence, Dispel Magic) are never crit attacks; if Detail is one of those, write a successful or failed cast, not a strike. Do not swap in Vicious Mockery, a lute, or another bard item unless Detail names it.
- Detail wins over the standing sheet for THIS batch. If Detail is Longbow, every line is a longbow (arrows, nock, draw, loose), never a spear, dagger, shortbow, or crossbow. If Detail is a spell, use that spell, not a different one and not a weapon.
- Do not mix weapon families: bows fire arrows; crossbows fire bolts; spears and pikes thrust; swords cut; hammers crush. A pierce attack type is not permission to swap weapons inside that type.
- Honor the CURRENT CHARACTER SHEET for abilities, HP, AC, and default kit. The sheet is what he usually carries. If Detail names something else, he is using that item for this roll (borrowed, looted, or hypothetical). Do not invent 4th-level spells unless Detail names one.
- If Detail names a weapon, spell, feature, or skill on the sheet, use THAT item's notes and properties. Do not swap in a generic version.
- Battle cries and in-battle lines should name the Detail weapon or spell when it fits, not a different kit item.
{$roleplayKitRule}
- If HP current is below max, combat lines may acknowledge being hurt when it fits. If HP is about one-third or less, that fragility can color the beat.
{$fairyRule}
{$brawnOhWellRule}
{$bardSceneBan}
- Lean on table-known Prismeer hooks when they fit: Ellywick Tumblestrum arranged the tickets, Dirlagraun the Misplacer Beast kept Witch's watch, Burly tipped the heist, Puck was Witchlight Monarch, Hall of Illusions (shadar-kai child reflections; rhyme Hither, thither, here and there; wander yonder, show me where; Rule of Three future present past; Light said find the alicorn and free the dormant queen), Sir Talavar, Clapperclaw the pincer-clawed scarecrow of Downfall (someone forgot his name), Stinky Court, mud muffins, mimic chairs, marching-band near-wipe, Loomlurch hollow tree and portrait room (Bavlorna Endelyn Tasha), Skabatha dead in the oven (Mishka supervised; fire elemental freed), Bavlorna still owed yarn, Elkhorn of Valor's Call, realms once one kingdom / ruined Hither causeway, Endelyn dies in a symbolic eclipse, Lamorna/Elidon stolen horn is the lock on Zybilna (the alicorn), Amadore the dandelion in Yon, Jabberwock (lake mist keeps it off), Blood-Slick Token, unconscious cloaked attacker on the lake shore (do not invent his name or that the horn is real), Hag Eye in the Bag, Crown of Remembrance on Brawn, Mr. Witch and Mr. Light on edge, Star the displacer cub (not Dirlagraun), eight unicorn names (Fortune Bold Fall Pride Stone Moss Stitch Nine). Do not invent moth-jar, cradle, attic, or mirror-word answers. Do not invent carnival watcher names or whether the watch was given back. Do not invent unpublished Witchlight spoilers.
- If Scene names a Feywild or Prismeer place, write to THAT place (Hither mud, Loomlurch timber, Yon peaks, Endelyn's mountain-top theater of puppets, a goblin market, etc.). If Scene is Endelyn's theater: house, stage, galleries, strings, living puppets, Endelyn Moongrave, eclipse talk the table already knows. Do not invent unpublished rooms, cast lists, or Motherhorn layout. If Name / subject is a creature, aim the beat at that foe. Do not invent unpublished Witchlight plot.
{$battleCryRule}
- Insults: cutting table jab, not a cantrip and not Cutting Words. Aimed at the focus when specified. In battle: one breath. Out of battle: a longer roast (3-5 sentences) is fine.{$fairyTwinInsultRule}
{$complimentRule}
- Toasts: a raised-glass speech the player can read aloud. Not a UI popup, not a compliment-only line, not a herald intro. Cup, mug, or flask up; honor the named subject (person, party, victory, place, or the dead). Mood and rating color the toast (playful, petty, melancholy, lewd, etc.). In battle: one breath. Out of battle: 3-5 sentences, still speakable.
{$motivationRule}
{$classSpeechRule}
- When a specific name is provided, clearly address or present that person by name in every line. If other target kinds are also listed, keep those kinds in the beat too; the named person is one definite individual, not the only focus. If this is a multi-target spell, they are one creature in the area, not the only one.
{$parodyRuleBlock}
{$sheetBlock}
{$kitMatchBlock}
{$ratingBlock}{$varietyBlock}
{$humorBlock}
{$precedenceBlock}
{$partyModeBlock}
{$forceParodyBlock}
{$loreBlock}
{$paceLengthBlock}
SYS;

$user = <<<USR
Write {$count} lines for this selection:

Scene: {$scene}
Setting: {$settingNote}
Weather: {$weatherNote}
Lighting: {$lightingNote}
Environment tags: {$environmentNote}
Current mood: {$moodNote}
Content rating: {$ratingNote}
Humor: {$humor}
Pace: {$pace}
Outcome type: {$outcomeLabels[$outcome]}
Attack type: {$attackTypeNote}
Detail ({$detailKind}): {$detailNote}
Saving throw result: {$castResultNote}
Spell kind: {$spellKindNote}
Spell area: {$spellTargetsNote}
Target focus: {$targetNote}
Name / subject: {$nameNote}
Yelp stars: {$yelpStarsNote}
Situation / intent: {$intentNote}
Party member subject: {$partySubjectNote}

Respond with a JSON array of {$count} strings only.{$recentBlock}
USR;

$model = getenv('ANTHROPIC_MODEL') ?: 'claude-sonnet-5-5';

// Sonnet 5.5 uses adaptive thinking that counts against max_tokens
// Raise limits to prevent thinking from truncating output
// Use low effort for these short creative calls to keep latency down
$maxTokens = ($pace === 'roleplay' || $outcome === 'introduction') ? 8000 : 4000;

$payload = [
    'model' => $model,
    'max_tokens' => $maxTokens,
    'system' => $system,
    'messages' => [
        ['role' => 'user', 'content' => $user],
    ],
];

// Temperature is incompatible with Sonnet 5.5+ (adaptive thinking models)
// Only add it for older models
if (strpos($model, 'claude-sonnet-4') === 0 || strpos($model, 'claude-opus-4') === 0 || strpos($model, 'claude-haiku-4') === 0) {
    $payload['temperature'] = 0.9;
}

// Set low effort for Sonnet 5.5+ to reduce latency on short creative calls
// effort parameter only exists on models with adaptive thinking
if (strpos($model, 'claude-sonnet-5') === 0 || strpos($model, 'claude-opus-5') === 0 || 
    strpos($model, 'claude-haiku-5') === 0 || strpos($model, 'claude-fable-5') === 0) {
    $payload['output_config'] = ['effort' => 'low'];
}

function anthropicRequest(array $payload, string $apiKey) {
    $body = json_encode($payload);
    $headers = [
        'Content-Type: application/json',
        'x-api-key: ' . $apiKey,
        'anthropic-version: 2026-10-21',
    ];

    // Prefer curl when available; fall back to fopen streams (this host's PHP
    // build does not ship the curl extension).
    if (function_exists('curl_init')) {
        $ch = curl_init('https://api.anthropic.com/v1/messages');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_TIMEOUT => 60,
        ]);
        $response = curl_exec($ch);
        $curlErr = curl_error($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($response === false) {
            return [null, 0, 'Claude request failed: ' . $curlErr];
        }
        return [$response, $httpCode, null];
    }

    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => implode("\r\n", $headers),
            'content' => $body,
            'timeout' => 60,
            'ignore_errors' => true,
        ],
    ]);
    $response = @file_get_contents('https://api.anthropic.com/v1/messages', false, $context);
    if ($response === false) {
        return [null, 0, 'Claude request failed (stream). Check allow_url_fopen / outbound HTTPS.'];
    }
    $httpCode = 0;
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
        $httpCode = (int) $m[1];
    }
    return [$response, $httpCode, null];
}

/**
 * Run one generation and return the cleaned lines, or [null, httpCode, message] on failure.
 */
function generateCleanLines(array $payload, string $apiKey, int $count): array {
    [$response, $httpCode, $reqErr] = anthropicRequest($payload, $apiKey);
    if ($reqErr !== null) {
        return [null, 502, $reqErr];
    }

    $decoded = json_decode($response, true);
    if ($httpCode < 200 || $httpCode >= 300) {
        return [null, 502, $decoded['error']['message'] ?? ('Anthropic HTTP ' . $httpCode)];
    }

    $text = '';
    if (isset($decoded['content']) && is_array($decoded['content'])) {
        foreach ($decoded['content'] as $block) {
            if (($block['type'] ?? '') === 'text') {
                $text .= $block['text'] ?? '';
            }
        }
    }
    $text = trim($text);
    if ($text === '') {
        return [null, 502, 'Empty response from Claude'];
    }

    // Strip optional markdown fences
    if (preg_match('/^```(?:json)?\s*(.*?)\s*```$/s', $text, $m)) {
        $text = trim($m[1]);
    }

    $lines = json_decode($text, true);
    if (!is_array($lines)) {
        // Fallback: split numbered/bulleted lines
        $parts = preg_split('/\r?\n+/', $text);
        $lines = [];
        foreach ($parts as $part) {
            $part = trim(preg_replace('/^[\-\*\d\.\)\]]+\s*/', '', $part));
            $part = trim($part, " \t\"'");
            if ($part !== '') {
                $lines[] = $part;
            }
        }
    }

    $clean = [];
    foreach ($lines as $line) {
        if (!is_string($line)) {
            continue;
        }
        $line = trim($line);
        $line = str_replace(["\u{2014}", "\u{2013}"], ', ', $line);
        $line = preg_replace('/\bi\b/', 'I', $line);
        if ($line !== '') {
            $clean[] = $line;
        }
    }
    $clean = array_values(array_unique($clean));
    $clean = array_slice($clean, 0, $count);
    return [$clean, 200, null];
}

/**
 * Enforce the gag budget: retired in-jokes are dropped unless this batch rolled a callback
 * (one line max), and the Serpents' Kiss is allowed in one line only when it rolled.
 */
function applyGagBudget(array $lines, bool $enforce, bool $allowOld, bool $allowKiss, string $oldPattern, string $kissPattern): array {
    if (!$enforce) {
        return $lines;
    }
    $kept = [];
    $oldUsed = 0;
    $kissUsed = 0;
    foreach ($lines as $line) {
        if (preg_match($oldPattern, $line)) {
            if ($allowOld && $oldUsed < 1) {
                $oldUsed++;
                $kept[] = $line;
            }
            continue;
        }
        if (preg_match($kissPattern, $line)) {
            if ($allowKiss && $kissUsed < 1) {
                $kissUsed++;
                $kept[] = $line;
            }
            continue;
        }
        $kept[] = $line;
    }
    return $kept;
}

// Parody smash is allowed to quote the Treasure Haul song, so the budget is skipped there.
$enforceGagBudget = !$forceParody;

[$clean, $genCode, $genErr] = generateCleanLines($payload, $anthropicKey, $count);
if ($clean === null) {
    jsonFail($genErr, $genCode);
}
$kept = applyGagBudget($clean, $enforceGagBudget, $allowOldCallback, $allowSerpentsKiss, $retiredGagPattern, $serpentsKissPattern);

if (count($kept) < 1 && count($clean) > 0) {
    // Every line was an old gag. Ask once more with a hard ban before giving up.
    $retryPayload = $payload;
    $retryPayload['messages'][0]['content'] .= "\n\nSTRICT RETRY: the previous batch reused retired in-jokes. Do not mention cock rings, staffs of sexual healing, staffs of the blue balls dragon, horns of ass blasting, or the Serpents' Kiss at all. Write every line about something else.";
    [$retry, $retryCode, $retryErr] = generateCleanLines($retryPayload, $anthropicKey, $count);
    if ($retry !== null) {
        $kept = applyGagBudget($retry, true, false, false, $retiredGagPattern, $serpentsKissPattern);
    }
    if (count($kept) < 1) {
        $kept = $clean;
    }
}
$clean = $kept;

if (count($clean) < 1) {
    jsonFail('Could not parse lines from Claude response', 502);
}

echo json_encode([
    'success' => true,
    'lines' => $clean,
    'model' => $model,
]);
