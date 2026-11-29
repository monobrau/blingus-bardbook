<?php
/**
 * Chunked request bodies.
 * A strict reverse proxy can stall request bodies over ~64 KB, so clients may send a large
 * JSON body as {action:'chunk', uploadId, index, total, chunk} pieces (chunk = base64 of
 * raw UTF-8 bytes). Pieces are staged on disk and joined when the last one arrives.
 * Call only after the endpoint's own auth check.
 */

const KNOSPE_CHUNK_MAX_B64 = 49152;

/**
 * @return string|null The assembled body when complete, or null while pieces are still coming.
 * @throws Exception on invalid input.
 */
function knospeReceiveChunk(array $request, $stageDir, $maxBytes) {
    $uploadId = (string) ($request['uploadId'] ?? '');
    if (!preg_match('/^[a-f0-9]{16}$/', $uploadId)) {
        throw new Exception('Invalid upload ID.');
    }
    $index = (int) ($request['index'] ?? -1);
    $total = (int) ($request['total'] ?? 0);
    $maxChunks = (int) ceil($maxBytes / (KNOSPE_CHUNK_MAX_B64 * 3 / 4)) + 1;
    if ($total < 1 || $total > $maxChunks || $index < 0 || $index >= $total) {
        throw new Exception('Invalid chunk index.');
    }
    $chunk = $request['chunk'] ?? '';
    if (!is_string($chunk) || $chunk === '' || strlen($chunk) > KNOSPE_CHUNK_MAX_B64) {
        throw new Exception('Invalid chunk.');
    }
    $bytes = base64_decode($chunk, true);
    if ($bytes === false || $bytes === '') {
        throw new Exception('Invalid chunk.');
    }
    $stageDir = rtrim($stageDir, '/') . '/';
    if (!is_dir($stageDir) && !@mkdir($stageDir, 0755, true) && !is_dir($stageDir)) {
        throw new Exception('Could not stage upload.');
    }
    foreach (glob($stageDir . '*.part') ?: [] as $old) {
        if (is_file($old) && filemtime($old) < time() - 3600) {
            @unlink($old);
        }
    }
    $prefix = $stageDir . $uploadId . '-';
    if (file_put_contents($prefix . $index . '.part', $bytes) === false) {
        throw new Exception('Could not stage upload.');
    }
    if ($index < $total - 1) {
        return null;
    }
    $body = '';
    $tooBig = false;
    for ($i = 0; $i < $total; $i++) {
        $part = @file_get_contents($prefix . $i . '.part');
        if ($part === false) {
            for ($j = 0; $j < $total; $j++) { @unlink($prefix . $j . '.part'); }
            throw new Exception('Upload is missing part ' . ($i + 1) . ' of ' . $total . '. Try again.');
        }
        $body .= $part;
        if (strlen($body) > $maxBytes) { $tooBig = true; break; }
    }
    for ($i = 0; $i < $total; $i++) {
        @unlink($prefix . $i . '.part');
    }
    if ($tooBig) {
        throw new Exception('Upload is too large.');
    }
    return $body;
}
