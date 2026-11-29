/**
 * Progressive Outcomes wizard (pill questions):
 * 1. What do you need? (outcome type)
 * 2. Where are you? (scene pills)
 * 3. Attack type / skill (when needed)
 * 4. Weapon or bard spell (combat) / target
 * 5. Focus name (optional)
 */
(function () {
  'use strict';

  // Unified "outcomes" tab plus legacy section ids for old bookmarks/shortcuts.
  const WORKFLOW_SECTIONS = new Set([
    'outcomes', 'kit', 'cast', 'actions', 'criticalHits', 'criticalFailures', 'skillChecks',
  ]);
  const KIT_MOD_IDS = ['hit', 'fail', 'success', 'failure', 'battleCry', 'spell'];
  const CAST_MOD_IDS = ['spell'];

  const SKILL_NAMES = [
    'Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Deception',
    'History', 'Insight', 'Intimidation', 'Investigation', 'Medicine',
    'Nature', 'Perception', 'Performance', 'Persuasion', 'Religion',
    'Sleight of Hand', 'Stealth', 'Survival', 'Thieves\' Tools',
  ];

  /** Crit hit/fail: damage family first, then D&D 5.5e (2024) options. */
  const ATTACK_TYPES = [
    { id: 'slash', label: '⚔️ Slash' },
    { id: 'pierce', label: '🏹 Pierce' },
    { id: 'blunt', label: '🔨 Blunt' },
    { id: 'magic', label: '✨ Magic' },
  ];

  const FALLBACK_ATTACK_OPTIONS = {
    slash: [
      {
        label: 'Weapons',
        ids: [
          'Battleaxe', 'Greataxe', 'Handaxe', 'Longsword', 'Scimitar',
          'Greatsword', 'Glaive', 'Halberd', 'Sickle', 'Whip',
        ],
      },
    ],
    pierce: [
      {
        label: 'Weapons',
        ids: [
          'Dagger', 'Shortsword', 'Rapier', 'Spear', 'Javelin', 'Trident',
          'Pike', 'Morningstar', 'War Pick', 'Shortbow', 'Longbow',
          'Light Crossbow', 'Hand Crossbow', 'Heavy Crossbow', 'Dart',
        ],
      },
    ],
    blunt: [
      {
        label: 'Weapons',
        ids: [
          'Club', 'Greatclub', 'Mace', 'Light Hammer', 'Warhammer', 'Maul',
          'Flail', 'Quarterstaff', 'Sling',
        ],
      },
    ],
    magic: [
      {
        label: 'Bard Cantrips',
        ids: ['Vicious Mockery', 'Thunderclap', 'Starry Wisp', 'True Strike'],
      },
      {
        label: 'Bard Spells',
        ids: [
          'Dissonant Whispers', 'Thunderwave', 'Earth Tremor',
          'Cloud of Daggers', 'Shatter', 'Heat Metal', 'Phantasmal Force',
          'Phantasmal Killer', 'Synaptic Static',
        ],
      },
    ],
  };

  function uniqueIds(ids) {
    const seen = new Set();
    const out = [];
    (ids || []).forEach((id) => {
      const key = String(id || '').toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push(id);
    });
    return out;
  }

  function cloneGroups(groups) {
    return (groups || []).map((g) => ({ label: g.label, ids: (g.ids || []).slice() }));
  }

  function kitOnlyMode() {
    if (window.BlingusSite?.lockedCharacterId?.() || window.CharacterSheet?.lockedCharacterId?.()) {
      return true;
    }
    if (window.CharacterSheet?.namedNonBard?.()) return true;
    const id = window.CharacterSheet?.getActiveId?.();
    return Boolean(id && id !== 'blingus');
  }

  function getSkillNames() {
    if (window.CharacterSheet?.getSkillNames) {
      const names = window.CharacterSheet.getSkillNames();
      if (names && names.length) return names;
    }
    return SKILL_NAMES.slice();
  }

  function getAttackOptions() {
    const fallback = FALLBACK_ATTACK_OPTIONS;
    const sheet = window.CharacterSheet;
    const kitOnly = kitOnlyMode();
    if (!sheet?.getWeaponsForAttackType && !sheet?.getMagicOptions) {
      return kitOnly ? { slash: [], pierce: [], blunt: [], magic: [] } : fallback;
    }

    const out = {
      slash: [],
      pierce: [],
      blunt: [],
      magic: [],
    };

    ['slash', 'pierce', 'blunt'].forEach((type) => {
      const kitIds = uniqueIds(
        (sheet.getWeaponsForAttackType(type) || []).map((w) => w.name).filter(Boolean)
      );
      const otherIds = (fallback[type] || []).flatMap((g) => g.ids || []);
      const otherFiltered = uniqueIds(
        otherIds.filter((id) => !kitIds.some((k) => k.toLowerCase() === String(id).toLowerCase()))
      );
      if (kitIds.length) {
        const who = window.CharacterSheet?.get?.()?.identity?.aka
          || window.CharacterSheet?.get?.()?.identity?.name
          || 'Kit';
        out[type].push({ label: who + "'s kit", ids: kitIds });
      }
      if (!kitOnly && otherFiltered.length) {
        out[type].push({
          label: type === 'blunt' && !kitIds.length ? 'Weapons' : 'Other weapons',
          ids: otherFiltered,
        });
      }
      if (!kitOnly && !out[type].length) out[type] = cloneGroups(fallback[type]);
    });

    const magicGroups = sheet.getMagicOptions?.({ kinds: ['attack', 'save', 'damage'] }) || [];
    if (magicGroups.length) {
      out.magic = magicGroups
        .map((g) => ({ label: g.label, ids: uniqueIds(g.ids || []) }))
        .filter((g) => g.ids.length);
    }
    const classExtras = sheet.getClassCombatOptions?.();
    if (classExtras) {
      ['slash', 'pierce', 'blunt', 'magic'].forEach((type) => {
        (classExtras[type] || []).forEach((g) => {
          const ids = uniqueIds(g.ids || []);
          if (ids.length) out[type].push({ label: g.label, ids });
        });
      });
    }

    if (!out.magic.length && !kitOnly && window.CharacterSheet?.hasKaraoke?.()) {
      out.magic = cloneGroups(fallback.magic).map((g) => ({
        label: g.label,
        ids: uniqueIds((g.ids || []).filter((id) => {
          const kind = sheet.resolveSpellKind
            ? sheet.resolveSpellKind({ name: id })
            : 'save';
          return kind === 'attack' || kind === 'save' || kind === 'damage';
        })),
      })).filter((g) => g.ids.length);
      if (!out.magic.length) out.magic = cloneGroups(fallback.magic);
    }
    return out;
  }

  const OUTCOME_MODS = [
    { id: 'roleplay', label: '🎭 Roleplay', group: 'scene', hint: 'You chose to do something. A directed beat, not a speech. Use when you know what you are attempting.' },
    { id: 'meanwhile', label: '👀 Meanwhile', group: 'scene', hint: 'The DM asked what you are doing and you froze. An idle habit already in progress. Not a useful job.' },
    { id: 'spell', label: '✨ Spell', group: 'scene', hint: 'You are casting the named spell on purpose. Not a skill check and not a weapon crit.' },
    { id: 'hit', label: '⚔️ Crit Hit', group: 'scene', hint: 'The crit landed. Narrate the hit on the target.' },
    { id: 'fail', label: '💥 Crit Fail', group: 'scene', hint: 'The crit fumbled. Narrate it going wrong.' },
    { id: 'success', label: '✅ Success', group: 'scene', hint: 'The skill check worked. Narrate the success.' },
    { id: 'failure', label: '❌ Failure', group: 'scene', hint: 'The skill check failed. Narrate the miss or fumble.' },
    { id: 'battleCry', label: '📢 Battle Cry', group: 'speech', hint: 'Short shout before or during a fight. One breath. Not a pep talk and not pre-battle oratory.' },
    { id: 'mockery', label: '🗡️ Vicious Mockery', group: 'speech', hint: 'The cantrip itself. Read this aloud as the verbal component. Not a generic insult.' },
    { id: 'cuttingWords', label: '✂️ Cutting Words', group: 'speech', hint: 'Lore reaction. Spoken barb that subtracts a Bardic Inspiration die from a seen attack, check, or damage. Not Inspiration (that boosts an ally).' },
    { id: 'trailCall', label: '🏹 Trail Call', group: 'speech', hint: 'Ranger warning, mark, or hunt cue you can read aloud. Not mockery and not a herald intro.' },
    { id: 'focus', label: '👊 Focus', group: 'speech', hint: 'Monk ki spend: Flurry, Stunning Strike, Patient Defense, or Step of the Wind. Not a spell and not a pep talk.' },
    { id: 'surge', label: '🌀 Wild Surge', group: 'speech', hint: 'The weave pops. Use when Wild Magic is in play. Do not invent a full surge table unless the spark jumped.' },
    { id: 'insult', label: '💬 Insult', group: 'speech', hint: 'A witty jab. Not Vicious Mockery and not Cutting Words.' },
    { id: 'compliment', label: '💐 Compliment', group: 'speech', hint: 'Warm praise in this character\'s voice. Not a toast and not a flirt.' },
    { id: 'toast', label: '🥂 Toast', group: 'speech', hint: 'Glass up. A speakable toast for a person, win, place, or the dead. Not a compliment-only line.' },
    { id: 'motivation', label: '💪 Motivational Speech', group: 'speech', hint: 'Pep talk or rally energy to the table. Not Battle Cry, not Inspiration spend, not cinematic Rally.' },
    { id: 'introduction', label: '📜 Chaucer Intro', group: 'speech', hint: 'Ornate herald presentation. Use to introduce someone. Not Showtime.' },
    { id: 'feyGambit', label: '🍄 Fey Gambit', group: 'speech', hint: 'Bluff that fairy custom binds them: rule of three, reciprocity, true name, or octave. Selling mystique, not confirmed law.' },
    { id: 'paulHarvey', label: '📻 Paul Harvey', group: 'speech', hint: 'Radio recap closer. And now you know the rest of the story. Table-known beats only.' },
    { id: 'productPlacement', label: '🛍️ Product Placement', group: 'speech', hint: 'Sudden sincere sponsor read. A brand plug, not an infomercial and not Paul Harvey.' },
    { id: 'infomercial', label: '📣 Infomercial', group: 'speech', hint: 'But wait, there is more. Operators standing by. Pitch voice. Not Product Placement.' },
    { id: 'wrongSoundtrack', label: '🎵 Wrong Soundtrack', group: 'speech', hint: 'Starts the wrong genre for this moment and will not apologize.' },
    { id: 'pharmaAd', label: '💊 Pharma Ad', group: 'speech', hint: 'Warm benefit pitch, then a deadpan side-effect rattle from the real spell or item.' },
    { id: 'confessional', label: '🎥 Confessional', group: 'speech', hint: 'Reality-show talking head to an unseen camera. Their version contradicts what the table saw.' },
    { id: 'cliffhanger', label: '🤠 Cliffhanger', group: 'speech', hint: 'Freeze-frame balladeer. Heap of trouble, we will be right back.' },
    { id: 'standup', label: '🎤 Standup', group: 'speech', hint: 'One-sentence vaudeville chestnut about THIS scene. Punch last.' },
    { id: 'roast', label: '🔥 Roast', group: 'speech', hint: 'Comedy-club bit, not a one-liner. Not Insult and not Vicious Mockery.' },
    { id: 'troyMcClure', label: '🌟 Troy McClure', group: 'speech', hint: 'You might remember me from such [category] as [title] and [title]. Credit-reel intro.' },
    { id: 'showtime', label: '🎪 Showtime', group: 'speech', hint: 'Opens a performance and introduces himself to the actual audience. Not a Chaucer intro.' },
    { id: 'closer', label: '🌙 Closer', group: 'speech', hint: 'Good-night / walk-off. Opposite of Showtime.' },
    { id: 'inspiration', label: '🎲 Inspiration', group: 'speech', hint: 'Spend a Bardic Inspiration die. Spoken line to the named recipient. Not Motivational Speech and not Cutting Words.' },
    { id: 'songOfRest', label: '🛌 Song of Rest', group: 'speech', hint: 'Short-rest recovery song. Not a Meanwhile tune-up.' },
    { id: 'storytime', label: '📖 Storytime', group: 'speech', hint: 'Invent a tale and tell it. Not Previously On, not Paul Harvey, not Showtime.' },
    { id: 'healBuff', label: '💚 Heal / Buff', group: 'speech', hint: 'Verbal component for Healing Word or a named buff. One breath in battle.' },
    { id: 'flirt', label: '💋 Flirt', group: 'speech', hint: 'Pickup, dedication, or across-the-room line. Not a Compliment.' },
    { id: 'graffiti', label: '🖌️ Graffiti', group: 'speech', hint: 'Written tag, 2 to 8 words. Not spoken.' },
    { id: 'travelBanter', label: '🧭 Travel Banter', group: 'speech', hint: 'Overworld companion bark while walking. Not Meanwhile and not Nature Doc.' },
    { id: 'rally', label: '📯 Rally', group: 'speech', hint: 'Cinematic pre-battle oratory. Not Motivational Speech and not Battle Cry.' },
    { id: 'downed', label: '😵 Last Breath', group: 'speech', hint: 'You are at 0 HP. Last words. Do not kill party members. Not a eulogy.' },
    { id: 'eulogy', label: '⚱️ Eulogy', group: 'speech', hint: 'Remembrance for the named dead or the empty chair. Not a toast. Do not invent a death.' },
    { id: 'yelpReview', label: '⭐ Yelp Review', group: 'speech', hint: 'Pick 1 to 5 stars, then review the place. Service, bathrooms, would not stay again.' },
    { id: 'previouslyOn', label: '📺 Previously On', group: 'speech', hint: 'Season recap. Table-known beats only. No unpublished spoilers.' },
    { id: 'natureDoc', label: '🌿 Nature Doc', group: 'speech', hint: 'Hushed wildlife narration. The party or mark is the footage.' },
  ];

  /** Spoken-line sections on the picker (A-Z inside each). Unlisted ids land in Odd jobs. */
  const SPEECH_SUBGROUPS = [
    { id: 'combat', label: 'Combat & class', ids: ['mockery', 'cuttingWords', 'trailCall', 'focus', 'surge', 'battleCry', 'rally', 'healBuff', 'inspiration', 'downed'] },
    { id: 'social', label: 'Social', ids: ['insult', 'compliment', 'flirt', 'toast', 'motivation', 'feyGambit', 'eulogy'] },
    { id: 'stage', label: 'Show & stage', ids: ['showtime', 'closer', 'introduction', 'troyMcClure', 'standup', 'roast', 'storytime', 'songOfRest'] },
    { id: 'tv', label: 'TV & radio bits', ids: ['paulHarvey', 'productPlacement', 'infomercial', 'pharmaAd', 'confessional', 'cliffhanger', 'previouslyOn', 'natureDoc', 'wrongSoundtrack'] },
    { id: 'odd', label: 'Odd jobs', ids: ['yelpReview', 'graffiti', 'travelBanter'] },
  ];
  const RECENT_MAX = 6;
  const PICK_MEMORY_KEY = 'blingusOutcomePickV1';
  const PICK_RECENT_KEY = 'blingusOutcomeRecentV1';

  const BATTLE_LINE_COUNT = 5;
  const ROLEPLAY_LINE_COUNT = 5;

  const PACE_OPTIONS = [
    { id: 'battle', label: '⚔️ In battle', hint: '~6s, 5 options' },
    { id: 'roleplay', label: '🎭 Out of battle', hint: 'longer 5-liners' },
  ];

  /** Outcome types available for each pace. Skills + insults appear in both. */
  const MODS_BY_PACE = {
    battle: ['spell', 'hit', 'fail', 'success', 'failure', 'mockery', 'cuttingWords', 'trailCall', 'focus', 'surge', 'battleCry', 'insult', 'toast', 'motivation', 'paulHarvey', 'productPlacement', 'infomercial', 'wrongSoundtrack', 'pharmaAd', 'confessional', 'cliffhanger', 'standup', 'roast', 'troyMcClure', 'showtime', 'closer', 'inspiration', 'healBuff', 'flirt', 'graffiti', 'rally', 'downed', 'yelpReview', 'natureDoc', 'storytime'],
    roleplay: ['roleplay', 'meanwhile', 'spell', 'success', 'failure', 'mockery', 'cuttingWords', 'trailCall', 'focus', 'surge', 'insult', 'compliment', 'toast', 'motivation', 'introduction', 'feyGambit', 'paulHarvey', 'productPlacement', 'infomercial', 'wrongSoundtrack', 'pharmaAd', 'confessional', 'cliffhanger', 'standup', 'roast', 'troyMcClure', 'showtime', 'closer', 'inspiration', 'songOfRest', 'healBuff', 'flirt', 'graffiti', 'travelBanter', 'rally', 'downed', 'eulogy', 'yelpReview', 'previouslyOn', 'natureDoc', 'storytime'],
  };

  const SPEECH_META = {
    battleCry: {
      section: 'outcomes',
      category: 'battleCries',
      metaLabel: 'Battle Cry',
      modalPrefix: '📢',
    },
    mockery: {
      section: 'outcomes',
      category: 'mockery',
      metaLabel: 'Vicious Mockery',
      modalPrefix: '🗡️',
    },
    cuttingWords: {
      section: 'outcomes',
      category: 'cuttingWords',
      metaLabel: 'Cutting Words',
      modalPrefix: '✂️',
    },
    trailCall: {
      section: 'outcomes',
      category: 'trailCalls',
      metaLabel: 'Trail Call',
      modalPrefix: '🏹',
    },
    focus: {
      section: 'outcomes',
      category: 'focus',
      metaLabel: 'Focus',
      modalPrefix: '👊',
    },
    surge: {
      section: 'outcomes',
      category: 'surges',
      metaLabel: 'Wild Surge',
      modalPrefix: '🌀',
    },
    feyGambit: {
      section: 'outcomes',
      category: 'feyGambits',
      metaLabel: 'Fey Gambit',
      modalPrefix: '🍄',
    },
    insult: {
      section: 'outcomes',
      category: 'insults',
      metaLabel: 'Insult',
      modalPrefix: '💬',
    },
    compliment: {
      section: 'outcomes',
      category: 'compliments',
      metaLabel: 'Compliment',
      modalPrefix: '💐',
    },
    toast: {
      section: 'outcomes',
      category: 'toasts',
      metaLabel: 'Toast',
      modalPrefix: '🥂',
    },
    motivation: {
      section: 'outcomes',
      category: 'motivations',
      metaLabel: 'Motivational Speech',
      modalPrefix: '💪',
    },
    introduction: {
      section: 'outcomes',
      category: 'introductions',
      metaLabel: 'Chaucer Introduction',
      modalPrefix: '📜',
    },
    paulHarvey: {
      section: 'outcomes',
      category: 'paulHarvey',
      metaLabel: 'Paul Harvey',
      modalPrefix: '📻',
    },
    productPlacement: {
      section: 'outcomes',
      category: 'productPlacement',
      metaLabel: 'Product Placement',
      modalPrefix: '🛍️',
    },
    infomercial: {
      section: 'outcomes',
      category: 'infomercials',
      metaLabel: 'Infomercial',
      modalPrefix: '📣',
    },
    wrongSoundtrack: {
      section: 'outcomes',
      category: 'wrongSoundtrack',
      metaLabel: 'Wrong Soundtrack',
      modalPrefix: '🎵',
    },
    eulogy: {
      section: 'outcomes',
      category: 'eulogies',
      metaLabel: 'Eulogy',
      modalPrefix: '⚱️',
    },
    yelpReview: {
      section: 'outcomes',
      category: 'yelpReviews',
      metaLabel: 'Yelp Review',
      modalPrefix: '⭐',
    },
    previouslyOn: {
      section: 'outcomes',
      category: 'previouslyOn',
      metaLabel: 'Previously On',
      modalPrefix: '📺',
    },
    natureDoc: {
      section: 'outcomes',
      category: 'natureDoc',
      metaLabel: 'Nature Doc',
      modalPrefix: '🌿',
    },
    pharmaAd: {
      section: 'outcomes',
      category: 'pharmaAds',
      metaLabel: 'Pharma Ad',
      modalPrefix: '💊',
    },
    confessional: {
      section: 'outcomes',
      category: 'confessionals',
      metaLabel: 'Confessional',
      modalPrefix: '🎥',
    },
    cliffhanger: {
      section: 'outcomes',
      category: 'cliffhangers',
      metaLabel: 'Cliffhanger',
      modalPrefix: '🤠',
    },
    standup: {
      section: 'outcomes',
      category: 'standup',
      metaLabel: 'Standup',
      modalPrefix: '🎤',
    },
    roast: {
      section: 'outcomes',
      category: 'roasts',
      metaLabel: 'Roast',
      modalPrefix: '🔥',
    },
    troyMcClure: {
      section: 'outcomes',
      category: 'troyMcClure',
      metaLabel: 'Troy McClure',
      modalPrefix: '🌟',
    },
    showtime: {
      section: 'outcomes',
      category: 'showtimes',
      metaLabel: 'Showtime',
      modalPrefix: '🎪',
    },
    closer: {
      section: 'outcomes',
      category: 'closers',
      metaLabel: 'Closer',
      modalPrefix: '🌙',
    },
    inspiration: {
      section: 'outcomes',
      category: 'inspiration',
      metaLabel: 'Inspiration',
      modalPrefix: '🎲',
    },
    songOfRest: {
      section: 'outcomes',
      category: 'songOfRest',
      metaLabel: 'Song of Rest',
      modalPrefix: '🛌',
    },
    storytime: {
      section: 'outcomes',
      category: 'storytime',
      metaLabel: 'Storytime',
      modalPrefix: '📖',
    },
    healBuff: {
      section: 'outcomes',
      category: 'healBuffs',
      metaLabel: 'Heal / Buff',
      modalPrefix: '💚',
    },
    flirt: {
      section: 'outcomes',
      category: 'flirts',
      metaLabel: 'Flirt',
      modalPrefix: '💋',
    },
    graffiti: {
      section: 'outcomes',
      category: 'graffiti',
      metaLabel: 'Graffiti',
      modalPrefix: '🖌️',
    },
    travelBanter: {
      section: 'outcomes',
      category: 'travelBanter',
      metaLabel: 'Travel Banter',
      modalPrefix: '🧭',
    },
    rally: {
      section: 'outcomes',
      category: 'rallies',
      metaLabel: 'Rally',
      modalPrefix: '📯',
    },
    downed: {
      section: 'outcomes',
      category: 'lastBreaths',
      metaLabel: 'Last Breath',
      modalPrefix: '😵',
    },
  };

  /** Fallback roster; prefers live list from localStorage / script.js when present. */
  const DEFAULT_PARTY_MEMBERS = [
    { id: 'blingus', name: 'Blingus', label: '🧚 Blingus' },
    { id: 'brawn', name: "Brawn O'Neil", label: '💪 Brawn' },
    { id: 'puck', name: 'Puck Pinewhistle', label: '✨ Puck' },
    { id: 'vadania', name: 'Vadania Amakiir', label: '🏹 Vadania' },
    { id: 'bo', name: 'Bo', label: '🍺 Bo' },
  ];

  const PARTY_LABEL_ICONS = {
    blingus: '🧚',
    brawn: '💪',
    puck: '✨',
    puke: '✨',
    vadania: '🏹',
    vandan: '🏹',
    'van damme': '🎭',
    bo: '🍺',
  };

  // Canonical name is Vadania; nicknames still resolve for pills / party mode.
  const PARTY_NAME_ALIASES = {
    vadania: 'Vadania Amakiir',
    vandan: 'Vadania Amakiir',
    'van damme': 'Vadania Amakiir',
    vandamme: 'Vadania Amakiir',
    puke: 'Puck Pinewhistle',
  };

  function partyIconFor(name) {
    const key = String(name || '').trim().toLowerCase();
    if (PARTY_LABEL_ICONS[key]) return PARTY_LABEL_ICONS[key];
    const first = key.split(/\s+/)[0];
    return PARTY_LABEL_ICONS[first] || '🎲';
  }

  function getPartyMembers() {
    try {
      const raw = localStorage.getItem('blingusPartyMembersV1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          return parsed
            .filter((n) => typeof n === 'string' && n.trim())
            .map((name) => {
              const trimmed = name.trim();
              const canonical = PARTY_NAME_ALIASES[trimmed.toLowerCase()] || trimmed;
              const short = canonical.split(/\s+/)[0];
              return {
                id: short.toLowerCase().replace(/[^a-z0-9]+/g, ''),
                name: canonical,
                label: `${partyIconFor(canonical)} ${short}`,
              };
            });
        }
      }
    } catch (e) {
      /* ignore */
    }
    return DEFAULT_PARTY_MEMBERS.slice();
  }

  const FEYWILD_PLACES = [
    { id: 'Carnival / Feywild (Wild Beyond The Witchlight)', label: '🎪 Carnival', setting: 'both', type: 'special', region: 'prismeer' },
    { id: 'Hither swamp', label: '🐸 Hither swamp', setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: 'Downfall', label: '👑 Downfall', setting: 'outdoors', type: 'social', region: 'prismeer' },
    { id: "Bavlorna's hut", label: "🏚️ Bavlorna's hut", setting: 'indoors', type: 'adventure', region: 'prismeer' },
    { id: 'Walking Inn', label: '🐌 Walking Inn', setting: 'indoors', type: 'social', region: 'prismeer' },
    { id: 'Tellamy Hill', label: '⛰️ Tellamy Hill', setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: "Jingle-Jangle's cave", label: "🔑 Jingle-Jangle's cave", setting: 'indoors', type: 'dungeon', region: 'prismeer' },
    { id: 'Thither woods', label: '🌲 Thither woods', setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: 'Loomlurch', label: '🌳 Loomlurch', setting: 'both', type: 'adventure', region: 'prismeer' },
    { id: "Granny's kitchen", label: "🔥 Granny's kitchen", setting: 'indoors', type: 'adventure', region: 'prismeer' },
    { id: "Granny's study", label: "📚 Granny's study", setting: 'indoors', type: 'adventure', region: 'prismeer' },
    { id: "Granny's bedroom", label: "🛏️ Granny's bedroom", setting: 'indoors', type: 'adventure', region: 'prismeer' },
    { id: "Will's tree", label: "🌳 Will's tree", setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: "Lamorna's island", label: "🦄 Lamorna's island", setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: 'Wayward Pool', label: '💧 Wayward Pool', setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: 'Old fortress', label: '🏰 Old fortress', setting: 'both', type: 'adventure', region: 'prismeer' },
    { id: 'Yon peaks', label: '🗻 Yon peaks', setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: "Lamorna's lake", label: "🦄 Lamorna's lake", setting: 'outdoors', type: 'wilderness', region: 'prismeer' },
    { id: "Palace of Heart's Desire", label: "❄️ Palace of Heart's Desire", setting: 'indoors', type: 'special', region: 'prismeer' },
    { id: "Endelyn's theater", label: "🎭 Endelyn's theater", setting: 'indoors', type: 'adventure', region: 'prismeer' },
    { id: 'Fey crossing', label: '🍄 Fey crossing', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Twilight market', label: '🌙 Twilight market', setting: 'outdoors', type: 'social', region: 'feywild' },
    { id: 'Pixie revel', label: '✨ Pixie revel', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Talking-tree grove', label: '🌳 Talking-tree grove', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Mirror pool', label: '🪞 Mirror pool', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Hedge maze', label: '🌿 Hedge maze', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Toadstool village', label: '🍄 Toadstool village', setting: 'outdoors', type: 'social', region: 'feywild' },
    { id: 'Goblin market', label: '🛒 Goblin market', setting: 'outdoors', type: 'social', region: 'feywild' },
    { id: 'Satyr camp', label: '🐐 Satyr camp', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Moonlit glade', label: '🌕 Moonlit glade', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Thornwall', label: '🥀 Thornwall', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: "Will-o'-wisp fen", label: "👻 Will-o'-wisp fen", setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Fey road', label: '🛤️ Fey road', setting: 'outdoors', type: 'wilderness', region: 'feywild' },
    { id: 'Crystal cave', label: '💎 Crystal cave', setting: 'indoors', type: 'dungeon', region: 'feywild' },
    { id: 'Hag hut', label: '🏚️ Hag hut', setting: 'indoors', type: 'adventure', region: 'feywild' },
  ];

  const FEYWILD_ENEMIES = [
    { id: 'bullywug', name: 'Bullywug', label: '🐸 Bullywug', group: 'prismeer' },
    { id: 'giant-snake', name: 'Giant snake', label: '🐍 Giant snake', group: 'prismeer' },
    { id: 'mud-muffin', name: 'Mud muffin', label: '🧁 Mud muffin', group: 'prismeer' },
    { id: 'will-o-wisp', name: "Will-o'-wisp", label: "👻 Will-o'-wisp", group: 'prismeer' },
    { id: 'shambling-mound', name: 'Shambling mound', label: '🌿 Shambling mound', group: 'prismeer' },
    { id: 'insult-mound', name: 'Insult flower mound', label: '🌸 Insult mound', group: 'prismeer' },
    { id: 'fire-elemental', name: 'Fire elemental', label: '🔥 Fire elemental', group: 'prismeer' },
    { id: 'ragdoll', name: 'Ragdoll', label: '🧵 Ragdoll', group: 'prismeer' },
    { id: 'mimic-chair', name: 'Mimic chair', label: '🪑 Mimic chair', group: 'prismeer' },
    { id: 'marching-band', name: 'Marching band', label: '🎺 Marching band', group: 'prismeer' },
    { id: 'black-pudding', name: 'Black pudding', label: '⬛ Black pudding', group: 'prismeer' },
    { id: 'tree-creature', name: 'Tree creature', label: '🌲 Tree creature', group: 'prismeer' },
    { id: 'manticore', name: 'Manticore', label: '🦁 Manticore', group: 'prismeer' },
    { id: 'green-dragon', name: 'Green dragon', label: '🐉 Green dragon', group: 'prismeer' },
    { id: 'cloaked-assassin', name: 'Cloaked assassin', label: '🗡️ Cloaked assassin', group: 'prismeer' },
    { id: 'jabberwock', name: 'Jabberwock', label: '🐲 Jabberwock', group: 'prismeer' },
    { id: 'endelyn', name: 'Endelyn Moongrave', label: '🎭 Endelyn', group: 'prismeer' },
    { id: 'living-puppet', name: 'Living puppet', label: '🪆 Puppet', group: 'prismeer' },
    { id: 'redcap', name: 'Redcap', label: '🧢 Redcap', group: 'feywild' },
    { id: 'quickling', name: 'Quickling', label: '⚡ Quickling', group: 'feywild' },
    { id: 'darkling', name: 'Darkling', label: '🌑 Darkling', group: 'feywild' },
    { id: 'meenlock', name: 'Meenlock', label: '🦞 Meenlock', group: 'feywild' },
    { id: 'displacer-beast', name: 'Displacer beast', label: '🐾 Displacer beast', group: 'feywild' },
    { id: 'blink-dog', name: 'Blink dog', label: '🐕 Blink dog', group: 'feywild' },
    { id: 'scarecrow', name: 'Scarecrow', label: '🌾 Scarecrow', group: 'feywild' },
    { id: 'boggle', name: 'Boggle', label: '🫧 Boggle', group: 'feywild' },
    { id: 'yeth-hound', name: 'Yeth hound', label: '🐺 Yeth hound', group: 'feywild' },
    { id: 'harengon', name: 'Harengon brigand', label: '🐇 Harengon', group: 'feywild' },
    { id: 'animated-toy', name: 'Animated toy', label: '🧸 Animated toy', group: 'feywild' },
    { id: 'giant-toad', name: 'Giant toad', label: '🐸 Giant toad', group: 'feywild' },
    { id: 'vine-blight', name: 'Vine blight', label: '🌱 Vine blight', group: 'feywild' },
    { id: 'twig-blight', name: 'Twig blight', label: '🪵 Twig blight', group: 'feywild' },
    { id: 'sprite-swarm', name: 'Sprite swarm', label: '🧚 Sprite swarm', group: 'feywild' },
    { id: 'satyr', name: 'Satyr', label: '🐐 Satyr', group: 'feywild' },
    { id: 'dryad', name: 'Hostile dryad', label: '🌳 Dryad', group: 'feywild' },
    { id: 'hag', name: 'Hag', label: '🧙 Hag', group: 'feywild' },
    { id: 'giant-spider', name: 'Giant spider', label: '🕷️ Giant spider', group: 'feywild' },
    { id: 'owlbear', name: 'Owlbear', label: '🦉 Owlbear', group: 'feywild' },
    { id: 'rust-monster', name: 'Rust monster', label: '🦀 Rust monster', group: 'inevitable' },
    { id: 'tarrasque', name: 'Tarrasque', label: '🦖 Tarrasque', group: 'inevitable' },
  ];

  const ENEMY_GROUPS = [
    { id: 'prismeer', label: 'Prismeer foes' },
    { id: 'feywild', label: 'Feywild foes' },
    { id: 'inevitable', label: 'Inevitable (he swears)' },
  ];

  const SCENE_GROUPS = [
    {
      id: 'town',
      label: 'Town & Social',
      ids: [
        'Village', 'Town Square', 'Tavern', 'Inn', 'Market', 'Shop',
        'Temple', 'Blacksmith', 'Listening for Rumors',
      ],
    },
    {
      id: 'adventure',
      label: 'Adventure Sites',
      ids: ['Castle', 'Dungeon', 'Ruins', 'Cave', 'Crypt', 'Tower', 'Fort', 'Sewers', 'Mine'],
    },
    {
      id: 'terrain',
      label: 'Terrain & Wilds',
      ids: [
        'Forest', 'Mountains', 'Hills', 'Desert', 'Jungle', 'Plains',
        'Swamp / Marsh', 'Coast', 'Tundra', 'Bad Weather',
        'Travelling / On the Trail', 'Camp',
      ],
    },
    {
      id: 'prismeer',
      label: 'Prismeer',
      ids: FEYWILD_PLACES.filter((p) => p.region === 'prismeer').map((p) => p.id),
    },
    {
      id: 'feywild',
      label: 'Feywild',
      ids: FEYWILD_PLACES.filter((p) => p.region === 'feywild').map((p) => p.id),
    },
  ];

  const SETTINGS = [
    { id: 'indoors', label: '🏠 Indoors' },
    { id: 'outdoors', label: '🌲 Outdoors' },
  ];

  /** Which preset places make sense for each setting. Custom typed places always allowed. */
  const SCENES_BY_SETTING = {
    indoors: new Set([
      'Tavern', 'Inn', 'Shop', 'Temple', 'Blacksmith', 'Castle', 'Dungeon',
      'Cave', 'Crypt', 'Tower', 'Fort', 'Sewers', 'Mine', 'Listening for Rumors',
      ...FEYWILD_PLACES.filter((p) => p.setting === 'indoors' || p.setting === 'both').map((p) => p.id),
    ]),
    outdoors: new Set([
      'Village', 'Town Square', 'Market', 'Ruins', 'Forest', 'Mountains', 'Hills',
      'Desert', 'Jungle', 'Plains', 'Swamp / Marsh', 'Coast', 'Tundra', 'Bad Weather',
      'Travelling / On the Trail', 'Camp',
      ...FEYWILD_PLACES.filter((p) => p.setting === 'outdoors' || p.setting === 'both').map((p) => p.id),
    ]),
  };

  const WEATHER_OPTIONS = [
    { id: 'clear', label: '☀️ Clear' },
    { id: 'overcast', label: '☁️ Overcast' },
    { id: 'rain', label: '🌧️ Rain' },
    { id: 'storm', label: '⛈️ Storm' },
    { id: 'fog', label: '🌫️ Fog' },
    { id: 'snow', label: '❄️ Snow' },
    { id: 'blizzard', label: '🌬️ Blizzard' },
    { id: 'sweltering', label: '🔥 Sweltering' },
    { id: 'windy', label: '🍃 Windy' },
    { id: 'weird', label: '✨ Magical weather' },
  ];

  const LIGHTING_OPTIONS = [
    { id: 'bright', label: '🔆 Bright' },
    { id: 'dim', label: '🌗 Dim' },
    { id: 'candlelight', label: '🕯️ Candlelight' },
    { id: 'torches', label: '🔥 Torches' },
    { id: 'hearth', label: '🪵 Hearth glow' },
    { id: 'magical', label: '✨ Magical light' },
    { id: 'darkness', label: '🌑 Darkness' },
    { id: 'flickering', label: '💫 Flickering' },
  ];

  const ENVIRONMENT_SHARED = [
    { id: 'crowded', label: 'Crowded' },
    { id: 'empty', label: 'Empty' },
    { id: 'noisy', label: 'Noisy' },
    { id: 'quiet', label: 'Quiet' },
    { id: 'smoky', label: 'Smoky' },
    { id: 'wet', label: 'Wet' },
    { id: 'slippery', label: 'Slippery' },
    { id: 'cramped', label: 'Cramped' },
    { id: 'echoey', label: 'Echoey' },
    { id: 'unstable', label: 'Unstable' },
    { id: 'magical', label: 'Magical aura' },
    { id: 'festive', label: 'Festive' },
    { id: 'hostile', label: 'Hostile mood' },
    { id: 'bloodied', label: 'Bloodied' },
    { id: 'onFire', label: 'On fire' },
    { id: 'flooded', label: 'Flooded' },
    { id: 'dusty', label: 'Dusty' },
    { id: 'stinking', label: 'Stinking' },
  ];

  const ENVIRONMENT_INDOORS = [
    { id: 'tightQuarters', label: 'Tight quarters' },
    { id: 'multiLevel', label: 'Multiple levels' },
    { id: 'hiddenDoors', label: 'Hidden doors' },
  ];

  const ENVIRONMENT_OUTDOORS = [
    { id: 'highGround', label: 'High ground' },
    { id: 'cover', label: 'Plenty of cover' },
    { id: 'openField', label: 'Open field' },
    { id: 'difficultTerrain', label: 'Difficult terrain' },
  ];

  const SCENE_LABELS = {
    'Village': '🏘️ Village',
    'Tavern': '🍺 Tavern',
    'Inn': '🛏️ Inn',
    'Dungeon': '🗡️ Dungeon',
    'Castle': '🏰 Castle',
    'Ruins': '🏚️ Ruins',
    'Cave': '🕳️ Cave',
    'Crypt': '⚰️ Crypt',
    'Tower': '🗼 Tower',
    'Fort': '🛡️ Fort',
    'Sewers': '🐀 Sewers',
    'Mine': '⛏️ Mine',
    'Listening for Rumors': '👂 Rumors',
    'Town Square': '🏛️ Town Square',
    'Camp': '⛺ Camp',
    'Shop': '🏪 Shop',
    'Temple': '⛪ Temple',
    'Blacksmith': '🔨 Blacksmith',
    'Market': '🛒 Market',
    'Travelling / On the Trail': '🥾 On the Trail',
    'Mountains': '⛰️ Mountains',
    'Hills': '🌄 Hills',
    'Jungle': '🌴 Jungle',
    'Plains': '🌾 Plains',
    'Forest': '🌲 Forest',
    'Bad Weather': '🌧️ Bad Weather',
    'Desert': '🏜️ Desert',
    'Coast': '🌊 Coast',
    'Tundra': '❄️ Tundra',
    'Swamp / Marsh': '🐸 Swamp',
    'Carnival / Feywild (Wild Beyond The Witchlight)': '🎪 Carnival',
    'Walking in a Dungeon': '🗡️ Dungeon',
  };
  FEYWILD_PLACES.forEach((place) => {
    if (!SCENE_LABELS[place.id]) SCENE_LABELS[place.id] = place.label;
  });

  const SCENE_PATTERNS = {
    'Village': [/village|farmer|elder|barn|well|livestock|chickens|fence|homestead/i],
    'Tavern': [/tavern|bar\b|bartender|drink|ale|patron|barmaid|barman|cards|arm-wrestling/i],
    'Inn': [/inn|innkeeper|\broom\b|bed\b|breakfast|guest|window lock/i],
    'Dungeon': [/dungeon|trap|corridor|secret door|ceiling|floor tile|pressure plate|marking/i],
    'Walking in a Dungeon': [/dungeon|trap|corridor|secret door|ceiling|floor tile|pressure plate|marking/i],
    'Castle': [/castle|great hall|battlements|courtyard|noble|steward|lord|throne|tapestry|guard at the gate/i],
    'Ruins': [/ruin|rubble|collapsed|inscription|crumbled|debris|fallen/i],
    'Cave': [/cave|cavern|underground pool|dripping|bat\b|echo|narrow passage/i],
    'Crypt': [/crypt|tomb|sarcophag|undead|burial|sepulch/i],
    'Tower': [/tower|spiral stair|arrow slit|murder hole|landing|rooftop/i],
    'Fort': [/fort|garrison|palisade|barracks|officer of the watch|siege/i],
    'Sewers': [/sewer|grate|runoff|effluent|underground tunnel|rat/i],
    'Mine': [/mine|shaft|ore|timber support|cart rail|tunnel/i],
    'Listening for Rumors': [/rumor|gossip|eavesdrop|information|tall tale|evasive/i],
    'Town Square': [/town square|\bsquare\b|notice board|stall|crowd|guard patrol|politic/i],
    'Camp': [/camp|tent|bedroll|watch|campfire|cooking|first watch/i],
    'Shop': [/shop|haggling|merchandise|sell your loot|quality of the work/i],
    'Temple': [/temple|clergy|pray|healing|donation|prophec/i],
    'Blacksmith': [/blacksmith|repair|fitted|forge|armor upgrade/i],
    'Market': [/market|vendor|stall|best deals|haggling over prices/i],
    'Travelling / On the Trail': [/trail|path ahead|travel|tracks|bandit|scout|route forward/i],
    'Mountains': [/mountain|cliff|avalanche|summit|pass through the mountains/i],
    'Hills': [/hill|ridge|valley|crest|high ground|sheep trail/i],
    'Jungle': [/jungle|undergrowth|quicksand|dense vegetation/i],
    'Plains': [/plain|horizon|grassland|open country|settlements ahead/i],
    'Forest': [/forest|trees|wildlife|woodland|clearing|underbrush/i],
    'Bad Weather': [/rain|storm|weather|shelter|flooding|lightning|blizzard/i],
    'Desert': [/desert|sand|oasis|sandstorm|blazing sun|dune/i],
    'Coast': [/coast|shore|sea|tide|cliff|gull|fisher|salt|harbor|beach/i],
    'Tundra': [/tundra|snow|ice|frost|whiteout|aurora|frozen/i],
    'Swamp / Marsh': [/swamp|marsh|mud|quicksand|murky|bog|fen/i],
    'Carnival / Feywild (Wild Beyond The Witchlight)': [/carnival|feywild|prismeer|witchlight|zybilna|ticket|rigged/i],
    "Endelyn's theater": [/endelyn|endolyn|motherhorn|puppet theater|theatre|yon theater|mountain-top theater|living puppet|marionette/i],
  };

  /** Which targets make sense for each outcome type. */
  const TARGETS_FOR_OUTCOME = {
    roleplay: ['any', 'enemy', 'ally', 'self', 'environment', 'npc', 'object'],
    meanwhile: ['any', 'self', 'ally', 'npc', 'environment', 'object'],
    spell: ['any', 'enemy', 'ally', 'self', 'environment', 'npc', 'object'],
    hit: ['any', 'enemy', 'npc'],
    fail: ['any', 'self', 'ally', 'environment', 'object', 'enemy', 'npc'],
    success: ['any', 'self', 'ally', 'enemy', 'environment', 'npc', 'object'],
    failure: ['any', 'self', 'ally', 'environment', 'npc', 'object'],
    battleCry: ['any', 'enemy', 'ally', 'self', 'npc'],
    mockery: ['any', 'enemy', 'npc'],
    cuttingWords: ['any', 'enemy', 'npc'],
    trailCall: ['any', 'enemy', 'ally', 'npc', 'self'],
    focus: ['any', 'enemy', 'self', 'ally'],
    surge: ['any', 'self', 'enemy', 'ally', 'environment', 'npc'],
    insult: ['any', 'enemy', 'npc', 'ally', 'self'],
    compliment: ['any', 'ally', 'npc', 'self', 'enemy'],
    toast: ['any', 'ally', 'npc', 'self', 'enemy'],
    motivation: ['any', 'ally', 'self', 'npc', 'group'],
    introduction: ['any', 'ally', 'self', 'npc', 'enemy'],
    feyGambit: ['any', 'npc', 'enemy', 'ally'],
    paulHarvey: ['any', 'npc', 'ally', 'enemy', 'self', 'environment'],
    productPlacement: ['any', 'object', 'npc', 'environment', 'self'],
    infomercial: ['any', 'npc', 'object', 'group'],
    wrongSoundtrack: ['any', 'self', 'enemy', 'ally'],
    eulogy: ['any', 'ally', 'npc', 'enemy', 'self'],
    yelpReview: ['any', 'environment', 'object', 'npc'],
    previouslyOn: ['any', 'ally', 'npc', 'self', 'group'],
    natureDoc: ['any', 'enemy', 'npc', 'environment', 'self'],
    pharmaAd: ['any', 'object', 'ally', 'self', 'npc'],
    confessional: ['any', 'self', 'ally', 'enemy', 'npc'],
    cliffhanger: ['any', 'ally', 'enemy', 'group', 'self'],
    standup: ['any', 'npc', 'ally', 'environment', 'self'],
    roast: ['any', 'ally', 'npc', 'enemy', 'group', 'self'],
    troyMcClure: ['any', 'self', 'npc', 'group'],
    showtime: ['any', 'self', 'npc', 'group'],
    closer: ['any', 'self', 'npc', 'group'],
    inspiration: ['any', 'ally'],
    songOfRest: ['any', 'ally', 'group', 'self'],
    storytime: ['any', 'ally', 'npc', 'group', 'self', 'environment'],
    healBuff: ['any', 'ally', 'self'],
    flirt: ['any', 'npc', 'ally', 'enemy'],
    graffiti: ['any', 'environment', 'object'],
    travelBanter: ['any', 'ally', 'self', 'environment'],
    rally: ['any', 'ally', 'group', 'self'],
    downed: ['any', 'self', 'ally'],
  };

  const SITUATION_SHARED = {
    feyGambit: [
      'Rule of three', 'Reciprocity', 'True-name bluff', 'Octave / eight-day cycle',
    ],
    motivationCore: [
      'Before the door', 'After a knockout', 'Against the odds',
      'Don\'t you dare quit',
    ],
    paulHarvey: ['Rest of the story', 'After the fight', 'The reveal', 'Good day'],
    productPlacement: ['Mundane plug', 'World-changing plug', 'Mid-fight ad', 'Local inn'],
    infomercial: ['But wait', 'Free with purchase', 'Operators standing by', 'As seen here'],
    wrongSoundtrack: ['Wrong genre', 'Keeps going', 'Battle hymn', 'Love song'],
    eulogy: ['Fallen ally', 'Fallen foe', 'The empty chair', 'Too soon', 'A legend of history'],
    yelpReview: ['Inn', 'Tavern', 'Dungeon', 'Kitchen', 'Shop'],
    previouslyOn: ['After a rest', 'Camp', 'Morning after', 'Catching someone up'],
    natureDoc: ['Sneaking', 'Hovering', 'Hiding', 'Eavesdropping', 'The wildlife'],
    now: [
      'Unconscious attacker', 'The token', 'Find Amadore', 'Symbolic eclipse',
    ],
    pharmaAd: ['Healing Word', 'Potion', 'Bardic die', 'Ask your cleric', 'Side effects', 'As directed'],
    confessional: ['What really happened', 'I was the hero', 'They started it', 'Unseen camera', 'Confession'],
    cliffhanger: ['Heap of trouble', 'Don\'t go away', 'Freeze-frame', 'Just when they thought', 'We\'ll be right back'],
    standup: ['This place', 'The locals', 'I hovered', 'Don\'t drink that', 'Pretty view', 'Take my...'],
    roast: ['After-dinner roast', 'With love', 'They asked for this', 'Open on the target', 'The whole room', 'I kid I kid'],
    troyMcClure: ['You might remember me', 'Such ballads as', 'Such taverns as', 'Such near-wipes as', 'Currently appearing in', 'And tonight'],
    showtime: ['Tavern set', 'Street corner', 'Battlefield', 'After dinner', 'Encore', 'Captive audience'],
    closer: ['Good night', 'Walk-off', 'Last song', 'Tip the jar', 'That\'s the set'],
    inspiration: ['Spend the die', 'You got this', 'Before they roll', 'After they miss', 'Name the recipient'],
    songOfRest: ['Short rest', 'After the fight', 'Soft verse', 'Stay down and listen', 'A legend of history'],
    storytime: [
      'Once upon a time', 'Campfire', 'Tavern yarn', 'Tall tale', 'Cautionary',
      'Bedtime', 'Excuse', 'About this place', 'About the mark', 'The moral',
      'A legend of history',
    ],
    healBuff: ['Healing Word', 'While I cast', 'You stay up', 'Detail the buff', 'One breath'],
    flirt: ['Pickup line', 'Dedication', 'Across the room', 'After the save', 'Too on the nose'],
    graffiti: ['Was here', 'Dirty rhyme', 'Cryptic', 'For a good time', 'Tag', 'Arrow'],
    travelBanter: ['A thought', 'Did you know', 'Gold Box', 'Baldur\'s Gate', 'We should rest', 'Are we there yet'],
    rally: ['They may take our lives', 'Ride now', 'This day', 'I see the same fear', 'Hold the line', 'For this place'],
    downed: ['0 HP', 'Death save', 'Not a eulogy', 'Stay with me', 'Last joke'],
  };

  const SITUATION_BY_CLASS = {
    bard: {
      scene: [
        'Busking', 'Haggling', 'Hovering nearby', 'Hanging back',
        'Short rest / tune up', 'Forgetting a name', 'Watching the chairs',
        'Eavesdropping', 'Spending Lucky',
      ],
      motivation: [...SITUATION_SHARED.motivationCore, 'Bardic Inspiration energy'],
    },
    ranger: {
      scene: [
        'Scout ahead', 'Watch the back trail', 'Count arrows', 'Check the latch twice',
        'Nock the longbow', 'Hunter\'s Mark', 'Hanging back', 'Eavesdropping',
        'Camouflage', 'Haggling',
      ],
      motivation: [...SITUATION_SHARED.motivationCore, 'Steady the line'],
      trailCall: ['Mark the target', 'Hold', 'Loose', 'Back trail', 'Hunter\'s Mark'],
    },
    monk: {
      scene: [
        'Wrap knuckles', 'Count breaths', 'Watch the door', 'Plant feet',
        'Sip from a flask', 'Crown of Remembrance', 'Short rest',
        'Hanging back', 'Eavesdropping',
      ],
      motivation: [...SITUATION_SHARED.motivationCore, 'Focus up'],
      focus: ['Flurry of Blows', 'Stunning Strike', 'Patient Defense', 'Step of the Wind', 'Crown of Remembrance'],
    },
    sorcerer: {
      scene: [
        'Watch a spark', 'Listen for a surge', 'Fuss the wings',
        'Hum something unstable', 'Crystal in hand', 'Hanging back',
        'Eavesdropping', 'Haggling',
      ],
      motivation: [...SITUATION_SHARED.motivationCore, 'Ride the surge'],
      surge: ['Tides of Chaos', 'The spark jumps', 'Ride it', 'Don\'t ride it', 'Chaos Bolt'],
    },
    generic: {
      scene: ['Haggling', 'Hanging back', 'Eavesdropping', 'Watch the door', 'Short rest'],
      motivation: [...SITUATION_SHARED.motivationCore],
    },
  };

  const SITUATION_BY_CHARACTER = {
    blingus: [
      'Forgot their names', 'Bathe the curse', 'Supervise the oven', 'Costume neck',
    ],
    puck: [
      'Granny\'s head', 'Stay at 30 feet', 'Careful Fireball', 'Costume head',
    ],
    bruck: [
      'Costume rear', 'Tanked it', 'Can\'t breathe', 'Oh well',
    ],
    vadania: [
      'Took the rear', 'Redeem the shot', 'Write it down', 'Watch the mist',
    ],
  };

  function speakerCharacterId() {
    return window.CharacterSheet?.getActiveId?.()
      || window.BlingusSite?.lockedCharacterId?.()
      || '';
  }

  function speakerClassKey() {
    const keys = window.CharacterSheet?.classKeys?.() || [];
    if (keys.includes('bard')) return 'bard';
    if (keys.includes('ranger')) return 'ranger';
    if (keys.includes('monk')) return 'monk';
    if (keys.includes('sorcerer')) return 'sorcerer';
    return keys[0] || 'generic';
  }

  function speakerIsFairy() {
    const race = String(window.CharacterSheet?.get?.()?.identity?.race || '').toLowerCase();
    return /\bfairy\b|\bfey\b/.test(race);
  }

  function meanwhileLabel() {
    return ({
      bard: '🧚 Meanwhile',
      ranger: '🌲 Meanwhile',
      monk: '🧘 Meanwhile',
      sorcerer: '🕯️ Meanwhile',
    }[speakerClassKey()] || '👀 Meanwhile');
  }

  function decorateMods(mods) {
    return mods.map((mod) => (
      mod.id === 'meanwhile' ? { ...mod, label: meanwhileLabel() } : mod
    ));
  }

  function getSituationChips(outcomeMod) {
    const pack = SITUATION_BY_CLASS[speakerClassKey()] || SITUATION_BY_CLASS.generic;
    if (outcomeMod === 'roleplay' || outcomeMod === 'meanwhile') {
      const who = speakerCharacterId();
      const mine = SITUATION_BY_CHARACTER[who] || [];
      return (SITUATION_SHARED.now || []).concat(mine, pack.scene || []);
    }
    if (outcomeMod === 'motivation') return pack.motivation || SITUATION_SHARED.motivationCore;
    if (outcomeMod === 'feyGambit') return SITUATION_SHARED.feyGambit;
    if (SITUATION_SHARED[outcomeMod]) return SITUATION_SHARED[outcomeMod];
    return pack[outcomeMod] || [];
  }

  function getTargetList() {
    const selfLabel = speakerIsFairy() ? '🧚 Self' : '👤 Self';
    return TARGETS.map((target) => (
      target.id === 'self' ? { ...target, label: selfLabel } : target
    ));
  }

  function outcomeModLabel(id) {
    return decorateMods(OUTCOME_MODS).find((mod) => mod.id === id)?.label || id;
  }

  const MOTIVATION_AUDIENCE_CHIPS = [
    'The party',
    'The party and NPCs',
    'A crowd',
    'Townsfolk',
    'Local allies',
    'Kids',
    'Guards / militia',
  ];

  const ENEMY_PATTERN = /\b(their|them|they|foe|foes|enemy|enemies|opponent|target|adversary|my target)\b/i;
  const SELF_HARM_PATTERN = /\b(myself|my own|my hand|my fingers|my feet|my face|my knees|my palm|cut myself|nearly hitting myself|nearly cuts my own|singed my own|backfires.*my own)\b/i;

  const TARGETS = [
    { id: 'any', label: 'Any', multi: false },
    { id: 'enemy', label: '👹 Enemy', patterns: [/\b(their|them|foe|foes|enemy|enemies|opponent|target|adversary)\b/i] },
    { id: 'ally', label: '🤝 Ally', patterns: [/\b(party|ally|allies|friend|companion|teammate|fellow adventurer)\b/i] },
    { id: 'self', label: '🧚 Self', patterns: [/\b(I|my|myself|me)\b/] },
    { id: 'environment', label: '🏔️ Environment', patterns: [/\b(ground|wall|walls|door|terrain|weather|path|tree|rock|floor|ceiling|mountain|forest|dungeon|room|camp|swamp|plain|jungle|desert|trail|obstacle|beam|undergrowth)\b/i] },
    { id: 'npc', label: '👥 NPC', patterns: [/\b(bartender|innkeeper|merchant|vendor|guard|clergy|local|patron|blacksmith|people|crowd|someone|stranger|creature|animal|beast)\b/i] },
    { id: 'group', label: '📣 Group', patterns: [/\b(party|crowd|townsfolk|militia|guards|kids|allies|group|everyone)\b/i] },
    { id: 'object', label: '📦 Object', patterns: [/\b(equipment|gear|weapon|armor|item|coin|coins|drink|map|chest|bed|furniture|merchandise|bedroll|tent|daggers|arrow|bolt|blade)\b/i] },
  ];

  let state = {
    location: null,
    setting: null,
    weather: null,
    lighting: null,
    environment: [],
    pace: null,
    outcomeMod: null,
    attackType: null,
    subtype: null,
    castResult: null,
    targets: ['any'],
    focusName: '',
    situation: '',
    rollBanner: '',
    rollVerdict: '',
  };

  let activeSection = 'outcomes';
  let onChangeCallback = null;
  let panelEl = null;
  let sceneSelectEl = null;
  let sceneSummaryEl = null;
  let sceneStepEl = null;
  let settingChipsEl = null;
  let placeBlockEl = null;
  let sceneGroupsEl = null;
  let sceneInputEl = null;
  let sceneInputBound = false;
  let conditionBlockEl = null;
  let weatherBlockEl = null;
  let weatherChipsEl = null;
  let lightingBlockEl = null;
  let lightingChipsEl = null;
  let environmentChipsEl = null;
  let moodStepEl = null;
  let moodSummaryEl = null;
  let outcomeStepEl = null;
  let outcomeSummaryEl = null;
  let outcomeLabelEl = null;
  let outcomeEl = null;
  let paceSummaryEl = null;
  let paceStepEl = null;
  let paceLabelEl = null;
  let paceChipsEl = null;
  let attackTypeStepEl = null;
  let attackTypeSummaryEl = null;
  let attackTypeLabelEl = null;
  let attackTypeChipsEl = null;
  let detailStepEl = null;
  let detailSummaryEl = null;
  let detailSelectEl = null;
  let detailChipsEl = null;
  let detailLabelEl = null;
  let castResultStepEl = null;
  let castResultSummaryEl = null;
  let castResultLabelEl = null;
  let castResultChipsEl = null;
  let roleplayHintEl = null;
  let targetStepEl = null;
  let targetSummaryEl = null;
  let targetLabelEl = null;
  let targetEl = null;
  const YELP_STARS_KEY = 'blingusYelpStarsV1';
  const DEFAULT_YELP_STARS = 3;

  function getYelpStars() {
    try {
      const n = Number(localStorage.getItem(YELP_STARS_KEY));
      if (n >= 1 && n <= 5) return n;
    } catch (e) {
      /* ignore */
    }
    return DEFAULT_YELP_STARS;
  }

  function setYelpStars(n) {
    const next = Math.min(5, Math.max(1, Number(n) || DEFAULT_YELP_STARS));
    try {
      localStorage.setItem(YELP_STARS_KEY, String(next));
    } catch (e) {
      /* ignore */
    }
    if (window.OutcomeGenerate?.clearLastResult) {
      window.OutcomeGenerate.clearLastResult();
    }
    renderYelpStars();
    notifyChange();
    return next;
  }

  let nameBlockEl = null;
  let yelpStarsLabelEl = null;
  let yelpStarsEl = null;
  let yelpStarsHintEl = null;
  let situationLabelEl = null;
  let situationChipsEl = null;
  let audienceLabelEl = null;
  let audienceChipsEl = null;
  let partyChipsEl = null;
  let enemyGroupsEl = null;
  let nameInputEl = null;
  let nameInputBound = false;
  let summaryEl = null;
  let expandedStep = 'pace';
  let stepSummaryBound = false;

  function isWorkflowSection(section) {
    return WORKFLOW_SECTIONS.has(section);
  }

  function getSceneIds() {
    const fromActions = Object.keys(window.BlingusData?.characterActions || {});
    const fromTypes = Object.keys(window.BlingusData?.sceneTypes || {});
    const fey = FEYWILD_PLACES.map((p) => p.id);
    const extra = window.WorkflowCatalog?.getAddedPlaceIds?.() || [];
    const hidden = new Set(window.WorkflowCatalog?.getHiddenPlaceIds?.() || []);
    const base = (fromActions.length || fromTypes.length)
      ? uniqueIds(fromActions.concat(fromTypes, fey, extra))
      : uniqueIds(fey.concat(extra));
    return base.filter((id) => !hidden.has(id));
  }

  function normalizeLocationId(locationId) {
    if (locationId === 'Walking in a Dungeon') return 'Dungeon';
    if (locationId === 'Puppet theater' || locationId === 'Motherhorn' || locationId === "Endolyn's theater") {
      return "Endelyn's theater";
    }
    return locationId;
  }

  function getSceneLabel(id) {
    const cat = window.WorkflowCatalog?.loadCatalog?.();
    const edited = cat?.places?.edited?.[id]?.label;
    if (edited) return edited;
    const added = (cat?.places?.added || []).find((p) => p.id === id);
    if (added?.label) return added.label;
    return SCENE_LABELS[id] || SCENE_LABELS[normalizeLocationId(id)] || id;
  }

  function placeAllowed(id, setting) {
    const meta = window.WorkflowCatalog?.getPlaceMeta?.(id);
    if (meta?.setting) {
      return meta.setting === 'both' || meta.setting === setting || !setting;
    }
    const allowed = SCENES_BY_SETTING[setting];
    if (!allowed || !setting) return true;
    return allowed.has(id);
  }

  function taggedEnvironmentDefaults() {
    return ENVIRONMENT_SHARED.map((o) => Object.assign({}, o, { scope: 'shared' }))
      .concat(ENVIRONMENT_INDOORS.map((o) => Object.assign({}, o, { scope: 'indoors' })))
      .concat(ENVIRONMENT_OUTDOORS.map((o) => Object.assign({}, o, { scope: 'outdoors' })));
  }

  function getCatalogDefaults() {
    return {
      placeGroups: SCENE_GROUPS,
      places: FEYWILD_PLACES,
      enemies: FEYWILD_ENEMIES,
      enemyGroups: ENEMY_GROUPS,
      lighting: LIGHTING_OPTIONS,
      environment: taggedEnvironmentDefaults(),
    };
  }

  function defaultLocation() {
    const scenes = getSceneIds();
    return scenes.includes('Tavern') ? 'Tavern' : (scenes[0] || null);
  }

  function isCombatMod(outcomeMod) {
    return outcomeMod === 'hit' || outcomeMod === 'fail';
  }

  function isSkillMod(outcomeMod) {
    return outcomeMod === 'success' || outcomeMod === 'failure';
  }

  function isSpellMod(outcomeMod) {
    return outcomeMod === 'spell';
  }

  const CAST_RESULTS = [
    { id: 'success', label: '✅ They fail the save' },
    { id: 'failure', label: '❌ They make the save' },
    { id: 'na', label: '— N/A (no save / skip)' },
  ];

  function selectedSpell(workflowState = state) {
    const name = String(workflowState.subtype || '').trim();
    if (!name) return null;
    const spells = window.CharacterSheet?.get?.()?.spells || [];
    return spells.find((s) => String(s.name || '').trim().toLowerCase() === name.toLowerCase()) || { name };
  }

  function selectedSpellKind(workflowState = state) {
    const spell = selectedSpell(workflowState);
    if (!spell || !window.CharacterSheet?.resolveSpellKind) return '';
    return window.CharacterSheet.resolveSpellKind(spell);
  }

  function isMagicDetail(workflowState = state) {
    return isSpellMod(workflowState.outcomeMod)
      || (isCombatMod(workflowState.outcomeMod) && workflowState.attackType === 'magic');
  }

  function isMultiAreaSpell(workflowState = state) {
    if (!isMagicDetail(workflowState)) return false;
    const spell = selectedSpell(workflowState);
    if (!spell || !window.CharacterSheet?.resolveSpellTargets) return false;
    return window.CharacterSheet.resolveSpellTargets(spell) === 'multi';
  }

  function isSaveOrDamageSpell(workflowState = state) {
    const kind = selectedSpellKind(workflowState);
    return kind === 'save' || kind === 'damage';
  }

  function isMultiSaveSpell(workflowState = state) {
    return isSaveOrDamageSpell(workflowState) && isMultiAreaSpell(workflowState);
  }

  function castResultOptions(workflowState = state) {
    const options = CAST_RESULTS.filter((r) => r.id !== 'na');
    if (isMultiSaveSpell(workflowState)) {
      options.push({ id: 'mixed', label: '🔀 Mixed (some fail, some make)' });
    }
    options.push(CAST_RESULTS.find((r) => r.id === 'na'));
    return options;
  }

  function needsCastResult(workflowState = state) {
    return isMagicDetail(workflowState) && isSaveOrDamageSpell(workflowState);
  }

  function spellCastResult(workflowState = state) {
    return needsCastResult(workflowState) ? (workflowState.castResult || '') : '';
  }

  function isSpeechMod(outcomeMod) {
    return Boolean(SPEECH_META[outcomeMod]);
  }

  function isSceneBeatMod(outcomeMod) {
    return outcomeMod === 'roleplay' || outcomeMod === 'meanwhile';
  }

  function needsDetail(outcomeMod) {
    return isCombatMod(outcomeMod) || isSkillMod(outcomeMod) || isSpellMod(outcomeMod);
  }

  function needsAttackType(outcomeMod) {
    return isCombatMod(outcomeMod);
  }

  function subtypeIsSpell(name) {
    const needle = String(name || '').trim().toLowerCase();
    if (!needle) return false;
    const spells = window.CharacterSheet?.get?.()?.spells || [];
    return spells.some((s) => String(s.name || '').trim().toLowerCase() === needle);
  }

  function defaultSubtype(outcomeMod) {
    if (isSkillMod(outcomeMod)) return getSkillNames()[0] || SKILL_NAMES[0];
    return null;
  }

  function attackTypeLabel(attackType) {
    return ATTACK_TYPES.find((t) => t.id === attackType)?.label || attackType || '';
  }

  function defaultOutcomeMod(section = activeSection) {
    if (section === 'criticalHits') return 'hit';
    if (section === 'criticalFailures') return 'fail';
    if (section === 'skillChecks') return 'success';
    if (section === 'actions') return 'roleplay';
    // Unified outcomes wizard starts blank until the user picks.
    return null;
  }

  function getOutcomeModsForSection(section = activeSection) {
    let mods = OUTCOME_MODS;
    if (section === 'actions') mods = OUTCOME_MODS.filter((m) => m.id === 'roleplay');
    else if (section === 'criticalHits') mods = OUTCOME_MODS.filter((m) => m.id === 'hit');
    else if (section === 'criticalFailures') mods = OUTCOME_MODS.filter((m) => m.id === 'fail');
    else if (section === 'skillChecks') mods = OUTCOME_MODS.filter((m) => m.id === 'success' || m.id === 'failure');
    else if (section === 'kit') {
      const kit = new Set(KIT_MOD_IDS);
      mods = OUTCOME_MODS.filter((m) => kit.has(m.id));
    } else if (section === 'cast') {
      const cast = new Set(CAST_MOD_IDS);
      mods = OUTCOME_MODS.filter((m) => cast.has(m.id));
    } else if (section !== 'outcomes') mods = OUTCOME_MODS;

    const allowedIds = MODS_BY_PACE[state.pace];
    if (allowedIds) {
      const allow = new Set(allowedIds);
      mods = mods.filter((m) => allow.has(m.id));
    }
    if (window.CharacterSheet?.allowsOutcomeMod) {
      mods = mods.filter((m) => window.CharacterSheet.allowsOutcomeMod(m.id));
    }
    return decorateMods(mods);
  }

  function clampOutcomeMod(outcomeMod = state.outcomeMod, section = activeSection) {
    if (!outcomeMod) return null;
    const allowed = getOutcomeModsForSection(section).map((m) => m.id);
    return allowed.includes(outcomeMod) ? outcomeMod : defaultOutcomeMod(section);
  }

  function applyTabPreset(section) {
    if (section === 'actions' || section === 'criticalHits'
      || section === 'criticalFailures' || section === 'skillChecks') {
      section = 'outcomes';
    }
    if (section !== 'kit' && section !== 'cast' && section !== 'outcomes') {
      section = 'outcomes';
    }
    activeSection = section;
    // Fresh wizard each time you open Outcomes, starting from this character's last picks.
    resetWizardState();
    restorePickMemory();
    if (window.OutcomeGenerate?.clearLastResult) {
      window.OutcomeGenerate.clearLastResult();
    }
    renderPanel();
    notifyChange();
  }

  function memoryCharacterId() {
    const id = window.OutcomeGenerate?.personalityId?.() || speakerCharacterId() || 'blingus';
    return String(id).toLowerCase();
  }

  function readPickMemory() {
    try {
      const raw = JSON.parse(localStorage.getItem(PICK_MEMORY_KEY + ':' + memoryCharacterId()) || 'null');
      return raw && typeof raw === 'object' ? raw : {};
    } catch (e) {
      return {};
    }
  }

  function readRecentPicks() {
    try {
      const raw = JSON.parse(localStorage.getItem(PICK_RECENT_KEY + ':' + memoryCharacterId()) || '[]');
      return Array.isArray(raw) ? raw.filter((id) => typeof id === 'string').slice(0, RECENT_MAX) : [];
    } catch (e) {
      return [];
    }
  }

  function rememberPick(pace, outcomeMod) {
    if (activeSection !== 'outcomes') return;
    const who = memoryCharacterId();
    try {
      localStorage.setItem(PICK_MEMORY_KEY + ':' + who, JSON.stringify({ pace: pace || null, outcomeMod: outcomeMod || null }));
      if (outcomeMod) {
        const recent = [outcomeMod].concat(readRecentPicks().filter((id) => id !== outcomeMod)).slice(0, RECENT_MAX);
        localStorage.setItem(PICK_RECENT_KEY + ':' + who, JSON.stringify(recent));
      }
    } catch (e) {
      // Storage full or blocked: the picker still works, it just forgets.
    }
  }

  /** Put back this character's last battle/roleplay choice and outcome type. */
  function restorePickMemory() {
    if (activeSection !== 'outcomes') return;
    const saved = readPickMemory();
    if (!saved.pace || !MODS_BY_PACE[saved.pace]) return;
    state.pace = saved.pace;
    expandedStep = 'outcome';
    const mod = saved.outcomeMod;
    if (mod && getOutcomeModsForSection().some((m) => m.id === mod)) {
      state.outcomeMod = mod;
      state.targets = (mod === 'mockery' || mod === 'cuttingWords') ? ['enemy'] : ['any'];
      state.targets = sanitizeTargets(state.outcomeMod, state.targets);
    }
  }

  function resetWizardState() {
    state.pace = null;
    state.outcomeMod = null;
    state.setting = null;
    state.location = null;
    state.weather = null;
    state.lighting = null;
    state.environment = [];
    state.attackType = null;
    state.subtype = null;
    state.targets = ['any'];
    state.focusName = '';
    state.situation = '';
    state.rollBanner = '';
    state.rollVerdict = '';
    expandedStep = 'pace';
  }

  function beginFromRoll(payload) {
    if (!payload || payload.verdict === 'miss') {
      return false;
    }
    const alreadyOutcomes = window.TabNavigation?.getCurrentSection?.() === 'outcomes';
    const saved = alreadyOutcomes ? {
      pace: state.pace,
      setting: state.setting,
      location: state.location,
      weather: state.weather,
      lighting: state.lighting,
      environment: (state.environment || []).slice(),
      targets: (state.targets || []).slice(),
      focusName: state.focusName,
      situation: state.situation,
    } : null;

    if (window.TabNavigation?.switchToSection) {
      window.TabNavigation.switchToSection('outcomes');
    } else {
      showPanel(true);
      applyTabPreset('outcomes');
    }

    if (saved) {
      state.pace = saved.pace;
      state.setting = saved.setting;
      state.location = saved.location;
      state.weather = saved.weather;
      state.lighting = saved.lighting;
      state.environment = saved.environment;
      state.targets = saved.targets;
      state.focusName = saved.focusName;
      state.situation = saved.situation;
    }

    if (payload.kind === 'weapon') {
      state.pace = 'battle';
      state.outcomeMod = payload.outcomeMod || (payload.verdict === 'fumble' ? 'fail' : 'hit');
      if (payload.attackType) state.attackType = payload.attackType;
      if (payload.label) state.subtype = payload.label;
    } else {
      state.outcomeMod = payload.outcomeMod || (payload.verdict === 'failure' ? 'failure' : 'success');
      if (payload.label) state.subtype = payload.label;
    }
    state.rollBanner = payload.banner
      || (window.D20Roll?.bannerText?.(payload.kind, payload.natural, payload.verdict) || '');
    state.rollVerdict = payload.verdict || '';
    state.outcomeMod = clampOutcomeMod(state.outcomeMod);
    expandedStep = nextIncompleteStep();
    renderPanel();
    notifyChange();
    scrollContentIntoView();
    return true;
  }

  function environmentOptionsFor(setting = state.setting) {
    if (window.WorkflowCatalog?.getEnvironment) {
      return window.WorkflowCatalog.getEnvironment(setting, taggedEnvironmentDefaults());
    }
    const shared = ENVIRONMENT_SHARED.slice();
    if (setting === 'indoors') return shared.concat(ENVIRONMENT_INDOORS);
    if (setting === 'outdoors') return shared.concat(ENVIRONMENT_OUTDOORS);
    return shared;
  }

  function lightingOptionsFor() {
    return window.WorkflowCatalog?.getLighting?.(LIGHTING_OPTIONS) || LIGHTING_OPTIONS;
  }

  function formatEnvironment(ids = state.environment) {
    const opts = environmentOptionsFor();
    return (ids || [])
      .map((id) => opts.find((o) => o.id === id)?.label || id)
      .filter(Boolean);
  }

  /** Payload for Claude generation from the current tree. */
  function getGenerateSelection() {
    const ctx = resolveOutcomeContext();
    if (!ctx.ready) {
      return { ready: false, reason: ctx.reason };
    }
    const targets = sanitizeTargets(state.outcomeMod, state.targets);
    const target = targets.includes('any') ? 'any' : targets.join(', ');
    const name = (state.focusName || '').trim();
    const mood = window.OutcomeGenerate?.getMood?.() || '';
    const rating = window.OutcomeGenerate?.getRating?.() || '';
    const humor = window.OutcomeGenerate?.getHumor?.() || 3;
    return {
      ready: true,
      scene: ctx.location,
      setting: state.setting || '',
      weather: state.weather || '',
      lighting: state.lighting || '',
      environment: formatEnvironment(),
      outcome: state.outcomeMod,
      attackType: (state.outcomeMod === 'mockery' || state.outcomeMod === 'cuttingWords' || isSpellMod(state.outcomeMod))
        ? 'magic'
        : (isSkillMod(state.outcomeMod) && subtypeIsSpell(state.subtype) ? 'magic' : (state.attackType || '')),
      detail: state.outcomeMod === 'mockery' ? 'Vicious Mockery'
        : state.outcomeMod === 'cuttingWords' ? 'Cutting Words'
        : (state.subtype || ''),
      target,
      name,
      intent: (state.situation || '').trim(),
      castResult: spellCastResult(),
      spellKind: isMagicDetail() ? (selectedSpellKind() || '') : '',
      spellTargets: isMagicDetail()
        ? (window.CharacterSheet?.resolveSpellTargets?.(selectedSpell()) || 'single')
        : '',
      partyMember: isPartyFocusName(name),
      mood,
      rating,
      humor,
      yelpStars: state.outcomeMod === 'yelpReview' ? getYelpStars() : 0,
      pace: state.pace || '',
      combatRound: state.pace === 'battle',
      count: state.pace === 'battle' ? BATTLE_LINE_COUNT : ROLEPLAY_LINE_COUNT,
      summary: buildSummary(ctx),
      metaLabel: ctx.metaLabel,
      modalPrefix: ctx.modalPrefix,
      section: ctx.section,
      category: ctx.category,
    };
  }

  function isPartyFocusName(name) {
    const needle = String(name || '').trim().toLowerCase();
    if (!needle) return false;
    if (PARTY_NAME_ALIASES[needle]) return true;
    return getPartyMembers().some((member) => {
      const full = member.name.toLowerCase();
      const first = full.split(/\s+/)[0];
      return needle === full || needle === first || needle === member.id.toLowerCase();
    });
  }

  function showNamePicker(outcomeMod = state.outcomeMod, targets = state.targets) {
    if (isSpeechMod(outcomeMod) || isSceneBeatMod(outcomeMod)) return true;
    const personTargets = new Set(['ally', 'enemy', 'npc', 'self']);
    return sanitizeTargets(outcomeMod, targets).some((id) => personTargets.has(id));
  }

  function resolveOutcomeContext(workflowState = state) {
    const location = normalizeLocationId(workflowState.location);
    const { outcomeMod, subtype } = workflowState;

    if (!workflowState.pace) {
      return { ready: false, reason: 'In battle or out of battle first.' };
    }

    if (!outcomeMod) {
      return { ready: false, reason: 'Start with what happened — pick an outcome type.' };
    }

    if (!workflowState.setting) {
      return { ready: false, reason: 'Indoors or outdoors first.' };
    }

    if (!location) {
      return { ready: false, reason: 'Where exactly? Pick a place or type one.' };
    }

    if (isSceneBeatMod(outcomeMod)) {
      return {
        ready: true,
        section: 'actions',
        category: location,
        location,
        outcomeMod,
        metaLabel: outcomeMod === 'meanwhile' ? 'Meanwhile' : 'Action',
        modalPrefix: outcomeMod === 'meanwhile' ? meanwhileLabel().split(' ')[0] : '🎭',
      };
    }

    if (isSpellMod(outcomeMod)) {
      if (!subtype) {
        return { ready: false, reason: 'Which spell? Pick one below.' };
      }
      if (needsCastResult(workflowState) && !workflowState.castResult) {
        return { ready: false, reason: 'Saving throw? Fail, make, mixed, or N/A.' };
      }
      return {
        ready: true,
        section: 'actions',
        category: location,
        location,
        outcomeMod,
        metaLabel: 'Spell',
        modalPrefix: '✨',
      };
    }

    if (isSpeechMod(outcomeMod)) {
      const meta = SPEECH_META[outcomeMod];
      return {
        ready: true,
        section: meta.section,
        category: meta.category,
        location,
        outcomeMod,
        metaLabel: meta.metaLabel,
        modalPrefix: meta.modalPrefix,
      };
    }

    if (isCombatMod(outcomeMod) && !workflowState.attackType) {
      return { ready: false, reason: 'Attack type? Slash, pierce, blunt, or magic.' };
    }

    if (!subtype) {
      return {
        ready: false,
        reason: isCombatMod(outcomeMod)
          ? 'Which weapon or bard spell? Pick one below.'
          : isSpellMod(outcomeMod)
            ? 'Which spell? Pick one below.'
            : 'Which skill? Pick one below.',
      };
    }

    if (needsCastResult(workflowState) && !workflowState.castResult) {
      return { ready: false, reason: 'Saving throw? Fail, make, mixed, or N/A.' };
    }

    if (outcomeMod === 'hit') {
      return {
        ready: true,
        section: 'criticalHits',
        category: subtype,
        location,
        outcomeMod,
        attackType: workflowState.attackType,
        metaLabel: 'Critical Hit',
        modalPrefix: '⚔️',
      };
    }

    if (outcomeMod === 'fail') {
      return {
        ready: true,
        section: 'criticalFailures',
        category: subtype,
        location,
        outcomeMod,
        attackType: workflowState.attackType,
        metaLabel: 'Critical Fail',
        modalPrefix: '💥',
      };
    }

    if (outcomeMod === 'success') {
      return {
        ready: true,
        section: 'skillChecks',
        category: `${subtype} - Success`,
        location,
        outcomeMod,
        metaLabel: 'Skill Check — Success',
        modalPrefix: '✅',
      };
    }

    if (outcomeMod === 'failure') {
      return {
        ready: true,
        section: 'skillChecks',
        category: `${subtype} - Failure`,
        location,
        outcomeMod,
        metaLabel: 'Skill Check — Failure',
        modalPrefix: '❌',
      };
    }

    return { ready: false, reason: 'Pick an outcome type above.' };
  }

  function getAllowedTargetIds(outcomeMod = state.outcomeMod) {
    return TARGETS_FOR_OUTCOME[outcomeMod] || ['any'];
  }

  function sanitizeTargets(outcomeMod = state.outcomeMod, targets = state.targets) {
    const allowed = new Set(getAllowedTargetIds(outcomeMod));
    const next = targets.filter((id) => allowed.has(id));
    if (!next.length || next.includes('any')) return ['any'];
    return next;
  }

  function getActiveTargets(workflowState = state) {
    const targets = sanitizeTargets(workflowState.outcomeMod, workflowState.targets);
    if (targets.includes('any')) return [];
    return targets;
  }

  function textMatchesTargetId(text, targetId) {
    const target = TARGETS.find((t) => t.id === targetId);
    if (!target?.patterns) return targetId === 'any';
    const haystack = String(text);
    return target.patterns.some((pattern) => pattern.test(haystack));
  }

  function textMatchesTargets(text, targetIds) {
    const active = targetIds.filter((id) => id !== 'any');
    if (!active.length) return false;
    return active.some((targetId) => textMatchesTargetId(text, targetId));
  }

  function textMatchesScene(text, locationId) {
    const normalized = normalizeLocationId(locationId);
    const patterns = SCENE_PATTERNS[normalized] || SCENE_PATTERNS[locationId];
    if (!patterns?.length) return false;
    const haystack = String(text);
    return patterns.some((pattern) => pattern.test(haystack));
  }

  function speakerWantsBardVoice() {
    return Boolean(window.CharacterSheet?.hasBardic?.());
  }

  function speakerHasWings() {
    const id = window.CharacterSheet?.getActiveId?.();
    if (id === 'blingus' || id === 'puck') return true;
    const race = String(window.CharacterSheet?.get?.()?.identity?.race || '').toLowerCase();
    return /\bfairy\b|\bfey\b/.test(race);
  }

  const BARD_VOICE_RE = /bardic|\blike a bard\b|scout bard|detective bard|skipped rehearsal|second verse|between verses|dropped lute|\bencore\b|clarinet|karaoke|planned the applause|my own stunt show|sold tickets|years of bardic|\bbard who\b|bard mistake|classic bard|the stumble was the bit|like I planned the applause/i;
  const WING_SHOW_RE = /wings flutter/i;

  function lineFitsSpeaker(text) {
    const line = String(text || '');
    if (speakerWantsBardVoice()) return true;
    if (BARD_VOICE_RE.test(line)) return false;
    if (WING_SHOW_RE.test(line) && !speakerHasWings()) return false;
    return true;
  }

  function filterSpeakerLines(lines) {
    if (!Array.isArray(lines)) return [];
    return lines.filter(lineFitsSpeaker);
  }

  function getSceneOutcomeLines(locationId, category) {
    const normalized = normalizeLocationId(locationId);
    const scenes = window.BlingusData?.sceneOutcomes || {};
    const lines = scenes[normalized]?.[category] || scenes[locationId]?.[category];
    if (lines) return filterSpeakerLines(lines);
    ensureSceneLoaded(locationId);
    return [];
  }

  const loadingScenes = new Set();

  /**
   * Lazy-load a scene's outcome file on demand. Scene lines are only needed when
   * a player drills into that scene, so we fetch js/data/scenes/<slug>.js the
   * first time it's referenced and re-render once it lands. Until then the
   * workflow falls back to generic pools (handled in buildWorkflowOutcomePool).
   */
  function ensureSceneLoaded(locationId) {
    if (!locationId) return;
    const normalized = normalizeLocationId(locationId);
    const data = window.BlingusData?.sceneOutcomes;
    if (!data) return;
    if (data[normalized] || data[locationId]) return;
    const manifest = window.BlingusData?.sceneOutcomesManifest || {};
    const slug = manifest[normalized] || manifest[locationId];
    if (!slug || loadingScenes.has(slug)) return;
    loadingScenes.add(slug);
    const version = window.BlingusSceneVersion;
    const script = document.createElement('script');
    script.src = `js/data/scenes/${slug}.js${version ? `?v=${version}` : ''}`;
    script.async = true;
    script.onload = () => {
      loadingScenes.delete(slug);
      notifyChange();
    };
    script.onerror = () => {
      loadingScenes.delete(slug);
    };
    document.head.appendChild(script);
  }

  function getSceneType(locationId) {
    const normalized = normalizeLocationId(locationId);
    const types = window.BlingusData?.sceneTypes || {};
    if (types[normalized] || types[locationId]) {
      return types[normalized] || types[locationId];
    }
    const fey = FEYWILD_PLACES.find((p) => p.id === normalized || p.id === locationId);
    return fey?.type || 'social';
  }

  function isGenericIncompatibleWithScene(text, locationId) {
    const stype = getSceneType(locationId);
    const patterns = window.BlingusData?.sceneIncompatiblePatterns?.[stype] || [];
    if (!patterns.length) return false;
    const haystack = String(text).toLowerCase();
    return patterns.some((pattern) => haystack.includes(String(pattern).toLowerCase()));
  }

  function getSceneCritCategory(context) {
    if (context.section === 'criticalHits') return `${context.category} - Crit Hit`;
    if (context.section === 'criticalFailures') return `${context.category} - Crit Fail`;
    return context.category;
  }

  /**
   * Merge scene-specific lines ahead of generic ones; drop generics that clash with the scene.
   * When scene lines exist, use them exclusively — generics were causing wrong-scene bleed.
   */
  function buildWorkflowOutcomePool(items, workflowState = state, context = null) {
    const ctx = context || resolveOutcomeContext(workflowState);
    if (!workflowState.location) return items;

    if (ctx?.section === 'skillChecks') {
      const sceneLines = getSceneOutcomeLines(workflowState.location, ctx.category);
      if (sceneLines.length) return sceneLines;
      return items.filter((text) => lineFitsSpeaker(text) && !isGenericIncompatibleWithScene(text, workflowState.location));
    }

    if (ctx?.section === 'criticalHits' || ctx?.section === 'criticalFailures') {
      const sceneKey = getSceneCritCategory(ctx);
      const sceneLines = getSceneOutcomeLines(workflowState.location, sceneKey);
      if (sceneLines.length) return sceneLines;
      return items.filter((text) => lineFitsSpeaker(text) && !isGenericIncompatibleWithScene(text, workflowState.location));
    }

    return items;
  }

  function sceneLinePassesTargets(haystack, workflowState, skipTargets) {
    if (skipTargets) return true;
    const activeTargets = getActiveTargets(workflowState);
    if (!activeTargets.length) return true;
    return activeTargets.some((targetId) => textMatchesTargetId(haystack, targetId));
  }

  function isOutcomeValid(text, workflowState = state, context = null, skipTargets = false) {
    const { outcomeMod } = workflowState;
    const haystack = String(text);
    if (!lineFitsSpeaker(haystack)) return false;
    const ctx = context || resolveOutcomeContext(workflowState);

    if (outcomeMod === 'hit') {
      if (workflowState.location && ctx?.section === 'criticalHits') {
        const sceneLines = getSceneOutcomeLines(workflowState.location, getSceneCritCategory(ctx));
        if (sceneLines.includes(text)) {
          if (SELF_HARM_PATTERN.test(haystack)) return false;
          return sceneLinePassesTargets(haystack, workflowState, skipTargets);
        }
        if (isGenericIncompatibleWithScene(text, workflowState.location)) return false;
      }
      if (!ENEMY_PATTERN.test(haystack)) return false;
      if (SELF_HARM_PATTERN.test(haystack)) return false;
    }

    if (outcomeMod === 'fail') {
      if (workflowState.location && ctx?.section === 'criticalFailures') {
        const sceneLines = getSceneOutcomeLines(workflowState.location, getSceneCritCategory(ctx));
        if (sceneLines.includes(text)) {
          return sceneLinePassesTargets(haystack, workflowState, skipTargets);
        }
        if (isGenericIncompatibleWithScene(text, workflowState.location)) return false;
      }

      const looksLikeHit = ENEMY_PATTERN.test(haystack) && !SELF_HARM_PATTERN.test(haystack)
        && !/\b(nearly hitting an ally|nearly hitting myself|bounces harmlessly|goes wide|miss|fizzles|backfires|stumble|trip|fumble|fail|pathetically|useless|empty air|sprawling|exposed|awkwardly|harmlessly|instead of my target|instead of my foe|instead of them|past my target|bury the point|instead$)\b/i.test(haystack);
      if (looksLikeHit) return false;
    }

    if (outcomeMod === 'success' && ctx?.section === 'skillChecks') {
      if (workflowState.location) {
        const sceneLines = getSceneOutcomeLines(workflowState.location, ctx.category);
        if (sceneLines.includes(text)) {
          return sceneLinePassesTargets(haystack, workflowState, skipTargets);
        }
        if (isGenericIncompatibleWithScene(text, workflowState.location)) return false;
      }
      if (/^I attempt .* but /i.test(haystack)) return false;
    }

    if (outcomeMod === 'failure' && ctx?.section === 'skillChecks') {
      if (workflowState.location) {
        const sceneLines = getSceneOutcomeLines(workflowState.location, ctx.category);
        if (sceneLines.includes(text)) {
          return sceneLinePassesTargets(haystack, workflowState, skipTargets);
        }
        if (isGenericIncompatibleWithScene(text, workflowState.location)) return false;
      }
      if (/^I gracefully |^My body moves like liquid|^The creature calms|^I recognize the magical/i.test(haystack)) return false;
    }

    if (!skipTargets) {
      const activeTargets = getActiveTargets(workflowState);
      if (activeTargets.length) {
        return activeTargets.some((targetId) => textMatchesTargetId(haystack, targetId));
      }
    }

    return true;
  }

  function filterValidOutcomes(items, workflowState = state, context = null) {
    const ctx = context || resolveOutcomeContext(workflowState);
    if (!ctx.ready) return [];

    const withoutTargets = items.filter((text) => isOutcomeValid(text, workflowState, ctx, true));
    const activeTargets = getActiveTargets(workflowState);
    if (!activeTargets.length) return withoutTargets;

    const narrowed = withoutTargets.filter((text) =>
      activeTargets.some((targetId) => textMatchesTargetId(String(text), targetId))
    );
    // Prefer target matches, but never leave the user with zero outcomes.
    return narrowed.length ? narrowed : withoutTargets;
  }

  function getEmptyOutcomeHint(workflowState, context, baseCount, validCount) {
    const sceneLabel = getSceneLabel(workflowState.location);
    const modLabel = outcomeModLabel(workflowState.outcomeMod);
    const activeTargets = getActiveTargets(workflowState);

    if (!baseCount) {
      return 'No outcomes exist for this combination yet. Use Edit Items to add some.';
    }
    if (validCount) return '';

    if (activeTargets.length) {
      const targetLabels = activeTargets.map((id) => getTargetList().find((t) => t.id === id)?.label || id).join(', ');
      return `Nothing in this set fits ${sceneLabel} + ${modLabel}${workflowState.subtype ? ' (' + workflowState.subtype + ')' : ''} + ${targetLabels}. Try "Any" target or a different outcome.`;
    }

    if (workflowState.outcomeMod === 'hit') {
      return `No valid crit hits found for ${workflowState.subtype || 'this attack'}. Crit hits need lines that strike a foe.`;
    }

    return `No outcomes fit this selection. Try a different outcome type, target, or weapon/skill.`;
  }

  function filterByTargets(items, targetIds) {
    if (!items.length) return items;
    if (!targetIds.length || targetIds.includes('any')) return items;
    return items.filter((text) => textMatchesTargets(text, targetIds));
  }

  /** @deprecated use filterValidOutcomes */
  function filterByScene(items, locationId, outcomeMod) {
    if (!items.length || !locationId || isSceneBeatMod(outcomeMod)) {
      return { items, sceneFallback: false, preferred: items };
    }
    const preferred = items.filter((text) => textMatchesScene(text, locationId));
    if (preferred.length) {
      return { items, sceneFallback: false, preferred };
    }
    return { items, sceneFallback: true, preferred: items };
  }

  function getPreferredRandomPool(validTexts) {
    return validTexts.length ? validTexts : [];
  }

  function buildSummary(context) {
    if (!context.ready) return context.reason || 'Answer the questions above, then Generate.';
    const sceneLabel = getSceneLabel(state.location);
    const targetLabels = state.targets.includes('any')
      ? 'any focus'
      : state.targets.map((id) => getTargetList().find((t) => t.id === id)?.label || id).join(', ');

    const modLabel = outcomeModLabel(state.outcomeMod);
    let detail = '';
    if (isSceneBeatMod(state.outcomeMod) || isSpeechMod(state.outcomeMod)) {
      detail = null;
    } else if (isSkillMod(state.outcomeMod)) {
      detail = `${state.subtype} · ${state.outcomeMod === 'success' ? 'Success' : 'Failure'}`;
    } else {
      const atk = attackTypeLabel(state.attackType).replace(/^[^\s]+\s/, '');
      detail = `${atk} · ${state.subtype}`;
    }

    const settingLabel = SETTINGS.find((s) => s.id === state.setting)?.label || state.setting;
    const weatherLabel = WEATHER_OPTIONS.find((w) => w.id === state.weather)?.label;
    const lightingLabel = lightingOptionsFor().find((l) => l.id === state.lighting)?.label;
    const envLabels = formatEnvironment();

    const moodLabel = window.OutcomeGenerate?.getMoodMeta?.()?.label || '';
    const ratingMeta = window.OutcomeGenerate?.getRatingMeta?.();
    const ratingLabel = ratingMeta ? ratingMeta.label : '';
    const humorLabel = window.OutcomeGenerate?.getHumorMeta?.()?.label || '';
    const paceLabel = PACE_OPTIONS.find((p) => p.id === state.pace)?.label || '';
    const parts = [moodLabel, ratingLabel, humorLabel, paceLabel, modLabel, settingLabel, sceneLabel].filter(Boolean);
    if (weatherLabel) parts.push(weatherLabel);
    if (lightingLabel) parts.push(lightingLabel);
    if (envLabels.length) parts.push(envLabels.join(', '));
    if (detail) parts.push(detail);
    parts.push(targetLabels);
    if ((state.situation || '').trim()) parts.push(state.situation.trim());
    if ((state.focusName || '').trim()) parts.push(state.focusName.trim());
    return parts.join(' · ');
  }

  function syncCategorySelect(context) {
    const categorySelect = document.getElementById('categorySelect');
    if (!categorySelect || !context.ready) return;
    const hasOption = Array.from(categorySelect.options).some((opt) => opt.value === context.category);
    if (hasOption && categorySelect.value !== context.category) {
      categorySelect.value = context.category;
    }
  }

  function notifyChange() {
    const context = resolveOutcomeContext();
    syncCategorySelect(context);
    if (summaryEl) summaryEl.textContent = buildSummary(context);
    if (typeof onChangeCallback === 'function') {
      onChangeCallback(context, { ...state, targets: [...state.targets] });
    }
  }

  function setState(partial) {
    if (Object.prototype.hasOwnProperty.call(partial, 'location')) {
      const loc = String(partial.location || '').trim();
      partial.location = loc ? normalizeLocationId(loc) : null;
    }
    if (Object.prototype.hasOwnProperty.call(partial, 'outcomeMod') && partial.outcomeMod) {
      partial.outcomeMod = clampOutcomeMod(partial.outcomeMod);
    }

    const changingPace = Object.prototype.hasOwnProperty.call(partial, 'pace')
      && partial.pace !== state.pace;
    const changingOutcome = Object.prototype.hasOwnProperty.call(partial, 'outcomeMod')
      && partial.outcomeMod !== state.outcomeMod;
    const changingSetting = Object.prototype.hasOwnProperty.call(partial, 'setting')
      && partial.setting !== state.setting;
    const changingLocation = Object.prototype.hasOwnProperty.call(partial, 'location')
      && partial.location !== state.location;
    const changingAttackType = Object.prototype.hasOwnProperty.call(partial, 'attackType')
      && partial.attackType !== state.attackType;
    const changingSubtype = Object.prototype.hasOwnProperty.call(partial, 'subtype')
      && partial.subtype !== state.subtype;

    // Changing an earlier answer clears everything downstream.
    if (changingPace) {
      const allowed = new Set(MODS_BY_PACE[partial.pace] || []);
      if (state.outcomeMod && !allowed.has(state.outcomeMod)) {
        partial.outcomeMod = null;
      }
      if (!partial.outcomeMod && state.outcomeMod && allowed.has(state.outcomeMod)) {
        // keep current outcome if still valid
      }
      if (partial.outcomeMod === null || (state.outcomeMod && !allowed.has(state.outcomeMod))) {
        partial.setting = null;
        partial.location = null;
        partial.weather = null;
        partial.lighting = null;
        partial.environment = [];
        partial.attackType = null;
        partial.subtype = null;
        partial.castResult = null;
        partial.targets = ['any'];
        partial.focusName = '';
        partial.situation = '';
      }
    } else if (changingOutcome) {
      partial.setting = null;
      partial.location = null;
      partial.weather = null;
      partial.lighting = null;
      partial.environment = [];
      partial.attackType = null;
      partial.subtype = null;
      partial.castResult = null;
      partial.targets = (partial.outcomeMod === 'mockery' || partial.outcomeMod === 'cuttingWords') ? ['enemy'] : ['any'];
      partial.focusName = '';
      partial.situation = '';
    } else if (changingSetting) {
      partial.location = null;
      partial.weather = null;
      partial.lighting = null;
      partial.environment = [];
      partial.attackType = null;
      partial.subtype = null;
      partial.castResult = null;
      partial.targets = ['any'];
      partial.focusName = '';
    } else if (changingLocation) {
      if (needsDetail(partial.outcomeMod || state.outcomeMod)) {
        partial.attackType = null;
        partial.subtype = null;
        partial.castResult = null;
      }
      partial.targets = ['any'];
      partial.focusName = '';
    } else if (changingAttackType) {
      partial.subtype = null;
      partial.castResult = null;
    } else if (changingSubtype) {
      partial.castResult = null;
    }

    state = { ...state, ...partial };

    if (!needsDetail(state.outcomeMod)) {
      state.subtype = null;
      state.attackType = null;
      state.castResult = null;
    } else if (!needsAttackType(state.outcomeMod)) {
      state.attackType = null;
    }
    if (!needsCastResult(state)) state.castResult = null;
    if (state.setting === 'indoors') state.weather = null;
    if (state.setting === 'outdoors') state.lighting = null;
    const allowedEnv = new Set(environmentOptionsFor().map((o) => o.id));
    state.environment = (state.environment || []).filter((id) => allowedEnv.has(id));
    state.targets = sanitizeTargets(state.outcomeMod, state.targets);
    if (!showNamePicker(state.outcomeMod, state.targets)) {
      state.focusName = '';
    }

    if (state.location) {
      ensureSceneLoaded(state.location);
    }
    if (window.OutcomeGenerate?.clearLastResult) {
      window.OutcomeGenerate.clearLastResult();
    }
    if (changingPace || changingOutcome) {
      rememberPick(state.pace, state.outcomeMod);
    }
    const advanceKeys = ['pace', 'outcomeMod', 'setting', 'location', 'attackType', 'subtype', 'castResult'];
    if (advanceKeys.some((key) => Object.prototype.hasOwnProperty.call(partial, key))) {
      advanceExpandedStep();
    }
    renderPanel();
    notifyChange();
  }

  function toggleEnvironment(envId) {
    const allowed = new Set(environmentOptionsFor().map((o) => o.id));
    if (!allowed.has(envId)) return;
    const set = new Set(state.environment || []);
    if (set.has(envId)) set.delete(envId);
    else set.add(envId);
    state.environment = [...set];
    if (window.OutcomeGenerate?.clearLastResult) {
      window.OutcomeGenerate.clearLastResult();
    }
    renderEnvironmentChips();
    notifyChange();
  }

  function toggleTarget(targetId) {
    if (!state.outcomeMod || !getAllowedTargetIds().includes(targetId)) return;

    if (targetId === 'any') {
      state.targets = ['any'];
      if (!isSpeechMod(state.outcomeMod)) state.focusName = '';
      renderPanel();
      notifyChange();
      return;
    }

    let next = sanitizeTargets(state.outcomeMod, state.targets).filter((id) => id !== 'any');
    if (next.includes(targetId)) {
      next = next.filter((id) => id !== targetId);
    } else {
      next.push(targetId);
    }
    state.targets = sanitizeTargets(state.outcomeMod, next.length ? next : ['any']);
    if (!showNamePicker(state.outcomeMod, state.targets)) {
      state.focusName = '';
    }
    renderPanel();
    notifyChange();
  }

  function setFocusName(name, { fromInput = false, asEnemy = false } = {}) {
    state.focusName = (name || '').trim();
    if (!fromInput && nameInputEl) {
      nameInputEl.value = state.focusName;
    }
    if (asEnemy && state.focusName) {
      const allowed = new Set(getAllowedTargetIds());
      if (allowed.has('enemy') && !state.targets.includes('enemy')) {
        state.targets = sanitizeTargets(state.outcomeMod, ['enemy']);
      }
    }
    if (window.OutcomeGenerate?.clearLastResult) {
      window.OutcomeGenerate.clearLastResult();
    }
    if (asEnemy) {
      renderPanel();
    } else {
      renderPartyChips();
      renderEnemyChips();
    }
    notifyChange();
  }

  function renderPartyChips() {
    if (!partyChipsEl) return;
    const current = (state.focusName || '').trim();
    partyChipsEl.innerHTML = '';
    renderChip(partyChipsEl, {
      id: 'none',
      label: 'None',
      active: !current,
      onClick: () => setFocusName(''),
    });
    getPartyMembers().forEach((member) => {
      renderChip(partyChipsEl, {
        id: member.id,
        label: member.label,
        active: current === member.name || current.toLowerCase() === member.name.toLowerCase(),
        onClick: () => setFocusName(member.name),
        manage: { kind: 'party', id: member.name },
      });
    });
    window.WorkflowCatalog?.appendAddChip?.(partyChipsEl, 'party');
  }

  function renderEnemyChips() {
    if (!enemyGroupsEl) return;
    enemyGroupsEl.innerHTML = '';
    if (state.outcomeMod === 'motivation') return;
    const current = (state.focusName || '').trim().toLowerCase();
    const groups = window.WorkflowCatalog?.getEnemyGroups?.(ENEMY_GROUPS) || ENEMY_GROUPS;
    const foes = window.WorkflowCatalog?.getEnemies?.(FEYWILD_ENEMIES) || FEYWILD_ENEMIES;
    groups.forEach((group) => {
      const groupFoes = foes.filter((e) => e.group === group.id);
      if (!groupFoes.length) return;
      const block = document.createElement('div');
      block.className = 'workflow__scene-group';
      const heading = document.createElement('div');
      heading.className = 'workflow__scene-group-label';
      heading.textContent = group.label;
      block.appendChild(heading);
      const chips = document.createElement('div');
      chips.className = 'chips chips--pills';
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', group.label);
      groupFoes.forEach((foe) => {
        renderChip(chips, {
          id: foe.id,
          label: foe.label,
          active: current === foe.name.toLowerCase(),
          onClick: () => setFocusName(foe.name, { asEnemy: true }),
          manage: { kind: 'enemies', id: foe.id },
        });
      });
      window.WorkflowCatalog?.appendAddChip?.(chips, 'enemies');
      block.appendChild(chips);
      enemyGroupsEl.appendChild(block);
    });
  }

  function renderYelpStars() {
    if (!yelpStarsEl) return;
    const show = state.outcomeMod === 'yelpReview';
    if (yelpStarsLabelEl) yelpStarsLabelEl.hidden = !show;
    yelpStarsEl.hidden = !show;
    yelpStarsEl.innerHTML = '';
    if (!show) return;
    const current = getYelpStars();
    if (yelpStarsHintEl) {
      yelpStarsHintEl.textContent = current + (current === 1 ? ' star' : ' stars');
    }
    [1, 2, 3, 4, 5].forEach((n) => {
      renderChip(yelpStarsEl, {
        id: 'yelp-' + n,
        label: '★'.repeat(n) + '☆'.repeat(5 - n),
        active: current === n,
        title: n + (n === 1 ? ' star' : ' stars'),
        onClick: () => setYelpStars(n),
      });
    });
  }

  function renderSituationChips() {
    if (!situationChipsEl) return;
    const chips = getSituationChips(state.outcomeMod);
    const show = chips.length > 0;
    if (situationLabelEl) situationLabelEl.hidden = !show;
    situationChipsEl.hidden = !show;
    situationChipsEl.innerHTML = '';
    if (!show) return;
    const current = (state.situation || '').trim();
    chips.forEach((label) => {
      renderChip(situationChipsEl, {
        id: label,
        label,
        active: current === label,
        onClick: () => {
          state.situation = current === label ? '' : label;
          renderSituationChips();
          notifyChange();
        },
      });
    });
  }

  function renderAudienceChips() {
    if (!audienceChipsEl) return;
    const show = state.outcomeMod === 'motivation';
    if (audienceLabelEl) audienceLabelEl.hidden = !show;
    audienceChipsEl.hidden = !show;
    audienceChipsEl.innerHTML = '';
    if (!show) return;
    const current = (state.focusName || '').trim();
    MOTIVATION_AUDIENCE_CHIPS.forEach((label) => {
      renderChip(audienceChipsEl, {
        id: label,
        label,
        active: current.toLowerCase() === label.toLowerCase(),
        onClick: () => setFocusName(current.toLowerCase() === label.toLowerCase() ? '' : label),
      });
    });
  }

  function renderNamePicker() {
    if (!nameBlockEl) return;
    const show = detailReady() && showNamePicker();
    nameBlockEl.hidden = !show;
    if (!show) return;
    renderYelpStars();
    renderSituationChips();
    renderAudienceChips();
    renderPartyChips();
    renderEnemyChips();
    if (nameInputEl) {
      nameInputEl.placeholder = state.outcomeMod === 'motivation'
        ? 'Or type a name or group…'
        : 'Or type a name…';
      if (document.activeElement !== nameInputEl) {
        nameInputEl.value = state.focusName || '';
      }
    }
  }

  function renderChip(container, { id, label, active, disabled, onClick, title, manage, tooltip = true }) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip chip--pill'
      + (active ? ' chip--active' : '')
      + (disabled ? ' chip--disabled' : '');
    chip.textContent = label;
    chip.dataset.workflowId = id;
    chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (disabled) {
      chip.disabled = true;
      chip.title = title || 'Not applicable for this outcome type';
    } else if (title && tooltip) {
      chip.title = title;
      chip.setAttribute('data-tooltip', title);
    }
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      if (!disabled) onClick();
    });
    container.appendChild(chip);
    if (manage && window.WorkflowCatalog?.decorateChip) {
      window.WorkflowCatalog.decorateChip(chip, manage.kind, manage.id, manage);
    }
  }

  function syncSceneInput() {
    if (!sceneInputEl || document.activeElement === sceneInputEl) return;
    sceneInputEl.value = state.location || '';
  }

  function setCustomLocation(value, { fromInput = false } = {}) {
    const loc = String(value || '').trim();
    const next = loc ? normalizeLocationId(loc) : null;
    const prev = state.location;
    if (next === prev) {
      if (!fromInput) syncSceneInput();
      return;
    }

    const known = new Set(getSceneIds());
    const leftKnown = Boolean(prev && known.has(normalizeLocationId(prev)));
    const enteredKnown = Boolean(next && known.has(next));
    // Typing a custom place should not wipe later answers on every keystroke.
    if (!next || leftKnown || enteredKnown) {
      if (needsDetail(state.outcomeMod)) {
        state.attackType = null;
        state.subtype = null;
      }
      state.targets = ['any'];
      state.focusName = '';
    }

    state.location = next;
    if (state.location) ensureSceneLoaded(state.location);
    if (window.OutcomeGenerate?.clearLastResult) {
      window.OutcomeGenerate.clearLastResult();
    }
    if (!fromInput && sceneInputEl) sceneInputEl.value = state.location || '';
    renderPanel();
    notifyChange();
  }

  function renderSettingChips() {
    if (!settingChipsEl) return;
    settingChipsEl.innerHTML = '';
    SETTINGS.forEach((setting) => {
      renderChip(settingChipsEl, {
        id: setting.id,
        label: setting.label,
        active: state.setting === setting.id,
        onClick: () => setState({ setting: setting.id }),
      });
    });
  }

  function renderWeatherChips() {
    if (!weatherChipsEl) return;
    weatherChipsEl.innerHTML = '';
    renderChip(weatherChipsEl, {
      id: 'none',
      label: 'Any',
      active: !state.weather,
      onClick: () => setState({ weather: null }),
    });
    WEATHER_OPTIONS.forEach((opt) => {
      renderChip(weatherChipsEl, {
        id: opt.id,
        label: opt.label,
        active: state.weather === opt.id,
        onClick: () => setState({ weather: opt.id }),
      });
    });
  }

  function renderLightingChips() {
    if (!lightingChipsEl) return;
    lightingChipsEl.innerHTML = '';
    renderChip(lightingChipsEl, {
      id: 'none',
      label: 'Any',
      active: !state.lighting,
      onClick: () => setState({ lighting: null }),
    });
    lightingOptionsFor().forEach((opt) => {
      renderChip(lightingChipsEl, {
        id: opt.id,
        label: opt.label,
        active: state.lighting === opt.id,
        onClick: () => setState({ lighting: opt.id }),
        manage: { kind: 'lighting', id: opt.id },
      });
    });
    window.WorkflowCatalog?.appendAddChip?.(lightingChipsEl, 'lighting');
  }

  function renderEnvironmentChips() {
    if (!environmentChipsEl) return;
    environmentChipsEl.innerHTML = '';
    environmentOptionsFor().forEach((opt) => {
      renderChip(environmentChipsEl, {
        id: opt.id,
        label: opt.label,
        active: (state.environment || []).includes(opt.id),
        onClick: () => toggleEnvironment(opt.id),
        manage: { kind: 'environment', id: opt.id },
      });
    });
    window.WorkflowCatalog?.appendAddChip?.(environmentChipsEl, 'environment');
  }

  function renderScenePills() {
    if (!sceneGroupsEl) return;
    sceneGroupsEl.innerHTML = '';
    const known = new Set(getSceneIds());
    const selected = normalizeLocationId(state.location);
    const selectedIsKnown = Boolean(selected && known.has(selected) && placeAllowed(selected, state.setting));

    const placeGroups = window.WorkflowCatalog?.getPlaceGroups?.(SCENE_GROUPS) || SCENE_GROUPS;
    placeGroups.forEach((group) => {
      const ids = (group.ids || []).filter((id) => known.has(id) && placeAllowed(id, state.setting));
      if (!ids.length) return;
      const block = document.createElement('div');
      block.className = 'workflow__scene-group';
      const heading = document.createElement('div');
      heading.className = 'workflow__scene-group-label';
      heading.textContent = group.label;
      block.appendChild(heading);
      const chips = document.createElement('div');
      chips.className = 'chips chips--pills';
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', group.label);
      ids.forEach((id) => {
        renderChip(chips, {
          id,
          label: getSceneLabel(id),
          active: selectedIsKnown && selected === id,
          onClick: () => setState({ location: id }),
          manage: { kind: 'places', id },
        });
      });
      window.WorkflowCatalog?.appendAddChip?.(chips, 'places');
      block.appendChild(chips);
      sceneGroupsEl.appendChild(block);
    });

    const grouped = new Set(placeGroups.flatMap((g) => g.ids || []));
    const orphans = getSceneIds().filter((id) => !grouped.has(id) && placeAllowed(id, state.setting));
    if (orphans.length) {
      const block = document.createElement('div');
      block.className = 'workflow__scene-group';
      const heading = document.createElement('div');
      heading.className = 'workflow__scene-group-label';
      heading.textContent = 'Other';
      block.appendChild(heading);
      const chips = document.createElement('div');
      chips.className = 'chips chips--pills';
      orphans.forEach((id) => {
        renderChip(chips, {
          id,
          label: getSceneLabel(id),
          active: selectedIsKnown && selected === id,
          onClick: () => setState({ location: id }),
          manage: { kind: 'places', id },
        });
      });
      block.appendChild(chips);
      sceneGroupsEl.appendChild(block);
    }

    if (sceneSelectEl && selectedIsKnown) {
      sceneSelectEl.value = selected;
    }
    syncSceneInput();
  }

  function renderAttackTypePills() {
    if (!attackTypeChipsEl) return;
    attackTypeChipsEl.innerHTML = '';
    const options = getAttackOptions();
    ATTACK_TYPES.forEach((type) => {
      const groups = options[type.id] || [];
      if (!groups.some((group) => (group.ids || []).length)) return;
      renderChip(attackTypeChipsEl, {
        id: type.id,
        label: type.label,
        active: state.attackType === type.id,
        onClick: () => setState({ attackType: type.id }),
      });
    });
  }

  function renderDetailPills() {
    if (!detailChipsEl) return;
    detailChipsEl.innerHTML = '';
    if (!needsDetail(state.outcomeMod) || !state.location) return;

    const groups = [];
    if (isCombatMod(state.outcomeMod)) {
      const attackOptions = getAttackOptions();
      if (!state.attackType || !attackOptions[state.attackType]) return;
      attackOptions[state.attackType].forEach((group) => groups.push(group));
    } else if (isSpellMod(state.outcomeMod)) {
      const castGroups = window.CharacterSheet?.getMagicOptions?.() || [];
      castGroups.forEach((group) => groups.push(group));
    } else if (isSkillMod(state.outcomeMod)) {
      groups.push({ label: 'Skills', ids: getSkillNames() });
    }

    groups.forEach((group) => {
      const wrap = document.createElement('div');
      wrap.className = 'workflow__detail-group';
      if (groups.length > 1 || isCombatMod(state.outcomeMod)) {
        const heading = document.createElement('div');
        heading.className = 'workflow__scene-group-label';
        heading.textContent = group.label;
        wrap.appendChild(heading);
      }
      const chips = document.createElement('div');
      chips.className = 'chips chips--pills';
      group.ids.forEach((id) => {
        renderChip(chips, {
          id,
          label: id,
          active: state.subtype === id,
          onClick: () => setState({ subtype: id }),
        });
      });
      wrap.appendChild(chips);
      detailChipsEl.appendChild(wrap);
    });

    if (detailSelectEl && state.subtype) {
      detailSelectEl.value = state.subtype;
    }
  }

  function detailReady() {
    if (!state.outcomeMod || !state.setting || !state.location) return false;
    if (!needsDetail(state.outcomeMod)) return true;
    if (needsAttackType(state.outcomeMod) && !state.attackType) return false;
    if (!state.subtype) return false;
    if (needsCastResult() && !state.castResult) return false;
    return true;
  }

  function nextIncompleteStep() {
    if (!state.pace) return 'pace';
    if (!state.outcomeMod) return 'outcome';
    if (!state.setting || !state.location) return 'scene';
    if (needsAttackType(state.outcomeMod) && !state.attackType) return 'attackType';
    if (needsDetail(state.outcomeMod) && !state.subtype) return 'detail';
    if (needsCastResult() && !state.castResult) return 'castResult';
    if (detailReady() && (!needsCastResult() || state.castResult)) return 'target';
    return 'outcome';
  }

  function advanceExpandedStep() {
    expandedStep = nextIncompleteStep();
  }

  function collapseAllSteps() {
    expandedStep = 'done';
    applyCollapseUI();
  }

  function scrollContentIntoView() {
    const content = document.getElementById('content');
    if (!content) return;
    try {
      content.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      content.scrollIntoView(true);
    }
  }

  function applyStepCollapsed(stepEl, summaryEl, collapsed, summaryText) {
    if (!stepEl) return;
    stepEl.classList.toggle('workflow__step--collapsed', collapsed);
    if (!summaryEl) return;
    summaryEl.hidden = !collapsed;
    summaryEl.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    if (collapsed) {
      summaryEl.textContent = summaryText;
      summaryEl.title = 'Edit this step';
    }
  }

  function moodSummaryText() {
    const mood = window.OutcomeGenerate?.getMoodMeta?.();
    const label = mood?.label || 'Playful';
    const rating = window.OutcomeGenerate?.getRatingMeta?.()?.label;
    const humor = window.OutcomeGenerate?.getHumorMeta?.()?.label;
    return ['Mood · ' + label, rating, humor].filter(Boolean).join(' · ');
  }

  function paceSummaryText() {
    const pace = PACE_OPTIONS.find((option) => option.id === state.pace);
    return `1. ${pace?.label || 'Pace'}`;
  }

  function outcomeSummaryText() {
    return `2. ${outcomeModLabel(state.outcomeMod) || state.outcomeMod || 'Outcome'}`;
  }

  function sceneSummaryText() {
    const settingLabel = SETTINGS.find((s) => s.id === state.setting)?.label || state.setting || '';
    const place = state.location ? getSceneLabel(state.location) : '';
    const bits = ['3. Where', settingLabel, place].filter(Boolean);
    const weatherLabel = WEATHER_OPTIONS.find((w) => w.id === state.weather)?.label;
    const lightingLabel = lightingOptionsFor().find((l) => l.id === state.lighting)?.label;
    const envLabels = formatEnvironment();
    if (weatherLabel) bits.push(weatherLabel);
    if (lightingLabel) bits.push(lightingLabel);
    if (envLabels.length) bits.push(envLabels.join(', '));
    return bits.join(' · ');
  }

  function attackTypeSummaryText() {
    return `4. ${attackTypeLabel(state.attackType) || 'Attack type'}`;
  }

  function detailSummaryText() {
    const n = needsAttackType(state.outcomeMod) ? 5 : 4;
    return `${n}. ${state.subtype || 'Detail'}`;
  }

  function castResultSummaryText() {
    const n = 5;
    const picked = castResultOptions().find((r) => r.id === state.castResult);
    return `${n}. ${picked?.label || 'Saving throw'}`;
  }

  function renderCastResultPills() {
    if (!castResultChipsEl) return;
    castResultChipsEl.innerHTML = '';
    castResultOptions().forEach((result) => {
      renderChip(castResultChipsEl, {
        id: result.id,
        label: result.label,
        active: state.castResult === result.id,
        onClick: () => setState({ castResult: result.id }),
      });
    });
  }

  function targetSummaryText() {
    const bits = ['Focus'];
    if (state.situation) bits.push(state.situation);
    if ((state.focusName || '').trim()) bits.push(state.focusName.trim());
    else if (!state.targets.includes('any')) {
      bits.push(state.targets.map((id) => getTargetList().find((t) => t.id === id)?.label || id).join(', '));
    }
    return bits.join(' · ');
  }

  function applyCollapseUI() {
    const showOutcome = Boolean(state.pace);
    const showScene = Boolean(state.outcomeMod);
    const placeReady = Boolean(state.setting && state.location);
    const showAttackType = showScene && placeReady && needsAttackType(state.outcomeMod);
    const showDetail = showScene && placeReady && needsDetail(state.outcomeMod)
      && (!needsAttackType(state.outcomeMod) || Boolean(state.attackType));
    const showCastResult = showScene && placeReady && needsCastResult();
    const showTarget = detailReady();

    if (expandedStep === 'outcome' && !showOutcome) expandedStep = 'pace';
    if (expandedStep === 'scene' && !showScene) expandedStep = nextIncompleteStep();
    if (expandedStep === 'attackType' && !showAttackType) expandedStep = nextIncompleteStep();
    if (expandedStep === 'detail' && !showDetail) expandedStep = nextIncompleteStep();
    if (expandedStep === 'castResult' && !showCastResult) expandedStep = nextIncompleteStep();
    if (expandedStep === 'target' && !showTarget) expandedStep = nextIncompleteStep();

    applyStepCollapsed(moodStepEl, moodSummaryEl, expandedStep !== 'mood', moodSummaryText());
    applyStepCollapsed(paceStepEl, paceSummaryEl, Boolean(state.pace) && expandedStep !== 'pace', paceSummaryText());
    applyStepCollapsed(
      outcomeStepEl,
      outcomeSummaryEl,
      Boolean(state.outcomeMod) && expandedStep !== 'outcome',
      outcomeSummaryText()
    );

    if (showScene) {
      applyStepCollapsed(sceneStepEl, sceneSummaryEl, placeReady && expandedStep !== 'scene', sceneSummaryText());
    } else if (sceneSummaryEl) {
      sceneSummaryEl.hidden = true;
      sceneStepEl?.classList.remove('workflow__step--collapsed');
    }

    if (showAttackType) {
      applyStepCollapsed(
        attackTypeStepEl,
        attackTypeSummaryEl,
        Boolean(state.attackType) && expandedStep !== 'attackType',
        attackTypeSummaryText()
      );
    } else if (attackTypeSummaryEl) {
      attackTypeSummaryEl.hidden = true;
      attackTypeStepEl?.classList.remove('workflow__step--collapsed');
    }

    if (showDetail) {
      applyStepCollapsed(
        detailStepEl,
        detailSummaryEl,
        Boolean(state.subtype) && expandedStep !== 'detail',
        detailSummaryText()
      );
    } else if (detailSummaryEl) {
      detailSummaryEl.hidden = true;
      detailStepEl?.classList.remove('workflow__step--collapsed');
    }

    if (showCastResult) {
      applyStepCollapsed(
        castResultStepEl,
        castResultSummaryEl,
        Boolean(state.castResult) && expandedStep !== 'castResult',
        castResultSummaryText()
      );
    } else if (castResultSummaryEl) {
      castResultSummaryEl.hidden = true;
      castResultStepEl?.classList.remove('workflow__step--collapsed');
    }

    if (showTarget) {
      applyStepCollapsed(targetStepEl, targetSummaryEl, expandedStep !== 'target', targetSummaryText());
    } else if (targetSummaryEl) {
      targetSummaryEl.hidden = true;
      targetStepEl?.classList.remove('workflow__step--collapsed');
    }
  }

  function expandStep(stepId) {
    expandedStep = stepId;
    renderPanel();
    notifyChange();
  }

  function bindStepSummaries() {
    if (stepSummaryBound) return;
    [
      [moodSummaryEl, 'mood'],
      [paceSummaryEl, 'pace'],
      [outcomeSummaryEl, 'outcome'],
      [sceneSummaryEl, 'scene'],
      [attackTypeSummaryEl, 'attackType'],
      [detailSummaryEl, 'detail'],
      [castResultSummaryEl, 'castResult'],
      [targetSummaryEl, 'target'],
    ].forEach(([el, id]) => {
      if (!el) return;
      el.addEventListener('click', (e) => {
        e.preventDefault();
        expandStep(id);
      });
    });
    stepSummaryBound = true;
  }

  function syncWizardRollBanner() {
    if (!panelEl) return;
    let el = panelEl.querySelector('.d20-banner--wizard');
    if (!state.rollBanner) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'd20-banner d20-banner--wizard';
      panelEl.insertBefore(el, panelEl.firstChild);
    }
    el.className = 'd20-banner d20-banner--wizard'
      + (state.rollVerdict ? ' d20-banner--' + state.rollVerdict : '');
    el.textContent = state.rollBanner;
  }

  function renderPanel() {
    if (!panelEl || !outcomeEl) return;

    syncWizardRollBanner();
    panelEl.classList.toggle('workflow--skills', isSkillMod(state.outcomeMod));
    if (window.OutcomeGenerate?.initMoodUI) {
      window.OutcomeGenerate.initMoodUI();
    }

    if (paceChipsEl) {
      paceChipsEl.innerHTML = '';
      PACE_OPTIONS.forEach((pace) => {
        renderChip(paceChipsEl, {
          id: pace.id,
          label: pace.label,
          active: state.pace === pace.id,
          title: pace.hint || '',
          onClick: () => setState({ pace: pace.id }),
        });
      });
    }

    const showOutcome = Boolean(state.pace);
    if (outcomeStepEl) outcomeStepEl.hidden = !showOutcome;
    if (outcomeLabelEl) {
      outcomeLabelEl.textContent = '2. What do you need?';
    }

    outcomeEl.innerHTML = '';
    if (!showOutcome) {
      if (sceneStepEl) sceneStepEl.hidden = true;
      if (attackTypeStepEl) attackTypeStepEl.hidden = true;
      if (detailStepEl) detailStepEl.hidden = true;
      if (castResultStepEl) castResultStepEl.hidden = true;
      if (targetStepEl) targetStepEl.hidden = true;
      applyCollapseUI();
      return;
    }

    const mods = getOutcomeModsForSection();
    const sceneMods = mods.filter((m) => m.group !== 'speech');
    const speechMods = mods.filter((m) => m.group === 'speech');
    const modById = new Map(mods.map((m) => [m.id, m]));
    const plainLabel = (m) => String(m.label || '').replace(/^[^A-Za-z0-9]+/, '').trim();
    const byLabel = (a, b) => plainLabel(a).localeCompare(plainLabel(b));
    let descEl = null;

    function describe(mod) {
      if (!descEl) return;
      const shown = mod || modById.get(state.outcomeMod);
      descEl.hidden = !shown;
      descEl.textContent = shown ? `${shown.label}: ${shown.hint || ''}` : '';
    }

    function appendChips(parent, groupMods, ariaLabel) {
      const chips = document.createElement('div');
      chips.className = 'chips chips--pills';
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', ariaLabel);
      groupMods.forEach((mod) => {
        renderChip(chips, {
          id: mod.id,
          label: mod.label,
          active: state.outcomeMod === mod.id,
          title: mod.hint || '',
          tooltip: false,
          onClick: () => setState({ outcomeMod: mod.id }),
        });
        const chip = chips.lastElementChild;
        if (chip) {
          chip.addEventListener('mouseenter', () => describe(mod));
          chip.addEventListener('mouseleave', () => describe(null));
          chip.addEventListener('focus', () => describe(mod));
          chip.addEventListener('blur', () => describe(null));
        }
      });
      parent.appendChild(chips);
    }

    function appendOutcomeGroup(label, groupMods, { sub = false, extraClass = '' } = {}) {
      if (!groupMods.length) return null;
      const block = document.createElement('div');
      block.className = 'workflow__outcome-group' + (sub ? ' workflow__outcome-group--sub' : '') + (extraClass ? ' ' + extraClass : '');
      const heading = document.createElement('div');
      heading.className = sub ? 'workflow__outcome-sublabel' : 'workflow__scene-group-label';
      heading.textContent = label;
      block.appendChild(heading);
      appendChips(block, groupMods, label);
      outcomeEl.appendChild(block);
      return block;
    }

    const recentMods = readRecentPicks().map((id) => modById.get(id)).filter(Boolean);
    if (recentMods.length) {
      appendOutcomeGroup('Recent', recentMods, { extraClass: 'workflow__outcome-group--recent' });
    }

    if (speechMods.length && sceneMods.length) {
      appendOutcomeGroup('Scene outcomes', sceneMods);
      const heading = document.createElement('div');
      heading.className = 'workflow__scene-group-label workflow__outcome-spoken-label';
      heading.textContent = 'Spoken lines';
      outcomeEl.appendChild(heading);
      const known = new Set();
      SPEECH_SUBGROUPS.forEach((group) => {
        const ids = new Set(group.ids);
        group.ids.forEach((id) => known.add(id));
        appendOutcomeGroup(group.label, speechMods.filter((m) => ids.has(m.id)).sort(byLabel), { sub: true });
      });
      const leftovers = speechMods.filter((m) => !known.has(m.id)).sort(byLabel);
      if (leftovers.length) appendOutcomeGroup('More', leftovers, { sub: true });
    } else {
      appendChips(outcomeEl, mods, 'Outcome type');
    }

    descEl = document.createElement('div');
    descEl.className = 'workflow__outcome-desc';
    descEl.setAttribute('aria-live', 'polite');
    outcomeEl.appendChild(descEl);
    describe(null);

    const showScene = Boolean(state.outcomeMod);
    if (sceneStepEl) sceneStepEl.hidden = !showScene;
    if (sceneStepEl && showScene) {
      const sceneLabel = document.getElementById('workflowSceneLabel');
      if (sceneLabel) sceneLabel.textContent = '3. Where are you?';
    }
    if (showScene) {
      renderSettingChips();
      const showPlace = Boolean(state.setting);
      if (placeBlockEl) placeBlockEl.hidden = !showPlace;
      if (showPlace) renderScenePills();
      const showConditions = showPlace && Boolean(state.location);
      if (conditionBlockEl) conditionBlockEl.hidden = !showConditions;
      if (weatherBlockEl) weatherBlockEl.hidden = !(showConditions && state.setting === 'outdoors');
      if (lightingBlockEl) lightingBlockEl.hidden = !(showConditions && state.setting === 'indoors');
      if (showConditions) {
        if (state.setting === 'outdoors') renderWeatherChips();
        if (state.setting === 'indoors') renderLightingChips();
        renderEnvironmentChips();
      }
    } else if (sceneInputEl && document.activeElement !== sceneInputEl) {
      sceneInputEl.value = '';
    }

    const placeReady = Boolean(state.setting && state.location);
    const showAttackType = showScene && placeReady && needsAttackType(state.outcomeMod);
    if (attackTypeStepEl) attackTypeStepEl.hidden = !showAttackType;
    if (attackTypeLabelEl) attackTypeLabelEl.textContent = '4. Attack type?';
    if (showAttackType) renderAttackTypePills();

    const showDetail = showScene && placeReady && needsDetail(state.outcomeMod)
      && (!needsAttackType(state.outcomeMod) || Boolean(state.attackType));
    if (detailStepEl) detailStepEl.hidden = !showDetail;
    if (detailLabelEl) {
      if (isCombatMod(state.outcomeMod)) {
        detailLabelEl.textContent = state.attackType === 'magic'
          ? '5. Which attack, save, or damage spell?'
          : '5. Which weapon?';
      } else if (isSpellMod(state.outcomeMod)) {
        detailLabelEl.textContent = '4. Which spell?';
      } else if (isSkillMod(state.outcomeMod)) {
        detailLabelEl.textContent = '4. Which skill?';
      } else {
        detailLabelEl.textContent = '4. Which skill or weapon?';
      }
    }
    if (roleplayHintEl) roleplayHintEl.style.display = 'none';
    if (showDetail) renderDetailPills();

    const showCastResult = showScene && placeReady && needsCastResult();
    if (castResultStepEl) castResultStepEl.hidden = !showCastResult;
    if (castResultLabelEl) {
      castResultLabelEl.textContent = isCombatMod(state.outcomeMod)
        ? '6. Saving throw?'
        : '5. Saving throw?';
    }
    if (showCastResult) renderCastResultPills();

    const showTarget = detailReady();
    if (targetStepEl) targetStepEl.hidden = !showTarget;
    if (targetLabelEl) {
      let n = 4;
      if (isCombatMod(state.outcomeMod) && needsCastResult()) n = 7;
      else if (isCombatMod(state.outcomeMod)) n = 6;
      else if (needsCastResult()) n = 6;
      else if (isSkillMod(state.outcomeMod) || isSpellMod(state.outcomeMod)) n = 5;
      if (state.outcomeMod === 'motivation') {
        targetLabelEl.innerHTML = `${n}. Who is the speech for? <span class="workflow__hint">(optional, pick all that apply)</span>`;
      } else if (isSpeechMod(state.outcomeMod)) {
        targetLabelEl.innerHTML = `${n}. Who is this about? <span class="workflow__hint">(optional, pick all that apply)</span>`;
      } else if (isMultiAreaSpell()) {
        targetLabelEl.innerHTML = `${n}. Who is in the area? <span class="workflow__hint">(optional, pick all that apply)</span>`;
      } else {
        targetLabelEl.innerHTML = `${n}. Who or what is the focus? <span class="workflow__hint">(optional, pick all that apply)</span>`;
      }
    }
    if (targetEl) {
      targetEl.innerHTML = '';
      if (showTarget) {
        const allowedTargets = new Set(getAllowedTargetIds());
        getTargetList().forEach((target) => {
          const disabled = !allowedTargets.has(target.id);
          renderChip(targetEl, {
            id: target.id,
            label: target.label,
            active: state.targets.includes(target.id),
            disabled,
            title: disabled
              ? `Doesn't apply to ${outcomeModLabel(state.outcomeMod) || 'this outcome'}`
              : '',
            onClick: () => toggleTarget(target.id),
          });
        });
      }
    }
    if (showTarget) renderNamePicker();
    else if (nameBlockEl) nameBlockEl.hidden = true;

    applyCollapseUI();
  }

  function showPanel(show) {
    if (!panelEl) return;
    panelEl.style.display = show ? '' : 'none';
    const chipsRow = document.getElementById('categoryChipsRow');
    if (chipsRow) chipsRow.style.display = show ? 'none' : '';
    const searchRow = document.getElementById('searchToolbarRow');
    if (searchRow) searchRow.style.display = show ? 'none' : '';
    const filtersRow = document.getElementById('filtersToolbarRow');
    if (filtersRow && show) filtersRow.style.display = 'none';
  }

  function init(options = {}) {
    panelEl = document.getElementById('workflowPanel');
    sceneSelectEl = document.getElementById('workflowSceneSelect');
    moodStepEl = document.getElementById('workflowMoodStep');
    moodSummaryEl = document.getElementById('workflowMoodSummary');
    sceneStepEl = document.getElementById('workflowSceneStep');
    sceneSummaryEl = document.getElementById('workflowSceneSummary');
    settingChipsEl = document.getElementById('workflowSettingChips');
    placeBlockEl = document.getElementById('workflowPlaceBlock');
    sceneGroupsEl = document.getElementById('workflowSceneGroups');
    sceneInputEl = document.getElementById('workflowSceneInput');
    conditionBlockEl = document.getElementById('workflowConditionBlock');
    weatherBlockEl = document.getElementById('workflowWeatherBlock');
    weatherChipsEl = document.getElementById('workflowWeatherChips');
    lightingBlockEl = document.getElementById('workflowLightingBlock');
    lightingChipsEl = document.getElementById('workflowLightingChips');
    environmentChipsEl = document.getElementById('workflowEnvironmentChips');
    outcomeStepEl = document.getElementById('workflowOutcomeStep');
    outcomeSummaryEl = document.getElementById('workflowOutcomeSummary');
    outcomeLabelEl = document.getElementById('workflowOutcomeLabel');
    outcomeEl = document.getElementById('workflowOutcomeChips');
    paceStepEl = document.getElementById('workflowPaceStep');
    paceSummaryEl = document.getElementById('workflowPaceSummary');
    paceLabelEl = document.getElementById('workflowPaceLabel');
    paceChipsEl = document.getElementById('workflowPaceChips');
    attackTypeStepEl = document.getElementById('workflowAttackTypeStep');
    attackTypeSummaryEl = document.getElementById('workflowAttackTypeSummary');
    attackTypeLabelEl = document.getElementById('workflowAttackTypeLabel');
    attackTypeChipsEl = document.getElementById('workflowAttackTypeChips');
    detailStepEl = document.getElementById('workflowDetailStep');
    detailSummaryEl = document.getElementById('workflowDetailSummary');
    detailSelectEl = document.getElementById('workflowDetailSelect');
    detailChipsEl = document.getElementById('workflowDetailChips');
    detailLabelEl = document.getElementById('workflowDetailLabel');
    castResultStepEl = document.getElementById('workflowCastResultStep');
    castResultSummaryEl = document.getElementById('workflowCastResultSummary');
    castResultLabelEl = document.getElementById('workflowCastResultLabel');
    castResultChipsEl = document.getElementById('workflowCastResultChips');
    roleplayHintEl = document.getElementById('workflowRoleplayHint');
    targetStepEl = document.getElementById('workflowTargetStep');
    targetSummaryEl = document.getElementById('workflowTargetSummary');
    targetLabelEl = document.getElementById('workflowTargetLabel');
    targetEl = document.getElementById('workflowTargetChips');
    nameBlockEl = document.getElementById('workflowNameBlock');
    yelpStarsLabelEl = document.getElementById('workflowYelpStarsLabel');
    yelpStarsEl = document.getElementById('workflowYelpStars');
    yelpStarsHintEl = document.getElementById('workflowYelpStarsHint');
    situationLabelEl = document.getElementById('workflowSituationLabel');
    situationChipsEl = document.getElementById('workflowSituationChips');
    audienceLabelEl = document.getElementById('workflowAudienceLabel');
    audienceChipsEl = document.getElementById('workflowAudienceChips');
    partyChipsEl = document.getElementById('workflowPartyChips');
    enemyGroupsEl = document.getElementById('workflowEnemyGroups');
    nameInputEl = document.getElementById('workflowNameInput');
    summaryEl = document.getElementById('workflowSummary');
    onChangeCallback = options.onChange || null;

    if (!panelEl) return;

    if (sceneInputEl && !sceneInputBound) {
      sceneInputEl.addEventListener('input', () => {
        setCustomLocation(sceneInputEl.value, { fromInput: true });
      });
      sceneInputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sceneInputEl.blur();
        }
      });
      sceneInputBound = true;
    }

    if (nameInputEl && !nameInputBound) {
      nameInputEl.addEventListener('input', () => {
        setFocusName(nameInputEl.value, { fromInput: true });
      });
      nameInputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          nameInputEl.blur();
        }
      });
      nameInputBound = true;
    }

    bindStepSummaries();

    // Wizard starts from this character's last pace and outcome type, if any.
    resetWizardState();
    restorePickMemory();
    if (!window.__blingusMoodListenerBound) {
      const onSessionSettingChange = (e) => {
        if (window.OutcomeGenerate?.clearLastResult) {
          window.OutcomeGenerate.clearLastResult();
        }
        const kind = e && e.type;
        const fromInput = Boolean(e && e.detail && e.detail.fromInput);
        if (expandedStep === 'mood' && kind === 'blingus-mood-change' && !fromInput) {
          advanceExpandedStep();
        }
        applyCollapseUI();
        notifyChange();
      };
      window.addEventListener('blingus-mood-change', onSessionSettingChange);
      window.addEventListener('blingus-rating-change', onSessionSettingChange);
      window.addEventListener('blingus-humor-change', onSessionSettingChange);
      window.__blingusMoodListenerBound = true;
    }
    if (!window.__blingusCatalogListenerBound) {
      window.addEventListener('workflow-catalog-change', () => {
        renderPanel();
        window.OutcomeGenerate?.renderMoodChips?.();
      });
      window.__blingusCatalogListenerBound = true;
    }
    if (!window.__blingusCharacterListenerBound) {
      window.addEventListener('blingus-character-change', () => {
        if (window.OutcomeGenerate?.clearLastResult) {
          window.OutcomeGenerate.clearLastResult();
        }
        window.OutcomeGenerate?.renderMoodChips?.();
        if (activeSection === 'outcomes' && !state.setting) {
          resetWizardState();
          restorePickMemory();
        }
        renderPanel();
        notifyChange();
      });
      window.__blingusCharacterListenerBound = true;
    }
    renderPanel();
    notifyChange();
  }

  window.ActionWorkflow = {
    init,
    isWorkflowSection,
    applyTabPreset,
    resolveOutcomeContext,
    getGenerateSelection,
    collapseAllSteps,
    scrollContentIntoView,
    filterByTargets,
    filterByScene,
    filterValidOutcomes,
    lineFitsSpeaker,
    buildWorkflowOutcomePool,
    isOutcomeValid,
    getEmptyOutcomeHint,
    getAllowedTargetIds,
    getPreferredRandomPool,
    getSceneLabel,
    getCatalogDefaults,
    refreshCatalog: renderPanel,
    getState: () => ({ ...state, targets: [...sanitizeTargets(state.outcomeMod, state.targets)] }),
    beginFromRoll,
    showPanel,
    WORKFLOW_SECTIONS: [...WORKFLOW_SECTIONS],
  };
})();
