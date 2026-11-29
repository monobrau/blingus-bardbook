/**
 * Favorites for generated outcomes (same record shape as Galen).
 * Saving never generates speech; audio is attached only when the caller already has it.
 */
(function () {
  'use strict';

  const ENDPOINT = 'api/soundboard.php';

  function getCharacter() {
    return window.BlingusSite?.lockedCharacterId?.()
      || window.CharacterSheet?.getActiveId?.()
      || 'blingus';
  }

  function apiKey() {
    try {
      return window.API_KEY || localStorage.getItem('blingusApiKey') || '';
    } catch (e) {
      return '';
    }
  }

  function headers() {
    const h = { 'Content-Type': 'application/json' };
    const key = apiKey();
    if (key) h.Authorization = 'Bearer ' + key;
    return h;
  }

  async function post(body) {
    const response = await fetch(ENDPOINT, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
    let data = null;
    try { data = await response.json(); } catch (e) { /* not json */ }
    if (!response.ok || !data || !data.success) {
      throw new Error((data && data.error) || 'Favorites request failed');
    }
    return data;
  }

  // The LAN reverse proxy stalls request bodies over ~64 KB, so audio never rides
  // along with the save. Save the text first, then attach audio in small chunks.
  const CHUNK_RAW_BYTES = 24 * 1024; // ~32 KB of base64 per request

  function bytesToBase64(bytes) {
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(String(b64).replace(/^data:[^,]*,/, ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function randomUploadId() {
    const a = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function attachAudio(favoriteId, bytes, mime) {
    const total = Math.max(1, Math.ceil(bytes.length / CHUNK_RAW_BYTES));
    const uploadId = randomUploadId();
    let last = null;
    for (let i = 0; i < total; i++) {
      const part = bytes.subarray(i * CHUNK_RAW_BYTES, (i + 1) * CHUNK_RAW_BYTES);
      last = await post({
        action: 'attachFavoriteAudio',
        character: getCharacter(),
        id: favoriteId,
        uploadId: uploadId,
        index: i,
        total: total,
        mime: mime || 'audio/mpeg',
        chunk: bytesToBase64(part),
      });
    }
    return last && last.favorite ? last.favorite : null;
  }

  async function save(text, opts) {
    const o = opts || {};
    const data = await post({
      action: 'saveFavorite',
      character: getCharacter(),
      text: String(text || ''),
      displayName: o.displayName || null,
      mime: o.mime || null,
      voiceId: window.BlingusSpeak?.voiceId?.() || null,
    });
    let favorite = data.favorite;
    let audioError = null;
    if (favorite && !favorite.audioFile && (o.audioBlob || o.audioBase64)) {
      try {
        const bytes = o.audioBlob
          ? new Uint8Array(await o.audioBlob.arrayBuffer())
          : base64ToBytes(o.audioBase64);
        const mime = o.mime || (o.audioBlob && o.audioBlob.type) || 'audio/mpeg';
        if (bytes.length) {
          favorite = (await attachAudio(favorite.id, bytes, mime)) || favorite;
        }
      } catch (e) {
        // The favorite itself is saved; keep it as text-only.
        audioError = e;
      }
    }
    return { favorite: favorite, created: data.created, audioError: audioError };
  }

  async function remove(favoriteId) {
    await post({ action: 'deleteFavorite', character: getCharacter(), id: favoriteId });
    return true;
  }

  async function list() {
    const qs = new URLSearchParams({ action: 'listFavorites', character: getCharacter() });
    const response = await fetch(ENDPOINT + '?' + qs.toString(), { headers: headers() });
    const data = await response.json();
    if (!data || !data.success) {
      throw new Error((data && data.error) || 'Could not list favorites');
    }
    return data.favorites || [];
  }

  async function updateDisplayName(favoriteId, displayName) {
    await post({
      action: 'updateFavoriteDisplayName',
      character: getCharacter(),
      id: favoriteId,
      displayName: displayName || '',
    });
    return true;
  }

  function downloadUrl(favorite) {
    if (!favorite || !favorite.audioFile) return null;
    const qs = new URLSearchParams({
      action: 'favorite-file',
      character: getCharacter(),
      file: favorite.audioFile,
      download: '1',
    });
    const key = apiKey();
    if (key) qs.set('key', key);
    return ENDPOINT + '?' + qs.toString();
  }

  window.OutcomeFavorites = {
    save: save,
    remove: remove,
    list: list,
    updateDisplayName: updateDisplayName,
    downloadUrl: downloadUrl,
  };
})();
