/**
 * Cumulative what's-new banner.
 *
 * STANDING RULE: when you add a feature to the app, push a new entry here.
 * Never reuse or edit an old id. Same-day updates stack: users who have not
 * dismissed yet see every unseen entry in one banner. Users who already
 * tapped Got it only see newer ids.
 *
 * Id format: YYYY-MM-DD-letter-slug  (letter keeps same-day order stable).
 * who: null = every book. Or ['blingus'], ['puck'], ['bruck'], ['vadania'].
 * Do not mark an id seen until the user taps Got it. On a phone, or any
 * short window, the unread notes open in the What's New dialog instead,
 * and Close there counts as Got it.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'blingusWhatsNewSeenV2';

  const UPDATES = [
    {
      id: '2026-08-20-a-session3-notes',
      date: '2026-08-20',
      who: null,
      lines: [
        'Session 3 notes are live: Lamorna, Elidon\'s horn, Amadore, the shore attacker. Unsolved Loomlurch leftovers stay unsolved.',
      ],
    },
    {
      id: '2026-08-20-b-lane-chips',
      date: '2026-08-20',
      who: null,
      linesByWho: {
        blingus: 'Your Roleplay chips: Forgot their names, Bathe the curse, Supervise the oven, Costume neck.',
        puck: 'Your Roleplay chips: Granny\'s head, Stay at 30 feet, Careful Fireball, Costume head.',
        bruck: 'Your Roleplay chips: Costume rear, Tanked it, Can\'t breathe, Oh well.',
        vadania: 'Your Roleplay chips: Took the rear, Redeem the shot, Write it down, Watch the mist.',
      },
      lines: [
        'On Outcomes, tap Roleplay or Meanwhile. Shared chips: Unconscious attacker, The token, Find Amadore, Symbolic eclipse.',
      ],
    },
    {
      id: '2026-08-20-c-changelog',
      date: '2026-08-20',
      who: null,
      lines: [
        'News in the toolbar (and Settings > Changelog) keeps every past update toast. Same-day ships stack. Got it only hides the new ones.',
      ],
    },
    {
      id: '2026-08-20-d-humor-slider',
      date: '2026-08-20',
      who: null,
      lines: [
        'Humor slider is back under Mood (1 Straight through 5 Full bit). Dragging it no longer slams the Mood step shut. How adult? chips stay put too.',
      ],
    },
    {
      id: '2026-08-20-e-outcome-hints',
      date: '2026-08-20',
      who: null,
      lines: [
        'Hover Roleplay, Meanwhile, or any Spoken chip for when to use it. Roleplay is a do-this beat. Spoken is a say-this bit.',
      ],
    },
    {
      id: '2026-08-20-f-yelp-stars',
      date: '2026-08-20',
      who: null,
      lines: [
        'Yelp Review has the 1 to 5 star picker again. Every generated review uses the stars you picked.',
      ],
    },
    {
      id: '2026-08-20-g-bardic-hooks',
      date: '2026-08-20',
      who: ['blingus'],
      lines: [
        'Bardic lines were rewritten so they actually sing to the real hooks, not generic dice captions. New Generate drafts have to match the song\'s rhythm too.',
      ],
    },
    {
      id: '2026-08-22-a-carnival-names',
      date: '2026-08-22',
      who: null,
      lines: [
        'Chapter 1 recap is named now: Ellywick bought the tickets, Dirlagraun kept the watch, Burly tipped the heist, Puck was Witchlight Monarch. Hall of Illusions rhyme is live.',
      ],
    },
    {
      id: '2026-08-22-b-storytime',
      date: '2026-08-22',
      who: ['blingus'],
      lines: [
        'Storytime is a Spoken chip: invent a tale and tell it. Campfire, tavern yarn, tall tale, bedtime, excuse, the moral. Not Previously On.',
      ],
    },
    {
      id: '2026-08-22-c-story-knot',
      date: '2026-08-22',
      who: ['blingus'],
      lines: [
        'Story-Knot is on the sheet: one-use common wondrous. Untie it before Performance or Persuasion for Advantage, then it unravels.',
      ],
    },
    {
      id: '2026-08-22-d-endelyn-theater',
      date: '2026-08-22',
      who: null,
      lines: [
        'Prismeer now has Endelyn\'s theater: mountain-top stage in Yon, puppets, the hag herself as a foe chip. Generate writes to that house. No unpublished rooms.',
      ],
    },
    {
      id: '2026-10-25-a-soundboard',
      date: '2026-10-25',
      who: null,
      lines: [
        'Sounds tab: recorded battle clips (slash, smite, thunder, horn). Fanfare loops until you tap it again.',
      ],
    },
    {
      id: '2026-10-25-b-soundboard-kits',
      date: '2026-10-25',
      who: null,
      linesByWho: {
        blingus: 'Sounds tab is your bard kit now: flourish, sting, horn, fanfare, dagger, shortbow.',
        vadania: 'Sounds tab is your trail kit now: longbow, arrow, shortsword, Elidon\'s horn.',
        bruck: 'Sounds tab is your brawl kit now: punch, staff, patient guard, Step of the Wind.',
        puck: 'Sounds tab is your surge kit now: fireball, shatter, ice, fly. No sword pads.',
      },
      lines: [
        'Each book has its own Sounds kit. Same recorded clips, different pads per character.',
      ],
    },
    {
      id: '2026-10-25-c-sex-panther',
      date: '2026-10-25',
      who: null,
      lines: [
        'Sounds tab: Sex Panther. 60% of the time, it works every time.',
      ],
    },
    {
      id: '2026-10-25-d-undead-times-two',
      date: '2026-10-25',
      who: null,
      lines: [
        'Sounds tab: Undead ×2. "And as always, undead take times two damage to fire!"',
      ],
    },
    {
      id: '2026-11-08-a-sound-board',
      date: '2026-11-08',
      who: null,
      lines: [
        'The Sounds tab is now Sound Board.',
      ],
      linesByWho: {
        blingus: 'On your sheet, Clips attaches your own audio to each ability and skill. A play mark shows up only after a clip is saved. Files stay in this browser.',
      },
    },
    {
      id: '2026-11-08-b-speak-lines',
      date: '2026-11-08',
      who: null,
      lines: [
        'Generated lines and lyric drafts have a Speak button. It reads that text aloud. The speech key stays on the server.',
      ],
    },
    {
      id: '2026-11-08-c-sound-effects',
      date: '2026-11-08',
      who: null,
      lines: [
        'Sound Board can create a sound effect from a description, beside the YouTube clip tool. The effect key stays on the server.',
      ],
    },
    {
      id: '2026-11-08-d-blingus-clip-lines',
      date: '2026-11-08',
      who: ['blingus'],
      lines: [
        'Clips on your sheet already has a Blingus line for each ability score and skill. Edit any of them, then Save.',
      ],
    },
    {
      id: '2026-11-08-e-spoken-board-clips',
      date: '2026-11-08',
      who: null,
      lines: [
        'Sound Board can speak a line in the character\'s voice and save it as a pad, next to sound effects and YouTube clips.',
      ],
    },
    {
      id: '2026-11-14-a-voice-id-everywhere',
      date: '2026-11-14',
      who: null,
      lines: [
        'Your pasted ElevenLabs voice ID now works for every spoken line: Speak, sheet clips, and Sound Board.',
        'Paste a voice link or ID (quotes and spaces are fine). A "Voice saved" confirmation appears.',
        'The setting is saved in this browser only. Clear errors show when ElevenLabs is out of credits or the voice isn\'t found.',
      ],
    },
    {
      id: '2026-11-14-b-clip-exchange',
      date: '2026-11-14',
      who: null,
      lines: [
        'Sound Board has a Manage clips button: select any clips, Export to download a bundle file, or Import a bundle from another character or app.',
        'Copy to Galen sends clips directly to Galen\'s inbox when both apps share the same server. Incoming clips appear at the top for quick Import.',
        'Every clip type works: uploaded audio, YouTube clips, sound effects, and spoken lines. Export/Import work everywhere; direct copy needs server setup.',
      ],
    },
    {
      id: '2026-11-14-c-soundboard-revamp',
      date: '2026-11-14',
      who: null,
      lines: [
        'Sound Board now shows only your custom clips. Built-in preset sounds have been removed.',
        'New Categories button: create, rename, delete, and reorder categories. Move clips between categories with a dropdown on each clip.',
        'Categories are saved server-side and included in exported clip bundles. Imported clips keep their category if it exists.',
      ],
    },
    {
      id: '2026-11-14-d-soundboard-fixes',
      date: '2026-11-14',
      who: null,
      lines: [
        'Fixed: Imported speech clips now generate audio on first play without wasting credits or creating duplicates.',
        'Fixed: Volume slider now saves correctly per character.',
      ],
    },
    {
      id: '2026-11-15-multi-site-enhancements',
      date: '2026-11-15',
      who: null,
      linesByWho: {
        blingus: 'Your Bardbook Sound Board now works per-site.',
        vadania: 'Your Trailbook Sound Board now works per-site.',
        bruck: 'Your Brawlbook Sound Board now works per-site.',
        puck: 'Your Surgebook Sound Board now works per-site.',
      },
      lines: [
        'Per-app clip exchange: Manage clips → select clips → pick destination (Blingus, Vadania, Brawn, Puck, or Galen). Each site has its own inbox.',
        'Category dropdowns: pick an existing category when moving clips (type a name only when creating a new one). Bulk assign in Manage clips.',
        'Each character now has its own default voice. A voice ID pasted in Settings still overrides it.',
        'Download: every clip and favorite with saved audio on the Sound Board has a small ⬇ button that saves it as an audio file named after the clip.',
        'Favorites: each generated outcome card has a star button. It saves the line, plus its audio if you already played it (starring never generates new speech). Favorites appear on the Sound Board with playback, display-name editing, and delete, and can be sent to other apps from Manage clips.',
      ],
    },
    {
      id: '2026-11-19-a-board-full',
      date: '2026-11-19',
      who: null,
      lines: [
        'Sound Board starts on, at full volume.',
      ],
      linesByWho: {
        puck: 'Speak and the Sound Board use Puck\'s ElevenLabs v4 voice.',
      },
    },
    {
      id: '2026-11-29-a-rating-moods',
      date: '2026-11-29',
      who: null,
      lines: [
        'How adult? G is sarcastic about not being allowed to say more. X stops at Treasure Haul filth, not a sex scene. The mood you picked still colors every line.',
      ],
    },
    {
      id: '2026-11-29-b-outcome-picker',
      date: '2026-11-29',
      who: null,
      lines: [
        'Outcomes remembers in battle or out and your last pick, and shows your Recent picks first.',
        'Spoken lines are now sorted into Combat & class, Social, Show & stage, TV & radio bits and Odd jobs, A to Z.',
        'Tap an option to see what it does in a line under the buttons. Every option has its own emoji.',
      ],
    },
    {
      id: '2026-11-29-c-board-favorites',
      date: '2026-11-29',
      who: null,
      lines: [
        'Starred lines now land on the Sound Board even when they were just spoken (the audio uploads in small pieces).',
        'Each board holds up to 200 clips, up from 40.',
        'Tap a category name to fold it away; the board remembers which ones you folded. Blingus FM songs have their own category.',
      ],
    },
    {
      id: '2026-12-04-a-vadania-woodland',
      date: '2026-12-04',
      who: ['vadania'],
      lines: [
        'The Trailbook now opens onto a woodland path: sunlit in light mode, moonlight and fireflies when you switch on Dark mode.',
      ],
    },
    {
      id: '2026-12-04-b-brawn-dojo',
      date: '2026-12-04',
      who: ['bruck'],
      lines: [
        'The Brawlbook now opens onto a dwarven dojo: sunlit in light mode, lanterns and braziers when you switch on Dark mode.',
      ],
    },
    {
      id: '2026-12-04-c-blingus-concert',
      date: '2026-12-04',
      who: ['blingus'],
      lines: [
        'The Bardbook now opens onto a fantasy rock festival: sunlit in light mode, moonlight and pyrotechnics when you switch on Dark mode.',
      ],
    },

    {
      id: '2026-12-04-puck-bathhouse',
      date: '2026-12-04',
      who: ['puck'],
      lines: [
        'The Surgebook now opens onto a steamy fantasy bathhouse: sunlit through the skylights in light mode, lanterns and moonlight when you switch on Dark mode.',
      ],
    },
    {
      id: '2026-12-04-d-puck-gay-mode',
      date: '2026-12-04',
      who: ['puck'],
      lines: [
        'Puck\'s Surgebook has a "Disable Puck Page Gay Mode?" button. You can try. Gay Mode remains enabled.',
      ],
    },
    {
      id: '2026-12-05-a-unicorn-chase',
      date: '2026-12-05',
      who: ['vadania'],
      lines: [
        'Now and then a scrappy four-fairy unicorn costume clatters across the woods, with a real unicorn in close pursuit. Add ?unicorn=1 to the URL to see it right away.',
      ],
    },
    {
      id: '2026-12-05-b-woodland-critters',
      date: '2026-12-05',
      who: ['vadania'],
      lines: [
        'The woodland critters that dash and peek through the Trailbook now look like the animals they are: fox, squirrel, rabbit, owl, raccoon, and hedgehog.',
      ],
    },
    {
      id: '2026-12-05-c-fresher-outcomes',
      date: '2026-12-05',
      who: null,
      lines: [
        'Outcomes at R and X are far less repetitive. The old standby gags are rare now, there is a much bigger pool of fresh jokes (plus a couple of new in-jokes), and the app remembers your last lines so it stops repeating itself.',
      ],
    },
    {
      id: '2026-12-05-d-blingus-level7',
      date: '2026-12-05',
      who: ['blingus'],
      lines: [
        'Blingus is now a level 7 College of Lore bard, straight from his new sheet: 52 HP, AC 15, Countercharm and Magical Discoveries, plus Mass Healing Word, Hypnotic Pattern, Leomund\'s Tiny Hut, Polymorph, Dimension Door, Revivify, and Spirit Guardians. Bane, Silence, and Crown of Madness are off the list.',
      ],
    },
    {
      id: '2026-12-05-e-puck-level7',
      date: '2026-12-05',
      who: ['puck'],
      lines: [
        'Puck is now a level 7 Wild Magic sorcerer, straight from his new sheet: 44 HP, AC 14, Bend Luck and Sorcery Incarnate, plus Fireball, Haste, Hypnotic Pattern, Greater Invisibility, and Wall of Fire. He now carries the Cloak of Protection, Pearl of Power, and Amulet of Proof.',
      ],
    },
    {
      id: '2026-12-05-f-bruck-level7',
      date: '2026-12-05',
      who: ['bruck'],
      lines: [
        'Brawn is now a level 7 Warrior of the Open Hand monk, straight from his new sheet: 59 HP, AC 18, 45 ft speed, Empowered Strikes, Wholeness of Body, and Evasion.',
      ],
    },
    {
      id: '2026-12-05-g-blingus-prep',
      date: '2026-12-05',
      who: ['blingus'],
      lines: [
        'Blingus filled his two open prepared slots with Blindness/Deafness and See Invisibility.',
      ],
    },
    {
      id: '2026-12-05-h-vadania-level7',
      date: '2026-12-05',
      who: ['vadania'],
      lines: [
        'Vadania is now a level 7 Hunter ranger, straight from her new sheet: 49 HP, AC 16, DEX 19, Expertise in Perception, the Dragon\'s Breath Long Bow, and a full 2024 ranger spell list.',
      ],
    },
    {
      id: '2026-12-05-x1-spellpoints-blingus',
      date: '2026-12-05',
      who: ['blingus'],
      lines: [
        'Blingus has a spell points tracker: 38 points at level 7, spells up to 4th level. Turn it on in the Character tab with Use spell points (optional 2014 DMG rule). It tracks points, a Cast button per spell level, +/- and Long Rest, and lets you set the level by hand. Your spell slots are untouched.',
      ],
    },
    {
      id: '2026-12-05-x2-spellpoints-puck',
      date: '2026-12-05',
      who: ['puck'],
      lines: [
        'Puck has a spell points tracker: 38 points at level 7, spells up to 4th level. Sorcery Points stay separate. Turn it on in the Character tab with Use spell points (optional 2014 DMG rule). It tracks points, a Cast button per spell level, +/- and Long Rest, and lets you set the level by hand. Your spell slots are untouched.',
      ],
    },
    {
      id: '2026-12-05-x3-spellpoints-vadania',
      date: '2026-12-05',
      who: ['vadania'],
      lines: [
        'Vadania has a spell points tracker: as a ranger her level is halved, so 14 points at level 7, spells up to 2nd level. Turn it on in the Character tab with Use spell points (optional 2014 DMG rule). It tracks points, a Cast button per spell level, +/- and Long Rest, and lets you set the level by hand. Your spell slots are untouched.',
      ],
    },
    {
      id: '2026-12-07-a-blingus-items',
      date: '2026-12-07',
      who: ['blingus'],
      lines: [
        'Blingus\'s level 7 sheet is back (an old copy had overwritten it). His Dragon-Touched Focus, Granny Nightshade\'s Iron Ring, and the new Stagefright\'s Fool\'s Scepter now show their full item text, and Bo\'s glass globe is on his gear list.',
      ],
    },
    {
      id: '2026-12-07-b-puck-items',
      date: '2026-12-07',
      who: ['puck'],
      lines: [
        'Puck\'s Pearl of Power now shows its full item text, and Bo\'s silver thimble is on his gear list. His Amulet of Proof is flagged: the recap says he gave it to Endelyn in the Fey bargain.',
      ],
    },
    {
      id: '2026-12-07-c-bruck-items',
      date: '2026-12-07',
      who: ['bruck'],
      lines: [
        'Brawn\'s Dragon Vessel now shows its full item text, and Bo\'s runestone is on his gear list.',
      ],
    },
    {
      id: '2026-12-07-d-vadania-items',
      date: '2026-12-07',
      who: ['vadania'],
      lines: [
        'Vadania\'s bow is now noted as the Dragon\'s Wrath Weapon (Stirring): +1 to hit and damage, an extra 1d6 radiant, and 5 radiant to creatures near the target on a natural 20. Bo\'s feather is on her gear list.',
      ],
    },
    {
      id: '2026-12-07-e-puck-amulet',
      date: '2026-12-07',
      who: ['puck'],
      lines: [
        'Puck gave his Amulet of Proof against Detection and Location to Endelyn in December 2026, as part of negotiating her release peacefully. It is off his gear list; the story is in his notes.',
      ],
    },
    {
      id: '2026-12-07-f-puck-eldritch-staff',
      date: '2026-12-07',
      who: ['puck'],
      lines: [
        'Puck now carries the Eldritch Staff (very rare, attuned). It has 10 charges for Eldritch Attack and Eldritch Escape, and you can swing it as a +1 quarterstaff (+3 to hit, 1d6) from the Attacks list.',
      ],
    },
  ];

  function currentWho() {
    return window.BlingusSite?.lockedCharacterId?.()
      || window.CharacterSheet?.getActiveId?.()
      || '';
  }

  function readSeen() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(String) : [];
    } catch (e) {
      return [];
    }
  }

  function writeSeen(ids) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch (e) {
      /* ignore */
    }
  }

  function appliesTo(entry, who) {
    if (!entry.who || !entry.who.length) return true;
    if (!who) return true;
    return entry.who.indexOf(who) !== -1;
  }

  function linesFor(entry, who) {
    const extra = entry.linesByWho && who && entry.linesByWho[who];
    const base = Array.isArray(entry.lines) ? entry.lines.slice() : [];
    if (extra) base.push(extra);
    return base;
  }

  function pending(who) {
    const seen = new Set(readSeen());
    return UPDATES.filter((entry) => !seen.has(entry.id) && appliesTo(entry, who));
  }

  function markSeen(entries) {
    const seen = new Set(readSeen());
    entries.forEach((entry) => seen.add(entry.id));
    writeSeen(Array.from(seen));
  }

  function ensureBanner() {
    let root = document.getElementById('whatsNewBanner');
    if (root) return root;
    root = document.createElement('aside');
    root.id = 'whatsNewBanner';
    root.className = 'whats-new';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', "What's new");
    root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);
    return root;
  }

  let autoDismiss = null;

  function preferNewsModal() {
    return window.matchMedia('(max-width: 768px), (max-height: 700px)').matches;
  }

  function fitChangelog() {
    const modal = document.getElementById('changelogModal');
    if (!modal) return;
    const vv = window.visualViewport;
    const open = modal.classList.contains('show');
    if (!open || !vv || !preferNewsModal()) {
      modal.style.top = '';
      modal.style.left = '';
      modal.style.width = '';
      modal.style.height = '';
      return;
    }
    modal.style.top = vv.offsetTop + 'px';
    modal.style.left = vv.offsetLeft + 'px';
    modal.style.width = vv.width + 'px';
    modal.style.height = vv.height + 'px';
  }

  function hideBanner() {
    const root = document.getElementById('whatsNewBanner');
    if (root) root.classList.remove('is-open');
  }

  function showBanner(entries, who) {
    const root = ensureBanner();
    root.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'whats-new__title';
    title.textContent = "What's new";
    root.appendChild(title);

    const list = document.createElement('ul');
    list.className = 'whats-new__list';
    entries.forEach((entry) => {
      linesFor(entry, who).forEach((line) => {
        const item = document.createElement('li');
        item.textContent = line;
        list.appendChild(item);
      });
    });
    root.appendChild(list);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'whats-new__got-it';
    btn.textContent = 'Got it';
    btn.addEventListener('click', () => {
      markSeen(entries);
      hideBanner();
      syncNewsButton();
    });
    root.appendChild(btn);
    root.classList.add('is-open');
  }

  function show() {
    const who = currentWho();
    const unseen = pending(who);
    syncNewsButton(who);
    if (!unseen.length) return;
    if (preferNewsModal()) {
      showLog({ auto: true });
      return;
    }
    showBanner(unseen, who);
  }

  function historyFor(who) {
    return UPDATES.filter((entry) => appliesTo(entry, who)).slice().reverse();
  }

  function formatDate(iso) {
    const parts = String(iso || '').split('-');
    if (parts.length !== 3) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[Number(parts[1]) - 1] || parts[1];
    return month + ' ' + Number(parts[2]) + ', ' + parts[0];
  }

  function syncNewsButton(who) {
    const btn = document.getElementById('whatsNewBtn');
    if (!btn) return;
    const unread = pending(who || currentWho()).length;
    btn.classList.toggle('is-unread', unread > 0);
    btn.setAttribute('aria-label', unread ? 'News, ' + unread + ' unread' : 'News');
  }

  function openModal(node) {
    if (!node) return;
    node.classList.add('show');
    node.setAttribute('aria-hidden', 'false');
  }

  function closeModal(node) {
    if (!node) return;
    node.classList.remove('show');
    node.setAttribute('aria-hidden', 'true');
  }

  function renderChangelog() {
    const body = document.getElementById('changelogBody');
    if (!body) return;
    const who = currentWho();
    const seen = new Set(readSeen());
    const entries = historyFor(who);
    body.innerHTML = '';
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'changelog__empty';
      empty.textContent = 'No updates yet.';
      body.appendChild(empty);
      return;
    }

    let lastDate = '';
    entries.forEach((entry) => {
      if (entry.date !== lastDate) {
        lastDate = entry.date;
        const heading = document.createElement('h3');
        heading.className = 'changelog__date';
        heading.textContent = formatDate(entry.date);
        body.appendChild(heading);
      }
      const block = document.createElement('article');
      block.className = 'changelog__entry';
      if (!seen.has(entry.id)) block.classList.add('is-new');
      const lines = document.createElement('ul');
      lines.className = 'whats-new__list';
      linesFor(entry, who).forEach((line) => {
        const item = document.createElement('li');
        item.textContent = line;
        lines.appendChild(item);
      });
      block.appendChild(lines);
      body.appendChild(block);
    });
    syncNewsButton(who);
  }

  function showLog(opts) {
    autoDismiss = (opts && opts.auto) ? pending(currentWho()).slice() : null;
    hideBanner();
    closeModal(document.getElementById('settingsModal'));
    renderChangelog();
    openModal(document.getElementById('changelogModal'));
    fitChangelog();
  }

  function hideLog() {
    const dismiss = autoDismiss;
    autoDismiss = null;
    closeModal(document.getElementById('changelogModal'));
    fitChangelog();
    if (dismiss && dismiss.length) {
      markSeen(dismiss);
      syncNewsButton();
    }
  }

  function markAllRead() {
    markSeen(historyFor(currentWho()));
    hideBanner();
    renderChangelog();
    syncNewsButton();
  }

  function bind() {
    const newsBtn = document.getElementById('whatsNewBtn');
    const settingsBtn = document.getElementById('settingsChangelogBtn');
    const closeBtn = document.getElementById('changelogCloseBtn');
    const xBtn = document.getElementById('changelogModalClose');
    const markBtn = document.getElementById('changelogMarkReadBtn');
    const modal = document.getElementById('changelogModal');
    if (newsBtn) newsBtn.addEventListener('click', showLog);
    if (settingsBtn) settingsBtn.addEventListener('click', showLog);
    if (closeBtn) closeBtn.addEventListener('click', hideLog);
    if (xBtn) xBtn.addEventListener('click', hideLog);
    if (markBtn) markBtn.addEventListener('click', markAllRead);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) hideLog();
      });
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', fitChangelog);
      window.visualViewport.addEventListener('scroll', fitChangelog);
    }
    window.addEventListener('resize', fitChangelog);
    syncNewsButton();
  }

  window.BlingusWhatsNew = {
    UPDATES: UPDATES,
    pending: pending,
    show: show,
    showLog: showLog,
  };

  function boot() {
    bind();
    window.setTimeout(show, 400);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
