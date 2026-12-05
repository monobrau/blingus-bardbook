/**
 * Optional Spell Points casting rule (2014 DMG variant) for the spellcasters.
 * Sits beside the normal spell slots: it never changes them. Per-character state
 * lives on the sheet (sheet.spellPoints) so it saves and syncs like everything else.
 *
 * State: { enabled, level (null = use the sheet level), spent, used: { "6": true, ... } }
 * Brawn (bruck) never gets one.
 */
(function (root) {
  'use strict';

  // Pool by caster level, index 0 = caster level 0 (no pool).
  const POOL = [0, 4, 6, 14, 17, 27, 32, 38, 44, 57, 64, 73, 73, 83, 83, 94, 94, 107, 114, 123, 133];
  // Cost per spell level, index 1..9.
  const COST = [0, 2, 3, 5, 6, 7, 9, 10, 11, 13];
  const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
  const ONCE_PER_LONG_REST_FROM = 6;
  const EXCLUDED = ['bruck'];
  const FULL = ['bard', 'sorcerer', 'wizard', 'cleric', 'druid'];
  const HALF = ['paladin', 'ranger'];
  const HALF_UP = ['artificer'];

  function clamp(n, lo, hi) {
    n = Math.floor(Number(n));
    if (!isFinite(n)) n = lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function maxSlotLevel(casterLevel) {
    const c = clamp(casterLevel, 0, 20);
    if (c < 1) return 0;
    if (c >= 17) return 9;
    return Math.min(9, Math.floor((c + 1) / 2));
  }

  function poolFor(casterLevel) {
    return POOL[clamp(casterLevel, 0, 20)];
  }

  function casterLevelFor(kind, level) {
    const l = clamp(level, 1, 20);
    if (kind === 'full') return l;
    if (kind === 'half') return Math.floor(l / 2);
    if (kind === 'halfUp') return Math.ceil(l / 2);
    return 0;
  }

  function kindFromKeys(keys) {
    const list = keys || [];
    if (list.some((k) => FULL.indexOf(k) >= 0)) return 'full';
    if (list.some((k) => HALF.indexOf(k) >= 0)) return 'half';
    if (list.some((k) => HALF_UP.indexOf(k) >= 0)) return 'halfUp';
    return '';
  }

  function sheetApi() {
    return root.CharacterSheet || null;
  }

  function currentSheet() {
    const api = sheetApi();
    return api && api.get ? api.get() : null;
  }

  function sheetId(sheet) {
    const api = sheetApi();
    return (sheet && sheet.characterId) || (api && api.getActiveId && api.getActiveId()) || '';
  }

  function kindOf(sheet) {
    const api = sheetApi();
    if (!sheet || !api || !api.classKeys) return '';
    if (EXCLUDED.indexOf(sheetId(sheet)) >= 0) return '';
    return kindFromKeys(api.classKeys(sheet));
  }

  function eligible(sheet) {
    return Boolean(kindOf(sheet || currentSheet()));
  }

  function sheetLevel(sheet) {
    return clamp(sheet && sheet.identity && sheet.identity.level, 1, 20);
  }

  function stateOf(sheet) {
    const raw = (sheet && sheet.spellPoints) || {};
    const used = {};
    if (raw.used && typeof raw.used === 'object') {
      Object.keys(raw.used).forEach((k) => {
        const n = Number(k);
        if (raw.used[k] && n >= ONCE_PER_LONG_REST_FROM && n <= 9) used[n] = true;
      });
    }
    const lv = raw.level == null || raw.level === '' ? null : Number(raw.level);
    return {
      enabled: Boolean(raw.enabled),
      level: lv && isFinite(lv) ? clamp(lv, 1, 20) : null,
      spent: Math.max(0, Math.floor(Number(raw.spent)) || 0),
      used,
    };
  }

  function compute(sheet) {
    const kind = kindOf(sheet);
    const st = stateOf(sheet);
    const sheetLv = sheetLevel(sheet);
    const level = st.level == null ? sheetLv : st.level;
    const casterLevel = casterLevelFor(kind, level);
    const max = poolFor(casterLevel);
    const spent = Math.min(st.spent, max);
    return {
      kind,
      enabled: st.enabled,
      overridden: st.level != null && st.level !== sheetLv,
      sheetLevel: sheetLv,
      level,
      casterLevel,
      max,
      spent,
      remaining: Math.max(0, max - spent),
      maxSlot: maxSlotLevel(casterLevel),
      used: st.used,
    };
  }

  function canCast(info, spellLevel) {
    if (!info || spellLevel < 1 || spellLevel > 9) return false;
    if (spellLevel > info.maxSlot) return false;
    if (COST[spellLevel] > info.remaining) return false;
    if (spellLevel >= ONCE_PER_LONG_REST_FROM && info.used[spellLevel]) return false;
    return true;
  }

  // ---- state changes (all go through the sheet so they save and sync) ----

  function mutate(fn) {
    const api = sheetApi();
    const sheet = api && api.get ? api.get() : null;
    if (!api || !sheet) return;
    const st = stateOf(sheet);
    const next = { enabled: st.enabled, level: st.level, spent: st.spent, used: Object.assign({}, st.used) };
    fn(next, compute(sheet));
    sheet.spellPoints = {
      enabled: Boolean(next.enabled),
      level: next.level == null ? null : clamp(next.level, 1, 20),
      spent: Math.max(0, Math.floor(next.spent) || 0),
      used: next.used,
    };
    api.saveImmediate(sheet);
  }

  let lastCast = null;

  function setEnabled(on) {
    mutate((s) => { s.enabled = Boolean(on); });
  }

  function setLevel(n) {
    mutate((s, info) => {
      const lv = clamp(n, 1, 20);
      s.level = lv === info.sheetLevel ? null : lv;
      const max = poolFor(casterLevelFor(info.kind, lv));
      s.spent = Math.min(s.spent, max);
    });
  }

  function resetLevel() {
    mutate((s) => { s.level = null; });
  }

  function adjust(delta) {
    mutate((s, info) => {
      s.spent = clamp(info.spent - delta, 0, info.max);
    });
  }

  function setRemaining(n) {
    mutate((s, info) => {
      s.spent = clamp(info.max - clamp(n, 0, info.max), 0, info.max);
    });
  }

  function cast(spellLevel) {
    let ok = false;
    mutate((s, info) => {
      if (!canCast(info, spellLevel)) return;
      s.spent = info.spent + COST[spellLevel];
      if (spellLevel >= ONCE_PER_LONG_REST_FROM) s.used[spellLevel] = true;
      ok = true;
    });
    if (ok) lastCast = spellLevel;
    return ok;
  }

  function undoLast() {
    if (!lastCast) return;
    const lv = lastCast;
    lastCast = null;
    mutate((s, info) => {
      s.spent = clamp(info.spent - COST[lv], 0, info.max);
      if (lv >= ONCE_PER_LONG_REST_FROM) delete s.used[lv];
    });
  }

  function toggleUsed(spellLevel) {
    mutate((s) => {
      if (s.used[spellLevel]) delete s.used[spellLevel];
      else s.used[spellLevel] = true;
    });
  }

  function longRest() {
    lastCast = null;
    mutate((s) => { s.spent = 0; s.used = {}; });
  }

  // ---- UI ----

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(label, className, onClick, title) {
    const b = el('button', className, label);
    b.type = 'button';
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    b.addEventListener('click', onClick);
    return b;
  }

  function kindLabel(kind) {
    if (kind === 'full') return 'Full caster';
    if (kind === 'half') return 'Half caster, level halved';
    if (kind === 'halfUp') return 'Half caster, level halved (rounded up)';
    return '';
  }

  function build(sheet) {
    const info = compute(sheet);
    const card = el('section', 'sheet-card spell-points');
    card.setAttribute('data-spell-points', '1');

    const head = el('div', 'sheet-card__head spell-points__head');
    head.appendChild(el('h3', 'sheet-card__title', 'Spell points'));
    const toggle = el('label', 'spell-points__toggle');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = info.enabled;
    box.addEventListener('change', () => setEnabled(box.checked));
    toggle.appendChild(box);
    toggle.appendChild(el('span', null, 'Use spell points'));
    head.appendChild(toggle);
    card.appendChild(head);

    card.appendChild(el('p', 'sheet-empty spell-points__hint',
      'Optional casting rule (2014 DMG). Pay points instead of slots. Your spell slots stay as they are on the sheet.'));

    if (!info.enabled) return card;

    // Counter
    const counter = el('div', 'spell-points__counter');
    const num = el('div', 'spell-points__num');
    num.appendChild(el('span', 'spell-points__cur', String(info.remaining)));
    num.appendChild(el('span', 'spell-points__max', ' / ' + info.max));
    num.appendChild(el('span', 'spell-points__unit', 'spell points'));
    counter.appendChild(num);
    const bar = el('div', 'spell-points__bar');
    const fill = el('div', 'spell-points__fill');
    fill.style.width = (info.max ? Math.round(100 * info.remaining / info.max) : 0) + '%';
    bar.appendChild(fill);
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(info.max));
    bar.setAttribute('aria-valuenow', String(info.remaining));
    counter.appendChild(bar);
    card.appendChild(counter);

    const adj = el('div', 'spell-points__row');
    adj.appendChild(button('\u2212', 'btn btn--secondary btn--compact spell-points__step', () => adjust(-1), 'Spend 1 point'));
    const rem = document.createElement('input');
    rem.type = 'number';
    rem.className = 'sheet-input sheet-input--num spell-points__input';
    rem.min = '0';
    rem.max = String(info.max);
    rem.value = String(info.remaining);
    rem.setAttribute('aria-label', 'Spell points remaining');
    rem.addEventListener('change', () => setRemaining(rem.value));
    adj.appendChild(rem);
    adj.appendChild(button('+', 'btn btn--secondary btn--compact spell-points__step', () => adjust(1), 'Regain 1 point'));
    adj.appendChild(button('\u22125', 'btn btn--secondary btn--compact spell-points__step', () => adjust(-5), 'Spend 5 points'));
    adj.appendChild(button('+5', 'btn btn--secondary btn--compact spell-points__step', () => adjust(5), 'Regain 5 points'));
    adj.appendChild(button('Long Rest', 'btn btn--compact spell-points__rest', () => longRest(), 'Long Rest: refill all points and clear the once-per-rest marks'));
    card.appendChild(adj);

    // Level control
    const lvRow = el('div', 'spell-points__row spell-points__levelrow');
    lvRow.appendChild(el('span', 'spell-points__label', 'Level'));
    lvRow.appendChild(button('\u2212', 'btn btn--secondary btn--compact spell-points__step', () => setLevel(info.level - 1), 'Lower level'));
    const lv = document.createElement('input');
    lv.type = 'number';
    lv.className = 'sheet-input sheet-input--num spell-points__input';
    lv.min = '1';
    lv.max = '20';
    lv.value = String(info.level);
    lv.setAttribute('aria-label', 'Level used for spell points');
    lv.addEventListener('change', () => setLevel(lv.value));
    lvRow.appendChild(lv);
    lvRow.appendChild(button('+', 'btn btn--secondary btn--compact spell-points__step', () => setLevel(info.level + 1), 'Raise level'));
    if (info.overridden) {
      lvRow.appendChild(button('Reset to sheet level (' + info.sheetLevel + ')', 'btn btn--secondary btn--compact', () => resetLevel(), 'Go back to the level on the character sheet'));
    } else {
      lvRow.appendChild(el('span', 'spell-points__muted', 'from the sheet'));
    }
    card.appendChild(lvRow);

    const sub = kindLabel(info.kind) + ' \u00b7 caster level ' + info.casterLevel +
      (info.maxSlot ? ' \u00b7 spells up to ' + ORD[info.maxSlot] + ' level' : ' \u00b7 no spell points yet');
    card.appendChild(el('p', 'spell-points__muted spell-points__sub', sub));

    // Cast buttons
    const grid = el('div', 'spell-points__grid');
    for (let n = 1; n <= 9; n++) {
      const above = n > info.maxSlot;
      const once = n >= ONCE_PER_LONG_REST_FROM;
      const used = once && info.used[n];
      const wrap = el('div', 'spell-points__cell' + (above ? ' is-locked' : ''));
      const b = el('button', 'btn btn--compact spell-points__cast');
      b.type = 'button';
      b.appendChild(el('span', 'spell-points__cast-lv', ORD[n]));
      b.appendChild(el('span', 'spell-points__cast-cost', COST[n] + ' pts'));
      b.disabled = !canCast(info, n);
      b.title = above ? ORD[n] + ' level is above your max'
        : (used ? 'Already cast this Long Rest'
          : (COST[n] > info.remaining ? 'Not enough points' : 'Cast a ' + ORD[n] + '-level spell for ' + COST[n] + ' points'));
      b.addEventListener('click', () => cast(n));
      wrap.appendChild(b);
      if (once && !above) {
        const mark = el('button', 'spell-points__once' + (used ? ' is-used' : ''), used ? 'used' : '1 / rest');
        mark.type = 'button';
        mark.title = 'Once per Long Rest. Tap to flip the mark by hand.';
        mark.setAttribute('aria-pressed', used ? 'true' : 'false');
        mark.addEventListener('click', () => toggleUsed(n));
        wrap.appendChild(mark);
      }
      grid.appendChild(wrap);
    }
    card.appendChild(grid);

    const foot = el('div', 'spell-points__foot');
    foot.appendChild(el('span', 'spell-points__muted',
      'Cantrips are free. 6th level and up: once each per Long Rest. A Long Rest refills the pool.'));
    if (lastCast) {
      foot.appendChild(button('Undo last cast', 'btn btn--secondary btn--compact', () => undoLast()));
    }
    card.appendChild(foot);
    if (sheetId(sheet) === 'puck') {
      card.appendChild(el('p', 'spell-points__muted spell-points__sub',
        'Sorcery Points are separate (see Font of Magic). They are not part of this pool.'));
    }
    return card;
  }

  // Mounted copies stay in sync.
  const mounts = new Set();

  function mount(host) {
    const sheet = currentSheet();
    if (!host || !sheet || !eligible(sheet)) return null;
    const holder = el('div', 'spell-points-holder');
    holder.appendChild(build(sheet));
    mounts.add(holder);
    host.appendChild(holder);
    return holder;
  }

  // ---- floating pill + drawer ----

  let pill = null;
  let drawer = null;
  let drawerOpen = false;

  function ensureChrome() {
    if (pill) return;
    pill = el('button', 'spell-points-pill');
    pill.type = 'button';
    pill.hidden = true;
    pill.setAttribute('aria-haspopup', 'dialog');
    pill.addEventListener('click', () => setDrawer(!drawerOpen));
    drawer = el('div', 'spell-points-drawer');
    drawer.hidden = true;
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'Spell points');
    document.body.appendChild(pill);
    document.body.appendChild(drawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawerOpen) setDrawer(false);
    });
    document.addEventListener('click', (e) => {
      if (!drawerOpen) return;
      if (!e.target.isConnected) return;
      if (drawer.contains(e.target) || pill.contains(e.target)) return;
      setDrawer(false);
    });
  }

  function setDrawer(open) {
    drawerOpen = Boolean(open);
    if (drawer) drawer.hidden = !drawerOpen;
    refreshChrome();
  }

  function refreshChrome() {
    ensureChrome();
    const sheet = currentSheet();
    const show = Boolean(sheet && eligible(sheet) && compute(sheet).enabled);
    pill.hidden = !show;
    if (!show) {
      drawerOpen = false;
      drawer.hidden = true;
      return;
    }
    const info = compute(sheet);
    pill.textContent = '\u2728 ' + info.remaining + '/' + info.max + ' spell pts';
    pill.setAttribute('aria-expanded', drawerOpen ? 'true' : 'false');
    if (drawerOpen) {
      drawer.innerHTML = '';
      const close = button('\u00d7', 'spell-points-drawer__close', () => setDrawer(false), 'Close');
      drawer.appendChild(close);
      drawer.appendChild(build(sheet));
    }
  }

  function refreshMounts() {
    const sheet = currentSheet();
    Array.from(mounts).forEach((holder) => {
      if (!document.body.contains(holder)) { mounts.delete(holder); return; }
      holder.innerHTML = '';
      if (sheet && eligible(sheet)) holder.appendChild(build(sheet));
    });
  }

  function refresh() {
    try {
      refreshMounts();
      refreshChrome();
    } catch (err) {
      if (root.console) console.error('Spell points refresh failed:', err);
    }
  }

  const api = {
    POOL, COST, maxSlotLevel, poolFor, casterLevelFor, kindFromKeys,
    eligible, compute, canCast, mount, refresh,
    setEnabled, setLevel, resetLevel, adjust, setRemaining, cast, undoLast, toggleUsed, longRest,
  };
  root.SpellPoints = api;

  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (root.document && root.addEventListener) {
    root.addEventListener('blingus-character-change', refresh);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh);
    else setTimeout(refresh, 0);
  }
})(typeof window !== 'undefined' ? window : globalThis);
