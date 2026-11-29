<?php
/**
 * Generate one Blingus song-parody lyric via Anthropic Claude.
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

$section = strtolower(trim((string) ($body['section'] ?? '')));
$allowedSections = ['spells', 'bardic', 'mockery'];
if (!in_array($section, $allowedSections, true)) {
    jsonFail('section must be spells, bardic, or mockery');
}

$category = trim((string) ($body['category'] ?? ''));
if ($category === '' || strlen($category) > 80) {
    jsonFail('category is required');
}

$mode = strtolower(trim((string) ($body['mode'] ?? 'lyrics')));
if (!in_array($mode, ['lyrics', 'correct'], true)) {
    $mode = 'lyrics';
}

$song = trim((string) ($body['song'] ?? ''));
$artist = trim((string) ($body['artist'] ?? ''));
if ($song === '' || strlen($song) > 80) {
    jsonFail('song is required');
}
if (strlen($artist) > 80) {
    jsonFail('artist is too long');
}
if ($mode === 'lyrics' && $artist === '') {
    jsonFail('artist is required');
}

$guidance = trim((string) ($body['guidance'] ?? ''));
if (strlen($guidance) > 400) {
    $guidance = substr($guidance, 0, 400);
}

$examples = [];
$examplesRaw = $body['examples'] ?? [];
if (is_array($examplesRaw)) {
    foreach ($examplesRaw as $ex) {
        if (!is_string($ex)) {
            continue;
        }
        $ex = trim($ex);
        if ($ex === '' || strlen($ex) > 240) {
            continue;
        }
        $examples[] = $ex;
        if (count($examples) >= 8) {
            break;
        }
    }
}

$rating = strtolower(trim((string) ($body['rating'] ?? '')));
$allowedRatings = ['g', 'pg', 'pg-13', 'r', 'x'];
if (!in_array($rating, $allowedRatings, true)) {
    $rating = '';
}

$kind = $section === 'spells'
    ? 'D&D spell parody'
    : ($section === 'bardic' ? 'bardic inspiration parody' : 'vicious mockery / roast parody');

$goldenExamples = [
    "Ah, ah, ah, ah, stayin' alive, stayin' alive; ah, ah, ah, ah, pass that save, stayin' alive.",
    "It's the eye of the tiger, it's the thrill of the fight; risin' up to the swing of the night.",
    "Never gonna give you up, never gonna let you down; never gonna run this pitch aground.",
    "Hello darkness, my old friend; I've come to sneak with you again.",
    "I get knocked down, but I get up again; you're never gonna keep this save down.",
    "You can't touch this, you can't touch this; I minus this. Hammer time.",
];
$styleExamples = array_values(array_unique(array_merge($goldenExamples, $examples)));
$exampleBlock = "- Match this house style (sung on the real hook, not a rhyming caption):\n- " . implode("\n- ", $styleExamples);

$guidanceBlock = $guidance !== ''
    ? "PLAYER GUIDANCE (honor this):\n{$guidance}"
    : 'No extra player guidance. Write a strong default that fits the category.';

$ratingBlock = $rating !== ''
    ? "Content rating ceiling: {$rating}. Do not exceed it."
    : 'Content rating: typical PG-13 table. Suggestive is fine. No explicit sex.';

$artistShown = $artist !== '' ? $artist : '(blank)';

if ($mode === 'correct') {
    $system = <<<SYS
You identify the well-known recording a player almost certainly means.

HOUSE RULES:
- Return ONLY a JSON object: {"song":"...","artist":"..."} with no markdown fences and no commentary.
- Player typed song: {$song}
- Player typed artist: {$artistShown}
- If the artist is wrong, misspelled, missing, a featured-only credit, or a common mixup, return the canonical recording artist.
- If the typed artist recorded a well-known version of this song, KEEP that artist even if another version is more famous.
- If the artist is blank, fill the best-known recording artist for this title.
- Fix only clear song-title typos. Do not rename it to a different track.
- If you are not reasonably sure, keep what the player typed. A blank artist may stay blank.
- Never use em dashes or en dashes.
SYS;
    $user = <<<USR
Confirm the recording for "{$song}" by {$artistShown}.
Correct a wrong, missing, or misspelled artist. Keep the artist if they recorded a real version of this song.
Respond with {"song":"...","artist":"..."} only.
USR;
    $maxTokens = 150;
    $temperature = 0.2;
} else {
    $system = <<<SYS
You write one karaoke-bard song parody lyric as Blingus the Wayfarer, a College of Lore fairy bard. He SINGS this at the table.

HOUSE RULES:
- Return ONLY a JSON object: {"lyrics":"...","song":"...","artist":"..."} with no markdown fences and no commentary.
- The lyrics are what Blingus sings for this {$kind}.
- Category / list: {$category}
- Player typed song: {$song}
- Player typed artist: {$artist}
- Confirm the well-known recording the player almost certainly means.
- If the artist is wrong, misspelled, a featured-only credit, or a common mixup, return the canonical recording artist.
- If the typed artist recorded a well-known version of this song, KEEP that artist even if another version is more famous.
- If you are not reasonably sure, keep the player's artist.
- Fix only clear song-title typos. Do not rename it to a different track.

SINGABLE PARODY (fail and rewrite if any rule breaks):
- Mentally recite the real chorus or most famous sung line first. Count its syllables and stressed beats.
- The new lyric must be singable ON TOP of that line. Same syllable count on the hook. Same stresses. If you cannot hum the real hook while saying your line, it is wrong.
- Twist 2 to 4 famous words into the D&D beat for this category. The joke is a substitution inside a melody people already know.
- Do NOT dump the song title, then explain the mechanic after a semicolon. That is a caption, not a parody.
- BAD: "Thunderstruck? Nah, thunder-smacked; roll that boom, get impact."
- BAD: "Survivor, I'm a survivor; pass that save, come out a thriver, a survivor."
- BAD: "Boom boom pow, extra oomph now; numbers bow, the swing lands now."
- GOOD: "Thunder, thunder, thunderstruck; thunder that swing, now you're in luck."
- GOOD: "I'm a survivor, I'm not gon' give up; I'm not gon' stop, I'm gon' work this save up."
- GOOD: "Ah, ah, ah, ah, stayin' alive, stayin' alive; ah, ah, ah, ah, pass that save, stayin' alive."
- Ban filler: oomph, trope, hymn, that's the call, that's the crime, that's the primer, numbers bow, extra oomph, that's the thrill.
- Do NOT quote a whole original verse verbatim. Keep the hook recognizable, then twist it.
- Do NOT name the song or artist in the lyric.
- Fantasy / D&D table talk is welcome (HP, slots, saves) only inside the melody. Avoid modern gadgets, cars, phones, neon, science labs.
- Never use em dashes or en dashes. Always capitalize the pronoun I.
- One complete sung couplet only. Six seconds at the table. Not a verse, not a numbered list.
{$exampleBlock}
{$ratingBlock}
SYS;
    $user = <<<USR
Write one parody lyric for "{$song}" by {$artist}, for the {$kind} list "{$category}".

First confirm the recording. Correct a wrong or misspelled artist. Keep the artist if they recorded a real version of this song.

If the line cannot be sung on the original chorus or famous hook, rewrite it before you answer.

{$guidanceBlock}

Respond with {"lyrics":"...","song":"...","artist":"..."} only.
USR;
    $maxTokens = 400;
    $temperature = 0.65;
}

$model = getenv('ANTHROPIC_MODEL') ?: 'claude-sonnet-5-5';

// Sonnet 5.5 uses adaptive thinking that counts against max_tokens
// Double the token limit to prevent thinking from truncating output
$maxTokens = $maxTokens * 2;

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
    $payload['temperature'] = $temperature;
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

[$response, $httpCode, $reqErr] = anthropicRequest($payload, $anthropicKey);
if ($reqErr !== null) {
    jsonFail($reqErr, 502);
}

$decoded = json_decode($response, true);
if ($httpCode < 200 || $httpCode >= 300) {
    $msg = $decoded['error']['message'] ?? ('Anthropic HTTP ' . $httpCode);
    jsonFail($msg, 502);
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
    jsonFail('Empty response from Claude', 502);
}

if (preg_match('/^```(?:json)?\s*(.*?)\s*```$/s', $text, $m)) {
    $text = trim($m[1]);
}

function creditKey($value) {
    $value = strtolower(trim((string) $value));
    $value = preg_replace('/\s+/', ' ', $value);
    $value = preg_replace('/^the /', '', $value);
    return $value;
}

function cleanCredit($value, $fallback) {
    $value = trim((string) $value);
    $value = str_replace(["\u{2014}", "\u{2013}"], '-', $value);
    $value = preg_replace('/\s+/', ' ', $value);
    if ($value === '' || strlen($value) > 80) {
        return $fallback;
    }
    return $value;
}

$lyrics = '';
$outSong = $song;
$outArtist = $artist;
$parsed = json_decode($text, true);
if (is_array($parsed)) {
    if (isset($parsed['lyrics']) && is_string($parsed['lyrics'])) {
        $lyrics = $parsed['lyrics'];
    } elseif (isset($parsed['t']) && is_string($parsed['t'])) {
        $lyrics = $parsed['t'];
    } elseif (isset($parsed[0]) && is_string($parsed[0])) {
        $lyrics = $parsed[0];
    }
    if (isset($parsed['song']) && is_string($parsed['song'])) {
        $outSong = cleanCredit($parsed['song'], $song);
    }
    if (isset($parsed['artist']) && is_string($parsed['artist'])) {
        $outArtist = cleanCredit($parsed['artist'], $artist);
    }
}
if ($lyrics === '') {
    $lyrics = trim($text, " \t\"'");
}

$lyrics = trim($lyrics);
$lyrics = str_replace(["\u{2014}", "\u{2013}"], ', ', $lyrics);
$lyrics = preg_replace('/\s+/', ' ', $lyrics);
$lyrics = preg_replace('/\bi\b/', 'I', $lyrics);
if (strlen($lyrics) > 400) {
    $lyrics = substr($lyrics, 0, 400);
}

$creditPayload = [
    'success' => true,
    'song' => $outSong,
    'artist' => $outArtist,
    'artistCorrected' => creditKey($outArtist) !== creditKey($artist),
    'songCorrected' => creditKey($outSong) !== creditKey($song),
    'model' => $model,
];

if ($mode === 'correct') {
    echo json_encode($creditPayload);
    exit;
}

if ($lyrics === '') {
    jsonFail('Could not parse lyrics from Claude response', 502);
}

$creditPayload['lyrics'] = $lyrics;
echo json_encode($creditPayload);
