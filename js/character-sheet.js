/**
 * Editable Blingus character sheet: stats, skills, features, armor, weapons, gear, spells.
 * Feeds Claude generate prompts and Outcomes kit chips.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'blingusCharacterV2';
  const ROSTER_KEY = 'blingusCharacterRosterV1';
  const ACTIVE_KEY = 'blingusActiveCharacterV1';
  const SAVE_DEBOUNCE_MS = 250;
  let saveTimer = null;
  let sheet = null;
  let renderHost = null;
  let activeId = 'blingus';
  const roster = {};

  const CHARACTERS = [
    { id: 'blingus', label: 'Blingus' },
    { id: 'vadania', label: 'Vadania' },
    { id: 'bruck', label: 'Bruck' },
    { id: 'puck', label: 'Puck' },
  ];

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 9);
  }

  function item(name, extras) {
    return Object.assign({ id: uid('i'), name: name, notes: '' }, extras || {});
  }

  const SPELL_KINDS = ['attack', 'save', 'damage', 'other'];
  const SPELL_KIND_LABELS = {
    attack: 'Attack',
    save: 'Save',
    damage: 'Damage',
    other: 'Other',
  };
  const SPELL_TARGET_SCOPES = ['single', 'multi'];
  const SPELL_TARGET_LABELS = { single: 'Single', multi: 'Multi' };
  const SPELL_MULTI_DEFAULTS = {
    'Faerie Fire': true,
    'Bane': true,
    'Thunderclap': true,
    'Thunderwave': true,
    'Earth Tremor': true,
    'Cloud of Daggers': true,
    'Magic Missile': true,
    'Fireball': true,
    'Shatter': true,
    'Synaptic Static': true,
    'Mass Healing Word': true,
    'Hail of Thorns': true,
    'Spike Growth': true,
    'Fog Cloud': true,
    'Web': true,
    'Scorching Ray': true,
  };
  const SPELL_KIND_DEFAULTS = {
    'Vicious Mockery': 'save',
    'Prestidigitation': 'other',
    'True Strike': 'attack',
    'Druidcraft': 'other',
    'Healing Word': 'other',
    'Bane': 'save',
    'Command': 'save',
    "Tasha's Hideous Laughter": 'save',
    'Identify': 'other',
    'Dissonant Whispers': 'save',
    'Faerie Fire': 'save',
    'Silence': 'other',
    'Crown of Madness': 'save',
    'Misty Step': 'other',
    'Enlarge': 'save',
    'Reduce': 'save',
    'Enlarge/Reduce': 'save',
    'Dispel Magic': 'other',
    'Mass Healing Word': 'other',
    'Thunderclap': 'save',
    'Starry Wisp': 'attack',
    'Thunderwave': 'save',
    'Earth Tremor': 'save',
    'Cloud of Daggers': 'damage',
    'Magic Missile': 'damage',
    'Fireball': 'damage',
    'Shatter': 'save',
    'Heat Metal': 'save',
    'Phantasmal Force': 'save',
    'Phantasmal Killer': 'save',
    'Synaptic Static': 'save',
    'Light': 'other',
    'Divine Smite': 'other',
    'Wrathful Smite': 'save',
    'Bless': 'other',
    'Shield of Faith': 'other',
    'Compelled Duel': 'save',
    'Searing Smite': 'save',
    'Thunderous Smite': 'save',
    'Hunter\'s Mark': 'other',
    'Cure Wounds': 'other',
    'Ensnaring Strike': 'save',
    'Hail of Thorns': 'save',
    'Fog Cloud': 'other',
    'Speak with Animals': 'other',
    'Pass without Trace': 'other',
    'Spike Growth': 'save',
    'Lesser Restoration': 'other',
    'Fire Bolt': 'attack',
    'Mage Hand': 'other',
    'Chaos Bolt': 'attack',
    'Shield': 'other',
    'Mage Armor': 'other',
    'Scorching Ray': 'attack',
    'Counterspell': 'other',
    'Web': 'save',
  };

  function inferSpellKind(name, notes) {
    const key = String(name || '').trim();
    const lk = key.toLowerCase();
    if (!lk) return 'other';
    if (SPELL_KIND_DEFAULTS[key]) return SPELL_KIND_DEFAULTS[key];
    const known = Object.keys(SPELL_KIND_DEFAULTS).find((n) => n.toLowerCase() === lk);
    if (known) return SPELL_KIND_DEFAULTS[known];
    const text = String(notes || '');
    if (/\bheal/i.test(lk) || /\bheal/i.test(text)) return 'other';
    if (/\b(WIS|DEX|CON|INT|CHA|STR)\s*\d+/i.test(text)) return 'save';
    if (/\bspell attack\b|\+\d+\b.*\b(attack|radiant)\b/i.test(text)) return 'attack';
    if (/\bmagic missile\b|\bcloud of daggers\b|\bno (spell )?attack( roll)?\b|\bautomatic(ally)? (hits?|damage)\b/i.test(`${lk} ${text}`)) {
      return 'damage';
    }
    return 'other';
  }

  function resolveSpellKind(raw) {
    const inferred = inferSpellKind(raw && raw.name, raw && raw.notes);
    const kind = raw && raw.spellKind;
    if (kind === 'other' && inferred === 'damage') return 'damage';
    if (SPELL_KINDS.includes(kind)) return kind;
    return inferred;
  }

  function inferSpellTargets(name, notes) {
    const key = String(name || '').trim();
    const lk = key.toLowerCase();
    if (!lk) return 'single';
    if (SPELL_MULTI_DEFAULTS[key]) return 'multi';
    const known = Object.keys(SPELL_MULTI_DEFAULTS).find((n) => n.toLowerCase() === lk);
    if (known) return 'multi';
    const text = `${lk} ${notes || ''}`;
    if (/\b(each creature|all creatures|every creature|creatures of your choice|up to \d+|20-foot|15-foot|10-foot cube|sphere|cone|radius)\b/i.test(text)) {
      return 'multi';
    }
    return 'single';
  }

  function resolveSpellTargets(raw) {
    const scope = raw && raw.spellTargets;
    if (SPELL_TARGET_SCOPES.includes(scope)) return scope;
    return inferSpellTargets(raw && raw.name, raw && raw.notes);
  }

  function defaultBlingus() {
    return {
      version: 2,
      characterId: 'blingus',
      identity: {
        name: 'Blingus the Wayfarer',
        aka: 'Blingus',
        level: 7,
        className: 'Bard (College of Lore)',
        race: 'Fairy',
        alignment: 'Chaotic Good',
        background: 'Wayfarer',
      },
      abilities: {
        str: 8,
        dex: 16,
        con: 14,
        int: 10,
        wis: 11,
        cha: 17,
      },
      combat: {
        proficiency: 3,
        ac: 15,
        hpCurrent: 52,
        hpMax: 52,
        hitDice: '7d8',
        speed: '30 ft walk, 30 ft fly (no fly in medium/heavy armor)',
      },
      skills: [
        item('Performance', { notes: 'Expertise +9' }),
        item('Investigation', { notes: 'Expertise +6' }),
        item('Deception', { notes: '+6' }),
        item('Persuasion', { notes: '+6' }),
        item('Stealth', { notes: '+6' }),
        item('Acrobatics', { notes: '+4' }),
        item('Intimidation', { notes: '+4' }),
        item('Sleight of Hand', { notes: '+4' }),
        item('Arcana', { notes: '+3' }),
        item('Insight', { notes: '+3' }),
        item('Perception', { notes: '+3; passive 13' }),
        item('Thieves\' Tools', { notes: '+6 DEX' }),
      ],
      features: [
        item('Bardic Inspiration', { notes: '1d8, 3/short or long rest (sheet: 3 / Short Rest); Font of Inspiration; can spend a slot to regain one use' }),
        item('Cutting Words', { notes: 'Lore reaction; spend BI to subtract from a seen creature\'s attack, check, or damage within 60 ft' }),
        item('Countercharm', { notes: 'Level 7. Reaction: if you or a creature within 30 ft fails a save against an effect that applies Charmed or Frightened, cause the save to be rerolled with Advantage.' }),
        item('Expertise', { notes: 'Performance and Investigation (+9 / +6).' }),
        item('Jack of All Trades', { notes: '+1 (half prof) on untrained ability checks' }),
        item('Spellcasting', { notes: 'CHA; DC 14, spell attack +6; instrument focus. Slots: 4 first, 3 second, 3 third, 1 fourth. 11 Bard spells prepared (Blindness/Deafness and See Invisibility fill the two open slots). Fey Touched, Fairy Magic, and Magical Discoveries spells are always prepared.', magicUse: true }),
        item('Magical Discoveries', { notes: 'Level 6 Lore. Two spells from the Cleric, Druid, or Wizard list, always prepared, cast with CHA: Revivify and Spirit Guardians. Can swap one on a Bard level up.', magicUse: true }),
        item('Fairy Magic', { notes: 'Druidcraft; Faerie Fire 1/LR; Enlarge/Reduce 1/LR; CHA', magicUse: true }),
        item('Flight', { notes: 'fly = walk speed; Small fey; no fly in medium/heavy armor' }),
        item('Carnival dash', { notes: '3 times this adventure (total, not per rest). Fly at twice your fly speed for 1 hour and +5 on Charisma checks. Table note from character notes; do not invent extra uses or a source item.' }),
        item('Fey Touched', { notes: 'Dissonant Whispers + Misty Step always prepared; each 1/LR free', magicUse: true }),
        item('Lucky', { notes: '3 luck points / long rest; advantage on your d20 or disadvantage on an attack against you' }),
        item('Saving Throws', { notes: 'Proficient: DEX +6, CHA +6. Others: STR -1, CON +2, INT +0, WIS +0. Initiative +3. Passive Perception 13, Insight 13, Investigation 16.' }),
      ],
      armor: [
        item('Studded Leather', { notes: 'AC 15 with DEX; light armor only' }),
      ],
      weapons: [
        item('Dagger', { notes: '+6, 1d4+3 piercing; finesse, light, thrown 20/60, Nick; True Strike 1d6+3 radiant', attackType: 'pierce' }),
        item('Shortbow', { notes: '+6, 1d6+3 piercing; ammunition, two-handed, Vex, 80/320', attackType: 'pierce' }),
      ],
      gear: [
        item('Dragon-Touched Focus (clarinet)', { notes: 'Stirring (Rare), requires attunement by a spellcaster. Source: Fizban\'s Treasury of Dragons. Spellcasting focus; the 2026-12-05 sheet lists it as a clarinet, and he is also proficient with fiddle and pan flute, so pick whichever he is showing off.\nSlumbering: advantage on initiative rolls; while you hold it, it works as a spellcasting focus for all your spells.\nStirring: also has one extra property set by the dragon family whose hoard it woke in. Chromatic: when you use a spell slot to cast a spell that deals acid, cold, fire, lightning, or poison damage, roll a d6 and add it to one of the spell\'s damage rolls. Gem: when you use a spell slot to cast a spell, you can teleport to an unoccupied space you can see within 15 ft. Metallic: when a creature you can see within 30 ft makes a saving throw, you can use your reaction to give it advantage.\nWhich family this one belongs to is not on the sheet or the recap. Ask the DM.' }),
        item('Stagefright\'s Fool\'s Scepter', { notes: 'Wondrous item, uncommon, no attunement required. 2 lb. A clownish scepter topped with a miniature likeness of Stagefright himself. Stagefright often talks to it, though it has no mind of its own. Unlimited charges. Weapon damage 1d4 bludgeoning (club).\nPrison Key: tap it against the enchanted stone door of the prison at Motherhorn and its skeletal face opens its mouth, making an archway 8 ft high and 3 ft wide. The passage stays open until a minute passes with no creature going through. (Used to free Glister.)\nMaster of Ceremonies: while you hold it, +1 to Charisma (Performance) checks for theatrical performances.\nReceived from Endelyn in the Fey bargain (Feywild recap, Dec 4-6).' }),
        item('Mirror of Flattering', { notes: 'Identified: carnival prize mirror. Magic action, 1/Long Rest: study your flattering reflection; Advantage on your next Charisma check within 10 minutes.' }),
        item('Conductor\'s baton', { notes: 'Identified, attunable (one of 3 slots). Attuned, Action: give another creature Advantage on all attack rolls until the start of its next turn. Or Action: that creature can use its Reaction to take an extra Attack action. Not attuned: if you cast a healing spell while wielding it, the recipient(s) also gain 1d4+1 Temporary HP. Sheet 2026-12-05: this is the only item shown as attuned.' }),
        item('Witchlight Carnival cloth wings', { notes: 'Identified: carnival guest wings. Nonmagical badge that you paid. Fly speed is from being a fairy, not these.' }),
        item('Pass without trace seed', { notes: 'Identified: 4 uses. Magic action, consume 1 seed: Pass without Trace for 1 hour, no Concentration. 30-ft Emanation; you and chosen creatures get +10 Stealth and leave no tracks.' }),
        item('Granny Nightshade\'s iron ring', { notes: 'Wondrous item, uncommon, no attunement required. While wearing it, you can reroll a failed Wisdom saving throw. You must use the new result and lose 1 hit point, whatever the outcome. Once used, it cannot be used again until you finish a Long Rest.\nAlso identified earlier as Skabatha\'s Ring of Keys: it opens the Loomlurch locks she carried (kitchen, study, cells, and the rest of her ring). The wind-up key in her back was a separate body-key and is gone with her.' }),
        item('Woodland pixies whistle', { notes: 'Identified: reed whistle from Spiderlily, Cowslip, and Maypole. Magic action, once this adventure. Summons those three pixies for 1 hour; no Concentration; they fly away after. Friendly; they act on their own Initiative and help if asked. 2024 pixie: AC 15, 9 HP, fly 30, Magic Resistance; Faerie Dust +4 (Charm or Poison until their next turn); DC 12; at will Dancing Lights, Druidcraft, Invisibility (self); 1/day Detect Thoughts, Fly, Sleep.' }),
        item('Story-Knot', { notes: 'Identified: common wondrous. Once, before a Performance or Persuasion check, untie the knot to gain Advantage on that check. After use, the silk unravels into sparkling threads and disappears. One use. No attunement.' }),
        item('Potion of Heroism', { notes: 'x2, rare. Drink or administer (Bonus Action): 10 Temporary HP for 1 hour and Bless for 1 hour, no Concentration. Blue, bubbles like it is boiling.' }),
        item('Beetle candy from Thither', { notes: 'Identified: Thither snack. Nonmagical food. One piece is a snack, not a potion.' }),
        item('Thieves\' Tools', { notes: 'Proficient (+6 DEX).' }),
        item('Three-Dragon Ante set', { notes: 'Sheet lists "Three-Dragon Ante" among the gear.' }),
        item('Clothes, Traveler\'s', { notes: '' }),
        item('Pouch', { notes: 'x2' }),
        item('Bedroll', { notes: 'x2' }),
        item('Mess Kit', { notes: '' }),
        item('Rations (1 day)', { notes: 'x10' }),
        item('Rope, Hempen (50 feet)', { notes: '' }),
        item('Tinderbox', { notes: '' }),
        item('Torch', { notes: 'x10' }),
        item('Waterskin', { notes: '' }),
        item('Bo\'s glass globe', { notes: 'A gift from Bo, the party\'s mentor: a glass globe that glows with soft laughter. No mechanical effect is listed in the player summary.' }),
      ],
      spells: [
        item('Vicious Mockery', { notes: 'cantrip; WIS 14; 60 ft; V', spellKind: 'save', spellTargets: 'single' }),
        item('Prestidigitation', { notes: 'cantrip', spellKind: 'other', spellTargets: 'single' }),
        item('True Strike', { notes: 'cantrip; +6; radiant rider on a weapon', spellKind: 'attack', spellTargets: 'single' }),
        item('Druidcraft', { notes: 'cantrip; Fairy Magic', spellKind: 'other', spellTargets: 'single' }),
        item('Healing Word', { notes: '1st; bonus action', spellKind: 'other', spellTargets: 'single' }),
        item('Command', { notes: '1st; WIS 14', spellKind: 'save', spellTargets: 'single' }),
        item('Tasha\'s Hideous Laughter', { notes: '1st; WIS 14', spellKind: 'save', spellTargets: 'single' }),
        item('Identify', { notes: '1st; ritual', spellKind: 'other', spellTargets: 'single' }),
        item('Dissonant Whispers', { notes: '1st; Fey Touched; WIS 14; 1/LR free', spellKind: 'save', spellTargets: 'single' }),
        item('Faerie Fire', { notes: '1st; Fairy Magic; DEX 14; 1/LR free', spellKind: 'save', spellTargets: 'multi' }),
        item('Misty Step', { notes: '2nd; Fey Touched; bonus action; 1/LR free', spellKind: 'other', spellTargets: 'single' }),
        item('Enlarge', { notes: '2nd; Fairy Magic; CON 14; 1/LR free; grow', spellKind: 'save', spellTargets: 'single' }),
        item('Reduce', { notes: '2nd; Fairy Magic; CON 14; 1/LR free; shrink', spellKind: 'save', spellTargets: 'single' }),
        item('Blindness/Deafness', { notes: '2nd; CON 14; 120 ft; 1 minute', spellKind: 'save', spellTargets: 'single' }),
        item('See Invisibility', { notes: '2nd; self; 1 hour', spellKind: 'other', spellTargets: 'single' }),
        item('Mass Healing Word', { notes: '3rd; bonus action; 60 ft; up to six creatures', spellKind: 'other', spellTargets: 'multi' }),
        item('Leomund\'s Tiny Hut', { notes: '3rd; ritual; 10 ft emanation; 8 hours', spellKind: 'other', spellTargets: 'single' }),
        item('Hypnotic Pattern', { notes: '3rd; WIS 14; 120 ft; 30 ft cube; Concentration, 1 minute', spellKind: 'save', spellTargets: 'multi' }),
        item('Revivify', { notes: '3rd; Magical Discoveries; touch; consumes a 300 gp diamond', spellKind: 'other', spellTargets: 'single' }),
        item('Spirit Guardians', { notes: '3rd; Magical Discoveries; WIS 14; self, 15 ft emanation; Concentration, 10 minutes', spellKind: 'save', spellTargets: 'multi' }),
        item('Polymorph', { notes: '4th; WIS 14; 60 ft; Concentration, 1 hour', spellKind: 'save', spellTargets: 'single' }),
        item('Dimension Door', { notes: '4th; 500 ft teleport; V', spellKind: 'other', spellTargets: 'single' }),
      ],
      languages: ['Common', 'Goblin'],
      notes: [
        '2024 rules. D&D Beyond sheet (id 142037960), updated 2026-12-05: Bard 7 (College of Lore), HP 52, AC 15, 7d8, proficiency +3. Initiative +3. Passive Perception 13, Insight 13, Investigation 16. 106 gp. Light armor, simple weapons. Saves: DEX +6 and CHA +6 proficient; STR -1, CON +2, INT +0, WIS +0. Languages Common, Goblin. Tools: clarinet, fiddle, pan flute, thieves\' tools.',
        'Phobias: genuinely afraid and paranoid of the Tarrasque and rust monsters. Treats both as real threats that could be anywhere. The party thinks it is a bit; he does not. Do not invent that either is present unless the scene says so.',
        'Slots: 4 first, 3 second, 3 third, 1 fourth. Prepared: Healing Word, Command, Tasha\'s Hideous Laughter, Identify, Blindness/Deafness, See Invisibility, Mass Healing Word, Leomund\'s Tiny Hut, Hypnotic Pattern, Polymorph, Dimension Door (11), plus always-prepared Dissonant Whispers, Misty Step, Faerie Fire, Enlarge/Reduce, Revivify, Spirit Guardians. Dropped vs the level 5 list: Bane, Silence, Crown of Madness. Dispel Magic and Lesser Restoration are not on the sheet.',
        '',
        'TABLE-KNOWN WITCHLIGHT (do not invent unpublished spoilers):',
        'Wild Beyond the Witchlight / Prismeer. DM Geoe. Player characters: Puck Pinewhistle (wild magic sorcerer fairy), Brawn O\'Neil/O\'Neal (dwarven monk; has the Crown of Remembrance), Vadania Amakiir (elven ranger; Vandan / Van Damme). Bo is an NPC: Zybilna\'s warlock and their mentor; he sent them to find Witch and Light, then they later found him as a toad (toad-cauldron era, enlarge, dragon breath at Granny). Do not invent mentor charms unless the sheet lists them.',
        'Carnival: Ellywick Tumblestrum, gnome bard, arranged the party tickets. Mr. Witch and Mr. Light run it. Quest: find out why they are on edge. Quest: someone stole a locket from someone at the carnival (do not assume it is the cracked mirror-shard locket). Star is a displacer-beast cub; quest to bring him back to Dirlagraun at the carnival. Star is not Dirlagraun. Mysterious watchers at the carnival were never identified; do not invent who they were.',
        'Midnight Carnival recap (table notes): Dirlagraun (the Misplacer Beast) is a fairy-type displacer beast on lost-and-found duty; liked the party and became an ally. Swan boatwoman on the lazy river asked "What is Joy?"; party brushed it off and she dumped them in the water. Witch and Light were reluctant to help. Burly, a quiet bugbear stagehand, told Blingus they needed Mr. Witch\'s watch; it controls the carnival\'s travel between worlds. Puck was named Witchlight Monarch. While he held the spotlight, Blingus pickpocketed the watch. They entrusted it to Dirlagraun and used it as leverage to negotiate passage to Prismeer. The portal is behind them; they have crossed. Do not invent whether the watch was given back.',
        'Hall of Illusions: Witch and Light\'s reflections showed gloomy shadar-kai children; the party\'s youthful reflections followed, then the mirrors showed true age. The rhyme to step through: Hither, thither, here and there; wander yonder, show me where. Witch: Mind the Rule of Three: future, present, past. Light: Find the alicorn and free the dormant queen at last. Eight motes of pale light in the mist. The alicorn is Elidon\'s stolen horn. Do not invent more Hall rooms or that the shore attacker\'s horn is real.',
        'Opening rumors (as heard): Brawn hears Zybilna (Zilbana / Fairy Godmother) is frozen in time. Blingus hears three hags formed a coven. Vadania hears Bavlorna (Babiatha) lair is a rambling cottage on stilts in the swamp; Skabatha (Zabatha) lair is a hollowed tree in a forest; Endelyn (Indulin) lair is a mountain-top theater. Puck hears hag names Skabatha Nightshade and Endelyn Moongrave (scabatha / indilun); splinter realms are Hither, Thither, and Yon; each hag is convinced her sisters are plotting against her.',
        'Eight unicorn names (collected): Fortune, Bold, Fall, Pride, Stone, Moss, Stitch, Nine.',
        'Hither: Sir Talavar the fairy dragon in a cage; snakes; Glim the goblin pizza-dude / Sir Whats-his-face; Walking Inn druid wants Zybilna back, spits at Bavlorna; mud muffins; drowned will-o-wisps; Clapperclaw the pincer-clawed scarecrow, best guide in Hither, hangs around Downfall and knows the way to Thither (Granny Nightshade); a woman told the party they need that Downfall scarecrow to reach Thither but she could not remember his name (do not invent who she is); bullywug Stinky Court; note "Spittlespew"; Wittershin\'s = run in place counter-clockwise.',
        'Thither: Loomlurch is a giant hollowed-out tree deep in the Thither forest, Skabatha\'s lair. Granny Nightshade (Skabatha) defeated, incinerated in her oven (Mishka the chained 9-year-old supervised; a fire elemental powered the oven and was freed after). Key in her back showed mood. Puck intimidated a ragdoll by threatening Granny\'s unconscious head; a halfling and a bugbear were freed; Blingus forgot their names. Pig-mask Carnival girl found in a moth cocoon. Elkhorn of Valor\'s Call was freed; his company came to fight the hag sisters and was captured and scattered. Children making nightmare toys; Will of the Feywild / Getaway Gang / Little Oak; Skabatha wanted poster: "This little troublemaker belongs to me. Bring him home alive and unharmed, and you\'ll win the heart of one you love."; marching-band near-wipe; mimic chairs; Scorching Ray hit Vadania; Bo turned from toad after cauldron food. Circular room in the heart of Loomlurch displays Skabatha\'s portrait beside her three sisters: Bavlorna, Endelyn, and Tasha. Skabatha quirk: she forgets the first creature she sees when she wakes; her memory of it returns each night when she sleeps; a creature forgotten this way is invisible to her. Do not invent that the party used this, or that it still applies now that she is dead.',
        'Loomlurch leftovers (unresolved; do not invent answers): jar of moths in Granny\'s bedroom; rocking cradle contents; hinged sealed attic (Granny\'s hand did not open it); mirror trigger word (same kind as Bavlorna\'s; known to exist; never recovered; study books turned to dust in the Bag of Holding). Dollhouse password RumpleClump. Beetle from Granny\'s ashes said Endelyn\'s eclipse rule. Three redcaps outside the kitchen: party took zero; Brawn tanked. Cotton Eye Joe got stuck in everyone\'s head.',
        'Realms: Hither, Thither, and Yon were once one kingdom. A catastrophe sundered them. The ruined causeway in Hither was once in good repair.',
        'Coven: Bavlorna Blightstraw (Hither) still alive, party still needs her yarn. Skabatha defeated. Endelyn Moongrave (Yon) can only be killed during an eclipse; a symbolic eclipse or a drawing of one counts; Lamorna did not confirm further specifics. Tasha is the fourth, adopted sister of Baba Yaga, seen in Loomlurch portraits; believed to be Zybilna. Zybilna is an archfey imprisoned in time at the Palace of Heart\'s Desire. The stolen unicorn horn is the mechanism; recovering Elidon\'s horn is believed to free her.',
        'Session 3: Will of the Feywild (Beyoncé / Foxy Cleopatra look) needs bog oil for Squirt the Oilcan and sent the party to the unicorn lake. Four-person unicorn costume is required to pass the mist (unicorns only). Canonical formation: Puck head, Blingus neck, Brawn front, Vadania rear. Brawn took the rear first; Vadania declined, then later took the rear for the mist crossing. Insult shambling mound of flowers split into a flower swarm; Puck Careful Fireball. Same green dragon from the jack-in-the-box fled after a poison breath. Lamorna ("Lady of the Lake") on the island; mate Elidon; his stolen horn is the key to freeing Zybilna. Jabberwock prowls the palace and forest; lake mist keeps it off. Amadore the dandelion in Yon may guide to the palace. Palace 2nd-floor library holds Zybilna\'s most valuable tomes; do not invent other rooms. Cloaked figure wearing a horn (real or not, unknown) attacked Lamorna and was KO\'d; Blood-Slick Token found; identity and motive unknown. Hag Eye is in the Bag of Holding; destroying it hurts the remaining coven (extent unknown).',
        'Now (lake shore): decide what to do with the unconscious attacker; figure the token; travel to Yon for Amadore; recover Elidon\'s horn; reach the Palace; later Bavlorna and Endelyn. Blingus wanted to bathe (lake removes curses; he is curse-paranoid). Pixies from the whistle watched the swim for sharks. Do not invent the attacker\'s name or that the horn is real.',
        'Crown of Remembrance (Geoe, Brawn attuned): rare wondrous, attunement. Holly boughs, amber stone. +1 AC and saves. 1/day Action: name Declan (CON), Owen (DEX), or Tristan (WIS); three allies within twenty feet get Advantage on that next save before the start of Brawn\'s next turn.',
        'Riddle of Fortitude (Declan): Stand at his altar, remember my friend. He never faltered ere his end. In memory of Declan\'s name, we shall play a riddle game. What cannot be thrown when opened, what only may land when closed? What should not be given easily, and often strikes the nose?',
        'Riddle of Will (Tristan): Stand at his altar, remember my friend. The cosmos themselves were his to amend. In memory of Tristan\'s name, we shall play a riddle game. When silence breaks, when power calls, what carries your command? What tool or weapon can you wield with nothing in your hand?',
        'Riddle of Reflex (Owen): Stand at his altar, remember my friend. He was someone on whom you could always depend. In memory of Owen\'s name, we shall play a riddle game. What can you get with a knife in the back? A covert assault or a silent attack? What comes with an enemy sworn you have killed? Sweet retribution and blood oath fulfilled?',
        'Blingus backstory (his telling): never fit the High Forest fairies; wanderlust louder than a maybe-family; found purpose under Bo, the NPC who assembled this party, a warlock bound to Zybilna who went silent over a year. Motto: the world\'s a big place, and big problems don\'t solve themselves.',
      ].join('\n'),
    };
  }

  function emptyAbilities() {
    return { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  }

  function emptyCombat(speed) {
    return {
      proficiency: 3,
      ac: 10,
      hpCurrent: 0,
      hpMax: 0,
      hitDice: '',
      speed: speed || '',
    };
  }

  function stubCharacter(id, identity, extras) {
    extras = extras || {};
    return {
      version: 4,
      characterId: id,
      identity: identity,
      abilities: extras.abilities || emptyAbilities(),
      combat: extras.combat || emptyCombat(extras.speed),
      skills: extras.skills || [],
      features: extras.features || [],
      armor: extras.armor || [],
      weapons: extras.weapons || [],
      gear: extras.gear || [],
      spells: extras.spells || [],
      languages: extras.languages || [],
      notes: extras.notes || '',
    };
  }

  function placeholderNotes(lines) {
    return [
      'PLACEHOLDER SHEET. Typical level-5 class array so Outcomes, Attacks, Spells, and Claude have a kit. Confirm scores, HP, AC, DC, bonuses, prepared/known list, and subclass at the table. These numbers are not a D&D Beyond export.',
      '',
    ].concat(lines).join('\n');
  }

  function sheetNotes(lines) {
    return [
      'Imported from D&D Beyond sheet (2026-12-05), level 7. Numbers, spells, and gear below follow that sheet; table-known notes follow.',
      '',
    ].concat(lines).join('\n');
  }

  function defaultVadania() {
    return stubCharacter('vadania', {
      name: 'Vadania Amakiir',
      aka: 'Van Damme',
      level: 7,
      className: 'Ranger (Hunter)',
      race: 'Elf',
      alignment: 'Neutral',
      background: 'Farmer',
    }, {
      languages: ['Common', 'Dwarvish', 'Elvish', 'Giant'],
      abilities: { str: 12, dex: 19, con: 13, int: 10, wis: 16, cha: 8 },
      combat: {
        proficiency: 3,
        ac: 16,
        hpCurrent: 49,
        hpMax: 49,
        hitDice: '7d10',
        speed: '45 ft. (Walking), 45 ft. (Climbing), 45 ft. (Swimming)',
      },
      skills: [
        item('Acrobatics', { notes: '+4', bonus: 4 }),
        item('Animal Handling', { notes: 'proficient +6', bonus: 6 }),
        item('Arcana', { notes: '+0', bonus: 0 }),
        item('Athletics', { notes: 'proficient +4', bonus: 4 }),
        item('Deception', { notes: '-1', bonus: -1 }),
        item('History', { notes: '+0', bonus: 0 }),
        item('Insight', { notes: '+5', bonus: 5 }),
        item('Intimidation', { notes: '-1', bonus: -1 }),
        item('Investigation', { notes: '+0', bonus: 0 }),
        item('Medicine', { notes: '+3', bonus: 3 }),
        item('Nature', { notes: 'proficient +3', bonus: 3 }),
        item('Perception', { notes: 'Expertise +9', bonus: 9 }),
        item('Performance', { notes: '-1', bonus: -1 }),
        item('Persuasion', { notes: '-1', bonus: -1 }),
        item('Religion', { notes: '+0', bonus: 0 }),
        item('Sleight of Hand', { notes: '+4', bonus: 4 }),
        item('Stealth', { notes: 'proficient +7', bonus: 7 }),
        item('Survival', { notes: 'proficient +6', bonus: 6 }),
      ],
      features: [
        item('Core Ranger Traits', { notes: 'Ranger 7 (2024 rules), Hunter subclass. WIS casting. Proficiencies: light and medium armor, shields; simple and martial weapons. Tool: carpenter\'s tools. Proficient saves STR and DEX.' }),
        item('Spellcasting', { notes: 'WIS; DC 14, spell attack +6. Slots: 4 first, 3 second. Prepared on the sheet: Cure Wounds, Ensnaring Strike, Entangle, Jump, Silence, Find Traps, Tortoise Shell. Hunter\'s Mark is always prepared (Favored Enemy). Elven Lineage adds Druidcraft, Longstrider 1/LR, and Pass without Trace 1/LR.', magicUse: true }),
        item('Favored Enemy', { notes: 'Hunter\'s Mark is always prepared. You can cast it without a spell slot 3 times per Long Rest (Bonus Action).', magicUse: true }),
        item('Hunter\'s Mark', { notes: 'Always prepared. 3/Long Rest free (or use a slot). Bonus Action, 90 ft, Concentration up to 1 hour. Bonus damage vs the marked creature (see the spell).', magicUse: true }),
        item('Weapon Mastery', { notes: 'Longbow (Slow): on a damaging hit, reduce the target\'s Speed by 10 ft until the start of your next turn (does not stack past 10 ft). Shortsword (Vex): on a damaging hit, Advantage on your next attack roll against that creature before the end of your next turn.' }),
        item('Deft Explorer', { notes: 'Expertise in Perception. You also know two extra languages (sheet languages: Common, Dwarvish, Elvish, Giant).' }),
        item('Fighting Style', { notes: 'Archery: +2 bonus to attack rolls with Ranged weapons (already in the longbow +10). You can replace the option after a Short or Long Rest.' }),
        item('Ranger Subclass', { notes: 'Hunter.' }),
        item('Hunter\'s Lore', { notes: 'When a creature is marked by your Hunter\'s Mark, you know whether it has Immunities, Resistances, or Vulnerabilities, and what they are.' }),
        item('Hunter\'s Prey', { notes: 'Horde Breaker (can replace after a Short or Long Rest). Once per turn, when you attack with a weapon, you can make another attack with the same weapon against a different creature within 5 ft that is within the weapon\'s range and that you have not attacked this turn.' }),
        item('Extra Attack', { notes: 'You can attack twice whenever you take the Attack action.' }),
        item('Roving', { notes: 'Level 6. Speed +10 ft while you are not wearing Heavy armor; you also have a Climb and Swim speed equal to your speed (45 ft).' }),
        item('Defensive Tactics', { notes: 'Multiattack Defense (can replace after a Short or Long Rest). When a creature hits you with an attack, that creature has Disadvantage on all other attacks against you this turn.' }),
        item('Sharpshooter', { notes: 'DEX +1 (included in DEX 19). Your ranged weapon attacks ignore Half and Three-Quarters Cover. Being within 5 ft of an enemy does not impose Disadvantage on your ranged weapon attacks. Attacking at long range does not impose Disadvantage on your ranged weapon attacks.' }),
        item('Tough', { notes: 'HP maximum +14 on the sheet (included in HP 49); +2 HP per level thereafter.' }),
        item('Darkvision', { notes: '60 ft.' }),
        item('Elven Lineage', { notes: 'Wood Elf. Walking speed 35 ft before Roving. Lineage spells (WIS): Druidcraft; Longstrider 1/LR; Pass without Trace 1/LR.', magicUse: true }),
        item('Fey Ancestry', { notes: 'Advantage on saves to avoid or end the Charmed condition. Magic cannot put you to sleep (Immunity: Magical Sleep).' }),
        item('Keen Senses', { notes: 'Proficiency in Insight, Perception, or Survival (sheet: Perception is Expertise, Survival is proficient; Insight is not marked proficient).' }),
        item('Trance', { notes: 'You do not need to sleep. You can finish a Long Rest in 4 hours of trancelike meditation and stay conscious.' }),
        item('Farmer Ability Score Improvements', { notes: 'Farmer background. The sheet takes the +2 / +1 increase.' }),
        item('Saving Throws', { notes: 'Proficient: STR +4, DEX +7. Others: CON +1, INT +0, WIS +3, CHA -1. Initiative +4. Passive Perception 19, Insight 15, Investigation 10.' }),
      ],
      armor: [
        item('Studded Leather', { notes: 'AC 16 with DEX 19 (12 + 4). Replaces the Leather armor on the earlier sheet.' }),
      ],
      weapons: [
        item('Dragon\'s Breath Long Bow', { notes: '+10 to hit; 1d8+6 Piercing plus +1d6 Radiant; Martial, Ammunition, Heavy, Two-Handed, Slow, Range (150/600). Attuned. Attack includes Archery +2 and the weapon\'s +1. The +1 to damage from the weapon looks left out of the sheet\'s +6 (DEX +4 and Bracers of Archery +2), so check it against the table. Natural 20: creatures of her choice within 5 ft of the target take 5 radiant damage. This is the Dragon\'s Wrath Weapon (Stirring).', attackType: 'pierce', bonus: 10 }),
        item('Shortsword', { notes: '+7 to hit; 1d6+4 Piercing; Martial, Finesse, Light, Vex', attackType: 'pierce', bonus: 7 }),
        item('Unarmed Strike', { notes: '+4 to hit; 2 Bludgeoning', attackType: 'blunt', bonus: 4 }),
      ],
      gear: [
        item('Bracers of Archery', { notes: 'Attuned. +2 to damage rolls with a Longbow or Shortbow (already in the longbow 1d8+6). Also grants Longbow and Shortbow proficiency (she already has both).' }),
        item('Monical of Insight', { notes: 'Attuned. Listed on the sheet with no description. The name is probably Monocle of Insight. Insight is +5 (passive 15) with Wisdom 16, so this may be the source of the extra +2; Insight is not marked proficient.' }),
        item('Dragon\'s Breath Long Bow', { notes: 'Dragon\'s Wrath Weapon (Stirring): rare, requires attunement (attuned). A longbow for her. +1 to attack and damage rolls, plus an extra 1d6 radiant damage on a hit. On a natural 20, creatures of the wielder\'s choice within 5 ft of the target take 5 radiant damage. The Dec 5 D&D Beyond sheet calls it the Dragon\'s Breath Long Bow; the Discord post and the Feywild recap call it the Dragon\'s Wrath Longbow. Attack and damage numbers are under weapons.' }),
        item('ORDALASIAN MEDAL OF BRAVERY', { notes: 'Listed twice on the sheet (probably two entries of the same item, or two medals). No description on the sheet.' }),
        item('Longbow', { notes: 'A plain Longbow in the pack, separate from the attuned Dragon\'s Breath Long Bow.' }),
        item('Bo\'s feather', { notes: 'A gift from Bo, the party\'s mentor: a feather that never falls, no matter how high it is dropped. No mechanical effect is listed in the player summary.' }),
        item('Carpenter\'s Tools', { notes: 'Tool proficiency from the sheet (Farmer / ranger training).' }),
      ],
      spells: [
        item('Druidcraft', { notes: 'cantrip; Elven Lineage; 30 ft; V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Cure Wounds', { notes: '1st; Ranger; touch; V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Ensnaring Strike', { notes: '1st; Ranger; STR 14; self; Bonus Action; Concentration, 1 minute', spellKind: 'save', spellTargets: 'single' }),
        item('Entangle', { notes: '1st; Ranger; STR 14; 90 ft, 20 ft square; Concentration, 1 minute', spellKind: 'save', spellTargets: 'multi' }),
        item('Jump', { notes: '1st; Ranger; touch; Bonus Action; 1 minute', spellKind: 'other', spellTargets: 'single' }),
        item('Longstrider', { notes: '1st; Elven Lineage; touch; 1 hour; 1/LR free', spellKind: 'other', spellTargets: 'single' }),
        item('Hunter\'s Mark', { notes: '1st; Favored Enemy, always prepared; 90 ft; Bonus Action; Concentration, 1 hour; 3/LR free', spellKind: 'other', spellTargets: 'single' }),
        item('Silence', { notes: '2nd; Ranger; ritual; 120 ft, 20 ft sphere; Concentration, 10 minutes', spellKind: 'other', spellTargets: 'multi' }),
        item('Find Traps', { notes: '2nd; Ranger; 120 ft; V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Tortoise Shell', { notes: '2nd; Ranger; touch; Concentration, 1 minute; source DDBD (the sheet gives no further description)', spellKind: 'other', spellTargets: 'single' }),
        item('Pass without Trace', { notes: '2nd; Elven Lineage; self, 30 ft emanation; Concentration, 1 hour; 1/LR free', spellKind: 'other', spellTargets: 'multi' }),
      ],
      notes: sheetNotes([
        'Table-known: Vadania Amakiir, elven ranger. Nicknames: Vandan, Van Damme. The one who notices the door.',
        'Party of Blingus the Wayfarer (Witchlight / Prismeer). Bo is an NPC who brought the party together, not a PC. Do not invent unpublished module plot.',
        'Opening rumor she heard: Bavlorna (Babiatha) lair is a rambling cottage on stilts in the swamp; Skabatha (Zabatha) lair is a hollowed tree in a forest; Endelyn (Indulin) lair is a mountain-top theater.',
        'Thither: Scorching Ray hit Vadania at Loomlurch. Journal of Vandan: she writes that the ray felt aimed; trust scorched; she checks doors twice and the mimic proved her right. Someone slipped her a Sylvan note at the Stinky Court. Do not invent who cast the ray.',
        'Session 3: declined the unicorn-costume rear at first, then took it for the lake mist crossing. Fumbled in the flower-mound fight and redeemed it with the bow. Lamorna, Elidon\'s stolen horn, Amadore in Yon, unconscious cloaked attacker on the shore. Do not invent unpublished Witchlight.',
      ]),
    });
  }

  function defaultBruck() {
    return stubCharacter('bruck', {
      name: 'Bruck',
      aka: "Brawn O'Neil",
      level: 7,
      className: 'Monk (Warrior of the Open Hand)',
      race: 'Dwarf',
      alignment: 'Neutral Good',
      background: 'Haunted One',
    }, {
      languages: ['Abyssal', 'Common', 'Draconic', 'Dwarvish', 'Giant'],
      abilities: { str: 12, dex: 16, con: 14, int: 8, wis: 16, cha: 10 },
      combat: {
        proficiency: 3,
        ac: 18,
        hpCurrent: 59,
        hpMax: 59,
        hitDice: '7d8',
        speed: '45 ft. (Walking), 45 ft. (Climbing)',
      },
      skills: [
        item('Acrobatics', { notes: 'proficient +6', bonus: 6 }),
        item('Animal Handling', { notes: '+3', bonus: 3 }),
        item('Arcana', { notes: '-1', bonus: -1 }),
        item('Athletics', { notes: 'proficient +4', bonus: 4 }),
        item('Deception', { notes: '+0', bonus: 0 }),
        item('History', { notes: '-1', bonus: -1 }),
        item('Insight', { notes: '+3', bonus: 3 }),
        item('Intimidation', { notes: '+0', bonus: 0 }),
        item('Investigation', { notes: 'proficient +2', bonus: 2 }),
        item('Medicine', { notes: '+3', bonus: 3 }),
        item('Nature', { notes: '-1', bonus: -1 }),
        item('Perception', { notes: '+3', bonus: 3 }),
        item('Performance', { notes: '+0', bonus: 0 }),
        item('Persuasion', { notes: '+0', bonus: 0 }),
        item('Religion', { notes: 'proficient +2', bonus: 2 }),
        item('Sleight of Hand', { notes: '+3', bonus: 3 }),
        item('Stealth', { notes: '+3', bonus: 3 }),
        item('Survival', { notes: '+3', bonus: 3 }),
      ],
      features: [
        item('Core Monk Traits', { notes: 'Monk 7 (2024 rules), Warrior of the Open Hand. Proficient saves STR and DEX (CON from Resilient). Weapons: simple weapons, hand crossbow, scimitar, shortsword. Tool: brewer\'s supplies.' }),
        item('Martial Arts', { notes: 'Unarmed Strikes and Monk weapons use 1d8 and can use DEX; Bonus Action Unarmed Strike; grapple/shove can use DEX for the DC. Needs no armor or shield.' }),
        item('Unarmored Defense', { notes: 'No armor or shield: base AC 16 (10 + DEX 3 + WIS 3). Sheet AC 18 includes magic-item bonuses (Crown of Remembrance +1; the other +1 is not itemized on the sheet).' }),
        item('Monk’s Focus', { notes: '7 Focus Points, regained on a Short or Long Rest; save DC 14. Flurry of Blows (1 FP, two Unarmed Strikes as a Bonus Action), Patient Defense (Disengage; 1 FP adds Dodge), Step of the Wind (Dash; 1 FP adds Disengage and doubles jump).' }),
        item('Unarmored Movement', { notes: '+15 ft speed without armor or shield (30 base to 45).' }),
        item('Uncanny Metabolism', { notes: '1/Long Rest, when you roll Initiative: regain all Focus Points and 1d8+7 HP.' }),
        item('Deflect Attacks', { notes: 'Reaction when hit by an attack with Bludgeoning, Piercing, or Slashing damage: reduce damage by 1d10+10. If reduced to 0, spend 1 FP to redirect (target within 5 ft if melee, 60 ft if ranged): DEX save DC 14 or 2d8+3 damage.' }),
        item('Monk Subclass', { notes: 'Warrior of the Open Hand.' }),
        item('Open Hand Technique', { notes: 'When a Flurry of Blows strike hits: Addle (no Opportunity Attacks until its next turn), Push (STR save DC 14 or pushed 15 ft), or Topple (DEX save DC 14 or Prone).' }),
        item('Wholeness of Body', { notes: 'Level 6 Open Hand. 3/Long Rest (WIS mod): Bonus Action, regain 1d8+3 HP (Martial Arts die + WIS mod).' }),
        item('Slow Fall', { notes: 'Reaction: reduce falling damage by 35.' }),
        item('Extra Attack', { notes: 'Attack twice when you take the Attack action.' }),
        item('Stunning Strike', { notes: '1 FP when you hit with a Monk weapon or Unarmed Strike: CON save DC 14 or Stunned until the start of your next turn; on a success, speed halved and Advantage on the next attack against it. Once per turn.' }),
        item('Empowered Strikes', { notes: 'Level 6. Your Unarmed Strikes can deal Force damage or their normal damage type.' }),
        item('Evasion', { notes: 'Level 7. DEX saves for half damage: success = no damage, fail = half.' }),
        item('Speed', { notes: '45 ft walking, 45 ft climbing (Slippers of Spider Climbing).' }),
        item('Darkvision', { notes: '120 ft.' }),
        item('Dwarven Resilience', { notes: 'Resistance to Poison damage; Advantage on saves to avoid or end the Poisoned condition.' }),
        item('Dwarven Toughness', { notes: '+1 HP per level (included in HP 59).' }),
        item('Stonecunning', { notes: 'Bonus Action: Tremorsense 60 ft for 10 minutes while on or touching stone (3/Long Rest per sheet).' }),
        item('Ability Score Increases', { notes: 'Resilient (CON) plus an ability score improvement, per sheet.' }),
        item('Resilient', { notes: 'Proficiency in CON saves; +1 CON.' }),
        item('Saving Throws', { notes: 'Proficient: STR +6, DEX +8, CON +7. Others: INT +1, WIS +5, CHA +2 (sheet shows a +1 bonus on saves in Defenses; totals reflect +2 from magic items, probably Crown of Remembrance and one more, which the sheet does not itemize). Initiative +3. Passive Perception 13, Insight 13, Investigation 12.' }),
      ],
      armor: [
      ],
      weapons: [
        item('Dagger', { notes: '+6 to hit; 1d8+3 Piercing; Simple, Finesse, Light, Thrown, Nick, Range (20/60). Sheet shows six plain Daggers in gear.', attackType: 'pierce', bonus: 6 }),
        item('Dagger, +1', { notes: '+7 to hit; 1d8+4 Piercing; Simple, Finesse, Light, Thrown, Nick, Range (20/60)', attackType: 'pierce', bonus: 7 }),
        item('Spear', { notes: '+6 to hit; 1d8+3 Piercing; Simple, Thrown, Versatile, Sap, Range (20/60)', attackType: 'pierce', bonus: 6 }),
        item('Unarmed Strike', { notes: '+6 to hit; 1d8+3 Bludgeoning (Flurry of Blows: 1 FP, two of these as a Bonus Action)', attackType: 'blunt', bonus: 6 }),
        item('Unarmed Strike (Dex.)', { notes: '+6 to hit; 1d8+3 Bludgeoning', attackType: 'blunt', bonus: 6 }),
      ],
      gear: [
        item('Slippers of Spider Climbing', { notes: 'Attuned. Climb along vertical surfaces and ceilings with hands free; climbing speed equals walking speed (45 ft).' }),
        item('Potion of Advantage', { notes: '' }),
        item('Potion of Invisibility', { notes: '' }),
        item('Crown of Remembrance', { notes: 'Geoe Identify. Attuned. Rare wondrous, attunement. Woven holly boughs, amber stone front and center. +1 AC and saving throws while worn. Once per day, Action: say Declan, Owen, or Tristan. Three allies within twenty feet gain Advantage on the next matching save before the start of Brawn\'s next turn (Declan CON, Owen DEX, Tristan WIS).' }),
        item('Dragon Vessel (Stirring)', { notes: 'Rare, requires attunement (attuned). Once per dawn, use a Bonus Action and the command word to fill the empty vessel with one of: ale, olive oil, mead, Potion of Healing, Potion of Greater Healing, Potion of Climbing, or Potion of Fire Breath. A potion made this way loses its magic after 24 hours.' }),
        item('Fairy Dew', { notes: 'Listed twice on the sheet (x2). Sheet gives no description.' }),
        item('Dagger', { notes: 'x6 plain Daggers in the pack (sheet lists six separate entries).' }),
        item('Bedroll', { notes: '' }),
        item('Mess Kit', { notes: '' }),
        item('Rations (1 day)', { notes: 'x10' }),
        item('Rope, Hempen (50 feet)', { notes: '' }),
        item('Tinderbox', { notes: '' }),
        item('Torch', { notes: 'x10' }),
        item('Waterskin', { notes: '' }),
        item('iron key', { notes: '' }),
        item('Bo\'s runestone', { notes: 'A gift from Bo, the party\'s mentor: a smooth runestone that warms when danger is near. No mechanical effect is listed in the player summary.' }),
      ],
      spells: [
      ],
      notes: sheetNotes([
        'Table-known: Bruck, also called Brawn O\'Neil / O\'Neal, dwarven monk. No spell list. Crown of Remembrance is his.',
        'Party of Blingus the Wayfarer (Witchlight / Prismeer). Bo is an NPC who brought the party together, not a PC. Do not invent unpublished module plot.',
        'Opening rumor he heard: Zybilna (Zilbana / Fairy Godmother) is frozen in time.',
        'Crown of Remembrance is his. Sundial answers the table used: Revenge / Reflex, a Fist / Fortitude, Words / Will. Lived the grappling chairs at Granny and the marching-band near-wipe.',
        'Session 3: tanked three redcaps, party took zero. Front of the unicorn costume (Puck head, Blingus neck, Brawn front, Vadania rear; stuffed in the rear first, then moved when Vadania took it). Grappled and could not breathe vs the insult flower mound. After violence: "Oh well!" or "Did I do that?" Lamorna, Elidon\'s horn, Amadore, unconscious cloaked attacker on the shore. Do not invent unpublished Witchlight.',
      ]),
    });
  }

  function defaultPuck() {
    return stubCharacter('puck', {
      name: 'Puck Pinewhistle',
      aka: 'Puke',
      level: 7,
      className: 'Sorcerer (Wild Magic)',
      race: 'Fairy',
      alignment: 'Chaotic Good',
      background: 'Feylost',
    }, {
      languages: ['Common', 'Hadozee', 'Sylvan'],
      abilities: { str: 8, dex: 16, con: 14, int: 10, wis: 10, cha: 17 },
      combat: {
        proficiency: 3,
        ac: 14,
        hpCurrent: 44,
        hpMax: 44,
        hitDice: '7d6',
        speed: '30 ft. (Walking), 30 ft. (Flying)',
      },
      skills: [
        item('Acrobatics', { notes: '+3', bonus: 3 }),
        item('Animal Handling', { notes: '+0', bonus: 0 }),
        item('Arcana', { notes: 'proficient +3', bonus: 3 }),
        item('Athletics', { notes: '-1', bonus: -1 }),
        item('Deception', { notes: 'proficient +6', bonus: 6 }),
        item('History', { notes: '+0', bonus: 0 }),
        item('Insight', { notes: 'proficient +3', bonus: 3 }),
        item('Intimidation', { notes: '+3', bonus: 3 }),
        item('Investigation', { notes: '+0', bonus: 0 }),
        item('Medicine', { notes: '+0', bonus: 0 }),
        item('Nature', { notes: '+0', bonus: 0 }),
        item('Perception', { notes: '+0', bonus: 0 }),
        item('Performance', { notes: '+3', bonus: 3 }),
        item('Persuasion', { notes: '+3', bonus: 3 }),
        item('Religion', { notes: '+0', bonus: 0 }),
        item('Sleight of Hand', { notes: '+3', bonus: 3 }),
        item('Stealth', { notes: '+3', bonus: 3 }),
        item('Survival', { notes: 'proficient +3', bonus: 3 }),
      ],
      features: [
        item('Core Sorcerer Traits', { notes: 'Sorcerer 7 (2024 rules), Wild Magic Sorcery subclass. CHA casting; Arcane focus. Proficient saves CON and CHA.' }),
        item('Spellcasting', { notes: 'CHA; DC 14, spell attack +6. Slots: 4 first, 3 second, 3 third, 1 fourth. 11 Sorcerer spells prepared, 5 Sorcerer cantrips; Fairy Magic spells are extra.', magicUse: true }),
        item('Innate Sorcery', { notes: 'Bonus Action, 2/Long Rest, 1 minute: spell save DC +1 and Advantage on attack rolls of Sorcerer spells.', magicUse: true }),
        item('Font of Magic', { notes: '7 Sorcery Points (SP), regained on a Long Rest. Convert a slot to SP (no action) or create a slot as a Bonus Action: 2 SP = 1st, 3 SP = 2nd, 5 SP = 3rd, 6 SP = 4th.' }),
        item('Metamagic', { notes: 'Knows 2 options. Careful Spell: 1 SP, up to 3 creatures automatically succeed on the save and take no damage on a half-damage success. Twinned Spell: 1 SP, a spell that targets one creature (and can use a higher slot) targets a second.' }),
        item('Wild Magic Surge', { notes: 'Once per turn, roll 1d20 immediately after casting a Sorcerer spell with a spell slot. On a 20, roll on the Wild Magic Surge table. A spell from the table is too wild to be affected by Metamagic.' }),
        item('Tides of Chaos', { notes: 'Advantage on one D20 Test before you roll (1 / Long Rest per sheet). Regained when you finish a Long Rest. If you cast a Sorcerer spell with a slot first, you roll on the Wild Magic Surge table automatically and regain it.' }),
        item('Bend Luck', { notes: 'Level 6 Wild Magic. Reaction, 1 SP: after another creature you can see rolls a D20 Test, roll 1d4 and apply it as a bonus or penalty (your choice).' }),
        item('Sorcerous Restoration', { notes: 'Short Rest: regain up to 3 SP. Once per Long Rest.' }),
        item('Sorcery Incarnate', { notes: 'Level 7. If you have no Innate Sorcery uses left, spend 2 SP when you take the Bonus Action to activate it. While Innate Sorcery is active, you can use up to two Metamagic options on each spell.' }),
        item('Ability Score Increases', { notes: 'Spell Sniper feat (+1 INT, WIS, or CHA) and a +1/+1/+1 increase, per sheet.' }),
        item('Fairy Magic', { notes: 'Druidcraft; Faerie Fire 1/LR; Enlarge/Reduce 1/LR; CHA', magicUse: true }),
        item('Flight', { notes: 'Fly speed = walk speed (30 ft); Small fey; no fly in medium/heavy armor.' }),
        item('Spell Sniper', { notes: 'Bypass Cover: attack rolls for spells ignore Half and Three-Quarters Cover.' }),
        item('Carnival dash', { notes: '3 times this adventure (total, not per rest). Fly at twice your fly speed for 1 hour and +5 on Charisma checks. Table note from character notes; do not invent extra uses or a source item.' }),
        item('Saving Throws', { notes: 'Proficient: CON +6, CHA +7. Includes +1 to all saves (Cloak of Protection): STR +0, DEX +4, INT +1, WIS +1. Initiative +3. Passive Perception 10, Insight 13, Investigation 10.' }),
      ],
      armor: [
      ],
      weapons: [
        item('Sorcerous Burst', { notes: '+6 to hit; 2d8 Acid; 120 ft; V/S', attackType: 'magic', bonus: 6 }),
        item('Poison Spray', { notes: '+6 to hit; 2d12 Poison; 30 ft; V/S', attackType: 'magic', bonus: 6 }),
        item('Eldritch Staff (Quarterstaff, +1)', { notes: '+3 to hit; 1d6 Bludgeoning (1d8 two-handed, Versatile); Simple. Eldritch Staff, +1 included (proficiency +3, STR -1, staff +1; damage is STR -1 and staff +1, so no modifier). On a melee hit, spend up to 3 charges for +1d8 Lightning each. See gear for charges and Eldritch Escape.', attackType: 'blunt', bonus: 3 }),
        item('Unarmed Strike', { notes: '+2 to hit; 0 Bludgeoning', attackType: 'blunt', bonus: 2 }),
      ],
      gear: [
        item('Cloak of Protection', { notes: 'Attuned. +1 AC and +1 to saving throws (already in AC 14 and the save totals). Was on Brawn earlier.' }),
        item('Pearl of Power', { notes: 'Wondrous item, uncommon, requires attunement by a spellcaster (attuned). While the pearl is on your person, you can use an action to speak its command word and regain one expended spell slot. If the slot was 4th level or higher, the new slot is 3rd level. Once used, it cannot be used again until the next dawn.' }),
        item('Eldritch Staff', { notes: 'Staff, very rare, requires attunement (attuned; attunement 3 of 3 with Cloak of Protection and Pearl of Power). This staff can be wielded as a magic quarterstaff that grants a +1 bonus to attack and damage rolls made with it. Charges: 10. The staff has 10 charges and regains 1d6 + 4 expended charges daily at dawn. If you expend the last charge, roll a d20. On a 1, the staff is destroyed in an otherwise harmless burst of eldritch energy.\nEldritch Attack. When you hit with a melee attack using the staff, you can expend up to 3 of its charges. For each charge you expend, the target takes an extra 1d8 lightning damage.\nEldritch Escape. If you take damage while holding the staff, you can use your reaction to expend 3 of the staff\'s charges, whereupon you turn invisible and teleport yourself, along with any equipment you are wearing or carrying, up to 60 feet to an unoccupied space that you can see. You remain invisible until the start of your next turn or until you attack, cast a spell, or deal damage.\nSource: Geoe\'s Discord post (Dec 6, 2026). Chris confirmed Puck has it (Dec 7, 2026).' }),
        item('Bag of Holding', { notes: 'uncommon. 500 lb / 64 cu ft; bag itself 5 lb. Retrieving an item is a Utilize action. 10 minutes of air, split among creatures inside. Hag Eye is stashed in here. Do not put this inside another bag of holding (Astral rupture).' }),
        item('Blood-soaked Token', { notes: 'Listed twice on the sheet (probably two entries of the same item). Table identified as the Blood-Slick Token: Uncommon wondrous. Flat iron charm etched with tally marks. When you reduce a creature to 0 HP, gain Temporary HP equal to your proficiency bonus (Blingus +3). Once per turn. No attunement listed. Grows warm when violence pleases it. Table-found as the blood-soaked token after the cloaked assassin at Lamorna was KO\'d.' }),
        item('Clothes, Traveler\'s', { notes: '' }),
        item('Bagpipes', { notes: '' }),
        item('8 copper', { notes: '' }),
        item('Beetle Candy', { notes: 'x2' }),
        item('candy worms', { notes: 'x4' }),
        item('Jack in the Box', { notes: '' }),
        item('trinket - cookie cutter shaped like a unicorn', { notes: '' }),
        item('hour glass trinket / necklace thing with an eye', { notes: '' }),
        item('Bo\'s silver thimble', { notes: 'A gift from Bo, the party\'s mentor: a silver thimble that fills with dew each dawn. No mechanical effect is listed in the player summary.' }),
      ],
      spells: [
        item('Sorcerous Burst', { notes: 'Sorcerer; +6; 120 ft.; 1A; V/S', spellKind: 'attack', spellTargets: 'single' }),
        item('Dancing Lights', { notes: 'Sorcerer; 120 ft.; 1A; D: 1m, V/S/M', spellKind: 'other', spellTargets: 'single' }),
        item('Mind Sliver', { notes: 'Sorcerer; INT 14; 60 ft.; 1A; V', spellKind: 'save', spellTargets: 'single' }),
        item('Mage Hand', { notes: 'Sorcerer; 30 ft.; 1A; D: 1m, V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Poison Spray', { notes: 'Sorcerer; CON 14 / +6; 30 ft.; 1A; V/S', spellKind: 'attack', spellTargets: 'single' }),
        item('Druidcraft', { notes: 'Fairy Magic; 30 ft.; 1A; V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Shield', { notes: 'Sorcerer; Self; 1R; D: 1Rnd, V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Chromatic Orb', { notes: 'Sorcerer; +6; 90 ft.; 1A; V/S/M (50 gp gem)', spellKind: 'attack', spellTargets: 'single' }),
        item('Detect Magic', { notes: 'Sorcerer; ritual; Self/30 ft.; D: 10m, V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Faerie Fire', { notes: 'Fairy Magic; DEX 14; 60 ft./20 ft. Cube; 1A; 1/LR free, D: 1m, 20 ft. Cube, V', spellKind: 'save', spellTargets: 'multi' }),
        item('Blindness/Deafness', { notes: 'Sorcerer; CON 14; 120 ft.; 1A; D: 1m, V', spellKind: 'save', spellTargets: 'single' }),
        item('Hold Person', { notes: 'Sorcerer; WIS 14; 60 ft.; 1A; D: 1m, V/S/M', spellKind: 'save', spellTargets: 'single' }),
        item('Scorching Ray', { notes: 'Sorcerer; +6; 120 ft.; 1A; V/S', spellKind: 'attack', spellTargets: 'multi' }),
        item('Enlarge/Reduce', { notes: 'Fairy Magic; CON 14; 30 ft.; 1A; 1/LR free, D: 1m, V/S/M', spellKind: 'save', spellTargets: 'single' }),
        item('Fireball', { notes: 'Sorcerer; DEX 14; 150 ft./20 ft. Sphere; 1A; 20 ft. Sphere, V/S/M', spellKind: 'damage', spellTargets: 'multi' }),
        item('Haste', { notes: 'Sorcerer; 30 ft.; 1A; D: 1m, V/S/M', spellKind: 'other', spellTargets: 'single' }),
        item('Hypnotic Pattern', { notes: 'Sorcerer; WIS 14; 120 ft./30 ft. Cube; 1A; D: 1m, S/M', spellKind: 'save', spellTargets: 'multi' }),
        item('Greater Invisibility', { notes: 'Sorcerer; Touch; 1A; D: 1m, V/S', spellKind: 'other', spellTargets: 'single' }),
        item('Wall of Fire', { notes: 'Sorcerer; DEX 14; 120 ft.; 1A; D: 1m, V/S/M', spellKind: 'save', spellTargets: 'multi' }),
      ],
      notes: sheetNotes([
        'Table-known: Puck Pinewhistle, fairy Wild Magic sorcerer. Nickname: Puke. Fellow fairy and friend of Blingus. Not a Lore bard.',
        'Party of Blingus the Wayfarer (Witchlight / Prismeer). Bo is an NPC who brought the party together, not a PC. Do not invent unpublished module plot.',
        'Opening rumor he heard: hag names Skabatha Nightshade and Endelyn Moongrave (scabatha / indilun); splinter realms are Hither, Thither, and Yon; each hag is convinced her sisters are plotting against her.',
        'Carnival: named Witchlight Monarch. Blingus pickpocketed Witch\'s watch while Puck held the spotlight. Dirlagraun kept it. Do not invent whether the watch was given back.',
        'Flew up with Blingus to the deflated airship and Sir Talavar. Do not invent that he cast the Loomlurch Scorching Ray.',
        'Session 3: intimidated the ragdoll by threatening to keep hitting Granny\'s unconscious head; two youths freed. Careful Spell Fireball on the flower mound (party safe). Witch Bolt sendoff as the green dragon fled. Unicorn costume head. Hovered at 30 feet when the mound tried to pull him down. Do not invent unpublished Witchlight.',
        'OFF-SHEET / HISTORY: Gave the Amulet of Proof against Detection and Location to Endelyn Moongrave in December 2026, as part of negotiating her release peacefully. It is no longer in his gear.',
      ]),
    });
  }

  function defaultCharacter(characterId) {
    const id = knownCharacterId(characterId);
    if (id === 'vadania') return defaultVadania();
    if (id === 'bruck') return defaultBruck();
    if (id === 'puck') return defaultPuck();
    return defaultBlingus();
  }

  function knownCharacterId(id) {
    const key = String(id || '').toLowerCase();
    return CHARACTERS.some((c) => c.id === key) ? key : 'blingus';
  }

  function characterMeta(id) {
    const key = knownCharacterId(id);
    return CHARACTERS.find((c) => c.id === key) || CHARACTERS[0];
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function parseBonusFromNotes(notes) {
    const text = String(notes || '');
    const m = text.match(/(^|[^0-9dD])([+-]\d+)\b/);
    return m ? Number(m[2]) : null;
  }

  function normalizeItem(raw, extras) {
    if (!raw || typeof raw !== 'object') return item('Untitled', extras);
    const out = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid('i'),
      name: String(raw.name || 'Untitled').trim() || 'Untitled',
      notes: String(raw.notes || ''),
    };
    if (extras && extras.attackType) {
      out.attackType = ['slash', 'pierce', 'blunt', 'magic'].includes(raw.attackType)
        ? raw.attackType
        : extras.attackType;
    } else if (raw.attackType) {
      out.attackType = raw.attackType;
    }
    if (raw.magicUse != null) out.magicUse = Boolean(raw.magicUse);
    if (extras && extras.spellKind) {
      out.spellKind = resolveSpellKind(raw);
      out.spellTargets = resolveSpellTargets(raw);
    } else {
      if (raw.spellKind && SPELL_KINDS.includes(raw.spellKind)) {
        out.spellKind = raw.spellKind;
      }
      if (raw.spellTargets && SPELL_TARGET_SCOPES.includes(raw.spellTargets)) {
        out.spellTargets = raw.spellTargets;
      }
    }
    if (extras && extras.withBonus) {
      if (raw.bonus != null && raw.bonus !== '' && Number.isFinite(Number(raw.bonus))) {
        out.bonus = Number(raw.bonus);
      } else {
        out.bonus = parseBonusFromNotes(out.notes) || 0;
      }
    }
    return out;
  }

  function normalizeList(list, extras) {
    if (!Array.isArray(list)) return [];
    return list.map((row) => normalizeItem(row, extras));
  }

  const GEAR_NOTE_UPGRADES = {
    'Amulet of Proof against Detection and Location': {
      from: [
        '',
        'attuned',
        'uncommon, attuned. Hidden from Divination; cannot be targeted by those spells or seen through scrying sensors unless you allow it.',
      ],
      to: 'uncommon, attuned (1 of 3 slots). While worn, you cannot be targeted by Divination spells or seen through scrying sensors unless you allow it.',
    },
    'Bag of Holding': {
      from: [
        '',
        'extradimensional; 500 lb / 64 cu ft; bag itself 15 lb. Retrieving an item is an action. Hag Eye is stashed in here. Do not put this inside another bag of holding.',
      ],
      to: 'uncommon. 500 lb / 64 cu ft; bag itself 5 lb. Retrieving an item is a Utilize action. 10 minutes of air, split among creatures inside. Hag Eye is stashed in here. Do not put this inside another bag of holding (Astral rupture).',
    },
    'Witchlight Carnival cloth wings': {
      from: ['', 'Carnival costume wings. Showpiece only; fly speed is from being a fairy, not these.'],
      to: 'Identified: carnival guest wings. Nonmagical badge that you paid. Fly speed is from being a fairy, not these.',
    },
    'Woodland pixies whistle': {
      from: [
        '',
        'summon 3 pixies for 1 hour',
        'Identified: blow to summon 3 pixies for 1 hour.',
        'Identified: 3 pixies for 1 hour. 2024: activating a magic item is a Magic action unless Geoe said otherwise. Recharge, command, and whether they obey you are not in the Identify note. Ask before the blow.',
      ],
      to: 'Identified: reed whistle from Spiderlily, Cowslip, and Maypole. Magic action, once this adventure. Summons those three pixies for 1 hour; no Concentration; they fly away after. Friendly; they act on their own Initiative and help if asked. 2024 pixie: AC 15, 9 HP, fly 30, Magic Resistance; Faerie Dust +4 (Charm or Poison until their next turn); DC 12; at will Dancing Lights, Druidcraft, Invisibility (self); 1/day Detect Thoughts, Fly, Sleep.',
    },
    'Granny Nightshade\'s iron ring': {
      from: [
        '',
        'loot from Skabatha',
        'Taken off Skabatha at Loomlurch. No Identify writeup in the D&D Beyond export; add Geoe\'s table text if you have it.',
      ],
      to: 'Identified as Skabatha\'s Ring of Keys. Opens the Loomlurch locks she carried (kitchen, study, cells, and the rest of her ring). Not a combat item. The wind-up key in her back was a separate body-key and is gone with her.',
    },
    'Mirror of Flattering': {
      from: ['', 'Named carnival/prize mirror. No official item by this name and no Identify writeup in the export.'],
      to: 'Identified: carnival prize mirror. Magic action, 1/Long Rest: study your flattering reflection; Advantage on your next Charisma check within 10 minutes.',
    },
    'Conductor\'s baton': {
      from: [
        '',
        'Carnival/parade baton. No Identify writeup in the export; treat as a prop unless Geoe gave it a power.',
        'Identified: carnival parade baton. Counts as an instrument spell focus. No other power.',
      ],
      to: 'Identified, attunable (one of 3 slots). Attuned, Action: give another creature Advantage on all attack rolls until the start of its next turn. Or Action: that creature can use its Reaction to take an extra Attack action. Not attuned: if you cast a healing spell while wielding it, the recipient(s) also gain 1d4+1 Temporary HP.',
    },
    'Pass without trace seed': {
      from: [
        '',
        'limited uses',
        'Identified Jan 2026: 4 uses. Each seed casts Pass without Trace for 1 hour (+10 Stealth; cannot be tracked except by magic).',
        'Identified Jan 2026: 4 uses (confirm remaining). 2024 Pass without Trace: Action, Concentration up to 1 hour, 30-ft Emanation; you and chosen creatures get +10 Stealth and leave no tracks. Table did not say the seed skips Concentration; ask Geoe if you plant one.',
      ],
      to: 'Identified: 4 uses. Magic action, consume 1 seed: Pass without Trace for 1 hour, no Concentration. 30-ft Emanation; you and chosen creatures get +10 Stealth and leave no tracks.',
    },
    'Hag Eye': {
      from: [
        '',
        'can damage the hag coven; in a bag of holding',
        'Identified: coven focus. Damaging or destroying it can hurt the remaining hags. Kept in the bag of holding.',
        'Identified: coven focus. Damaging or destroying it can hurt the remaining hags. Kept in the bag of holding (Utilize action to retrieve). Whether a hag can peek through it while it is in the bag is a table call.',
      ],
      to: 'Identified: uncommon coven eye. AC 10, 1 HP. 3 charges, all back at dawn. While holding it, spend 1 charge to cast Darkvision (self) or See Invisibility. Remaining coven hags can take a Magic action to see through it (Concentration) if they are on the same plane; in the bag they see the bag\'s dark interior. Destroy it: each remaining coven hag takes 3d10 Psychic and is Blinded for 24 hours. Utilize action to retrieve from the bag.',
    },
    'Cracked mirror-shard locket': {
      from: [
        '',
        'disadvantage 1/long rest; appearance inversion',
        'Identified: 1/long rest, appearance inversion that imposes disadvantage.',
        'Identified: 1/long rest, appearance inversion that imposes disadvantage. Action, whose face, duration, and disadvantage on what are not in the note; ask Geoe before you click it.',
      ],
      to: 'Identified: Magic action, 1/Long Rest, touch yourself or a willing creature. Appearance inverts for 1 hour (or until you end it, no action). While inverted, that creature has Disadvantage on attack rolls and Charisma checks.',
    },
    'Button-eye charm': {
      from: [
        '',
        '+1 Perception; attunable',
        'Identified: attunable; +1 Perception.',
        'Identified: attunable; +1 Perception. If attuned, Perception is +4 / passive 14 (sheet +3 / 13 is the unattuned number). Amulet already uses one of three attunement slots.',
      ],
      to: 'Identified: uncommon, attunement. +1 to Perception checks and passive Perception while attuned (sheet +3 / 13 becomes +4 / 14). Amulet already uses one of three attunement slots.',
    },
    'Potion of Heroism': {
      from: [
        '',
        'x2',
        'x2, rare. Drink (bonus action in 2024): 10 temp HP for 1 hour and Bless for 1 hour, no concentration. Blue, bubbles like it is boiling.',
      ],
      to: 'x2, rare. Drink or administer (Bonus Action): 10 Temporary HP for 1 hour and Bless for 1 hour, no Concentration. Blue, bubbles like it is boiling.',
    },
    'Beetle candy from Thither': {
      from: ['', 'Thither snack. No magic listed on the export; flavor loot unless Geoe said otherwise.'],
      to: 'Identified: Thither snack. Nonmagical food. One piece is a snack, not a potion.',
    },
    'Wanted poster: Will of the Feywild': {
      from: [''],
      to: 'Skabatha\'s poster. "This little troublemaker belongs to me. Bring him home alive and unharmed, and you\'ll win the heart of one you love." Bring Will home alive and unharmed. Nonmagical paper; the promise is hers.',
    },
    'Crown of Remembrance (Brawn)': {
      from: [''],
      to: 'Geoe Identify. Brawn wears this; not Blingus\'s attunement. Rare wondrous, attunement. Woven holly boughs, amber stone front and center. +1 AC and saving throws while worn. Once per day, Action: say Declan, Owen, or Tristan. Three allies within twenty feet gain Advantage on the next matching save before the start of Brawn\'s next turn (Declan CON, Owen DEX, Tristan WIS).',
    },
    'Charm of Heroism': {
      from: [''],
      to: '1 use, then it vanishes. Action, no components: cast Heroism as a 1st-level spell. Duration 1 minute. Uses your spellcasting ability (Blingus: CHA). 2024 Heroism: Touch, Concentration, willing creature is immune to Frightened and gains Temporary HP equal to your spellcasting modifier (+3) at the start of each of its turns. Not the Potion of Heroism. Charm text does not waive Concentration; do not invent that it does.',
    },
    'Blood-Slick Token': {
      from: [''],
      to: 'Uncommon wondrous. Flat iron charm etched with tally marks. When you reduce a creature to 0 HP, gain Temporary HP equal to your proficiency bonus (Blingus +3). Once per turn. No attunement listed. Grows warm when violence pleases it. Table-found as the blood-soaked token after the cloaked assassin at Lamorna was KO\'d.',
    },
    'Story-Knot': {
      from: [''],
      to: 'Identified: common wondrous. Once, before a Performance or Persuasion check, untie the knot to gain Advantage on that check. After use, the silk unravels into sparkling threads and disappears. One use. No attunement.',
    },
  };

  function dropRetiredPuckGear(list) {
    // Dec 2026: Puck gave the Amulet of Proof to Endelyn as part of a peaceful Fey bargain. Do not re-add it.
    return (Array.isArray(list) ? list : []).filter((row) => {
      return !/^amulet of proof against detection and location$/i.test(String((row && row.name) || '').trim());
    });
  }

  function upgradeGearNotes(list) {
    const rows = Array.isArray(list) ? list.slice() : [];
    // 2026-12-05 sheet: Bag of Holding, the Wanted poster, Crown of Remembrance, Charm of Heroism,
    // and the Blood-Slick Token are no longer on Blingus's sheet (they live on Puck's and Brawn's). Do not re-add them.
    const haveStoryKnot = rows.some((r) => /story-knot|story knot/i.test(r.name || ''));
    if (!haveStoryKnot) {
      rows.push(item('Story-Knot', {
        notes: GEAR_NOTE_UPGRADES['Story-Knot'].to,
      }));
    }
    return rows.map((row) => {
      const spec = GEAR_NOTE_UPGRADES[row.name];
      if (!spec) return row;
      const old = String(row.notes || '').trim();
      if (spec.from.includes(old)) return Object.assign({}, row, { notes: spec.to });
      return row;
    });
  }

  function upgradeFeatures(list) {
    const rows = Array.isArray(list) ? list.slice() : [];
    const haveDash = rows.some((r) => /carnival dash/i.test(r.name || '') || /fly at twice/i.test(r.notes || ''));
    if (!haveDash) {
      const row = item('Carnival dash', {
        notes: '3 times this adventure (total, not per rest). Fly at twice your fly speed for 1 hour and +5 on Charisma checks. Table note from character notes; do not invent extra uses or a source item.',
      });
      const flightIdx = rows.findIndex((r) => /^flight$/i.test(r.name || ''));
      if (flightIdx >= 0) rows.splice(flightIdx + 1, 0, row);
      else rows.push(row);
    }
    return rows;
  }

  function splitCombinedEnlargeReduce(spells) {
    const list = Array.isArray(spells) ? spells : [];
    let combined = null;
    const kept = [];
    let hasEnlarge = false;
    let hasReduce = false;
    list.forEach((s) => {
      const name = String((s && s.name) || '').trim();
      if (/^enlarge\/reduce$/i.test(name)) {
        combined = s;
        return;
      }
      if (/^enlarge$/i.test(name)) hasEnlarge = true;
      if (/^reduce$/i.test(name)) hasReduce = true;
      kept.push(s);
    });
    if (!combined) return kept;
    const notes = combined.notes || '2nd; Fairy Magic; CON 14; 1/LR free';
    if (!hasEnlarge) kept.push(item('Enlarge', { notes: notes }));
    if (!hasReduce) kept.push(item('Reduce', { notes: notes }));
    return kept;
  }

  function stripRetiredNotes(text) {
    return String(text || '')
      .replace(/\s*Character notes: "Jamie, you beautiful bastard\." And Chris as well\. Do not invent who Jamie or Chris is\./g, '')
      .replace(/\s*Character note: "Jamie, you beautiful bastard\." Do not invent who Jamie is\./g, '')
      .replace(/\s*Player: Thindary\./g, '')
      .replace(/\s*Do not invent 4th-level spells or medium\/heavy armor flight\./g, '');
  }

  const PHOBIA_NOTE = 'Phobias: genuinely afraid and paranoid of the Tarrasque and rust monsters. Treats both as real threats that could be anywhere. The party thinks it is a bit; he does not. Do not invent that either is present unless the scene says so.';

  function ensurePhobiaNote(text) {
    const next = String(text || '');
    if (/\btarrasque\b/i.test(next) && /\brust monsters?\b/i.test(next)) return next;
    if (!next.trim()) return PHOBIA_NOTE;
    if (/^2024 rules\./m.test(next)) {
      return next.replace(/^(2024 rules\.[^\n]*)/m, '$1\n' + PHOBIA_NOTE);
    }
    return PHOBIA_NOTE + '\n' + next;
  }

  const SESSION3_BLINGUS_NOTE = [
    'Session 3 recap (table-known only): Hither/Thither/Yon were one kingdom; the Hither causeway was once whole. Elkhorn of Valor\'s Call. Mishka supervised Granny into the oven; a beetle from the ashes said Endelyn dies in a symbolic eclipse. Loomlurch leftovers: moth jar, rocking cradle, sealed attic, lost mirror-word (books dusted in the Bag). Will needs bog oil; unicorn costume to pass Lamorna\'s mist. Elidon\'s stolen horn is the lock on Zybilna. Amadore the dandelion in Yon. Unconscious cloaked attacker on the lake shore; Blood-Slick Token; do not invent his name or that the horn is real. Hag Eye stays in the Bag.',
  ].join(' ');

  const SESSION3_VADANIA_NOTE = 'Session 3: declined the unicorn-costume rear at first, then took it for the lake mist. Fumbled the flower-mound fight and redeemed it with the bow. Lamorna, Elidon\'s horn, Amadore, unconscious cloaked attacker on the shore.';

  const SESSION3_BRUCK_NOTE = 'Session 3: tanked three redcaps, party took zero. Front of the unicorn costume (Puck head, Blingus neck, Brawn front, Vadania rear; stuffed in the rear first, then moved when Vadania took it). Grappled by the insult flower mound. After violence: "Oh well!" or "Did I do that?"';

  const SESSION3_PUCK_NOTE = 'Session 3: intimidated the ragdoll by threatening Granny\'s unconscious head. Careful Fireball on the flower mound. Witch Bolt as the green dragon fled. Unicorn costume head.';

  function ensureNoteBeat(text, test, extra) {
    const next = String(text || '');
    if (test.test(next)) return next;
    if (!next.trim()) return extra;
    return next.replace(/\s*$/, '') + '\n' + extra;
  }

  function ensureSession3Notes(text, who) {
    let next = String(text || '');
    if (who === 'blingus') {
      next = ensureNoteBeat(next, /Mishka|Elkhorn of Valor/, SESSION3_BLINGUS_NOTE);
    } else if (who === 'vadania') {
      next = ensureNoteBeat(next, /unicorn-costume rear/, SESSION3_VADANIA_NOTE);
    } else if (who === 'bruck') {
      next = ensureNoteBeat(next, /unicorn.*costume|tanked three redcaps/, SESSION3_BRUCK_NOTE);
    } else if (who === 'puck') {
      next = ensureNoteBeat(next, /Careful Fireball|Careful Spell Fireball/, SESSION3_PUCK_NOTE);
    }
    return next;
  }

  function cloneKitItem(row) {
    return item(row.name, {
      notes: row.notes,
      attackType: row.attackType,
      magicUse: row.magicUse,
      bonus: row.bonus,
      spellKind: row.spellKind,
      spellTargets: row.spellTargets,
    });
  }

  function hydrateNamedList(current, fallback) {
    if (current && current.length) return current;
    return (fallback || []).map(cloneKitItem);
  }

  function mergeMissingByName(current, fallback) {
    if (!fallback || !fallback.length) return current || [];
    if (!current || !current.length) return fallback.map(cloneKitItem);
    const have = new Set(current.map((row) => normalizeName(row.name)));
    const extra = fallback.filter((row) => row.name && !have.has(normalizeName(row.name)));
    return current.concat(extra.map(cloneKitItem));
  }

  function mergeKitFields(current, fallback) {
    if (!fallback || !fallback.length) return current || [];
    if (!current || !current.length) return fallback.map(cloneKitItem);
    const byName = new Map(fallback.map((row) => [normalizeName(row.name), row]));
    const merged = current.map((row) => {
      const base = byName.get(normalizeName(row.name));
      if (!base) return row;
      return item(row.name, {
        notes: notesNeedKitRefresh(row.notes) ? (base.notes || row.notes) : (row.notes || base.notes),
        attackType: row.attackType || base.attackType,
        magicUse: row.magicUse != null ? row.magicUse : base.magicUse,
        bonus: row.bonus != null && row.bonus !== 0 ? row.bonus : base.bonus,
        spellKind: row.spellKind || base.spellKind,
        spellTargets: row.spellTargets || base.spellTargets,
      });
    });
    return mergeMissingByName(merged, fallback);
  }

  function abilitiesAreEmpty(ab) {
    if (!ab) return true;
    return ['str', 'dex', 'con', 'int', 'wis', 'cha'].every((k) => !Number(ab[k]));
  }

  function combatNeedsPlaceholder(combat) {
    return !combat || !Number(combat.hpMax);
  }

  function notesNeedKitRefresh(notes) {
    const text = String(notes || '');
    if (!text.trim()) return true;
    if (/Imported from D&D Beyond/.test(text)) return false;
    if (/PLACEHOLDER/.test(text) && /\+\d/.test(text)) return false;
    return /class skill|Ranger kit|Monk kit|confirm known|confirm prepared/.test(text)
      && !/\+\d/.test(text);
  }

  function kitNameBlob(raw) {
    return []
      .concat(raw && raw.spells)
      .concat(raw && raw.features)
      .concat(raw && raw.weapons)
      .concat(raw && raw.gear)
      .map((row) => String(row && row.name || '').toLowerCase())
      .join(' | ');
  }

  function isBlingusShaped(raw, cid) {
    if (!raw || typeof raw !== 'object' || cid === 'blingus') return false;
    const id = raw.identity || {};
    const name = String(id.name || '').toLowerCase();
    const aka = String(id.aka || '').toLowerCase();
    const cls = String(id.className || '').toLowerCase();
    if (/\bblingus\b/.test(name) || /\bblingus\b/.test(aka)) return true;
    const want = { vadania: 'ranger', bruck: 'monk', puck: 'sorcerer' }[cid];
    if (want && /\bbard\b/.test(cls) && !new RegExp('\\b' + want + '\\b').test(cls)) return true;
    const blob = kitNameBlob(raw);
    return /vicious mockery|cutting words|bardic inspiration|clarinet|witchlight carnival cloth wings/.test(blob);
  }

  function incomingCharacterId(raw) {
    if (!raw || typeof raw !== 'object') return '';
    const cid = String(raw.characterId || '').toLowerCase();
    if (CHARACTERS.some((c) => c.id === cid)) return cid;
    const name = String((raw.identity || {}).name || '').toLowerCase();
    if (/vadania|van damme|\bvandan\b/.test(name)) return 'vadania';
    if (/bruck|brawn/.test(name)) return 'bruck';
    if (/\bpuck\b|pinewhistle/.test(name)) return 'puck';
    if (/blingus/.test(name)) return 'blingus';
    return '';
  }

  function acceptsRemoteSheet(raw) {
    const cid = getActiveId();
    if (!raw || typeof raw !== 'object') return false;
    if (isBlingusShaped(raw, cid)) return false;
    const incoming = incomingCharacterId(raw);
    if (incoming && incoming !== cid) return false;
    return true;
  }

  function shouldRefreshNotes(notes) {
    const text = String(notes || '');
    if (!text.trim()) return true;
    if (/Imported from D&D Beyond/.test(text)) return false;
    if (/PLACEHOLDER SHEET/.test(text)) return false;
    if (/Zeros in scores/.test(text)) return true;
    if (/Do not invent combat stats/.test(text)) return true;
    return false;
  }

  function isImportedSheet(raw) {
    if (!raw || typeof raw !== 'object') return false;
    if (raw.importedSheet || raw.importedFromDdb) return true;
    return /Imported from D&D Beyond/.test(String(raw.notes || ''));
  }

  function spellPointsField(sp) {
    if (!sp || typeof sp !== 'object') return {};
    const used = {};
    if (sp.used && typeof sp.used === 'object') {
      Object.keys(sp.used).forEach((k) => {
        const n = Number(k);
        if (sp.used[k] && n >= 6 && n <= 9) used[n] = true;
      });
    }
    const lv = sp.level == null || sp.level === '' ? null : Math.floor(Number(sp.level));
    return {
      spellPoints: {
        enabled: Boolean(sp.enabled),
        level: lv && lv >= 1 && lv <= 20 ? lv : null,
        spent: Math.max(0, Math.floor(Number(sp.spent)) || 0),
        used,
      },
    };
  }

  function normalize(raw, characterId) {
    const cid = knownCharacterId(characterId || (raw && raw.characterId) || activeId);
    const base = defaultCharacter(cid);
    const isBlingus = cid === 'blingus';
    if (isBlingusShaped(raw, cid)) return base;
    if (!raw || typeof raw !== 'object') return base;
    const imported = isImportedSheet(raw);
    const id = raw.identity || {};
    const ab = raw.abilities || {};
    const combat = raw.combat || {};
    const features = normalizeList(raw.features);
    const gear = normalizeList(raw.gear);
    const spells = normalizeList(raw.spells, { spellKind: true });
    const notesRaw = raw.notes != null ? raw.notes : base.notes;
    const skills = normalizeList(raw.skills, { withBonus: true });
    const weapons = normalizeList(raw.weapons, { attackType: 'slash', withBonus: true });
    const usePlaceholderStats = !isBlingus && !imported && abilitiesAreEmpty(ab);
    const usePlaceholderCombat = !isBlingus && !imported && combatNeedsPlaceholder(combat);
    const useImportedLists = isBlingus || imported;
    return {
      version: isBlingus ? Math.max(3, Number(raw.version) || 0) : Math.max(4, Number(raw.version) || 0),
      characterId: cid,
      importedSheet: imported,
      identity: {
        name: String(id.name || base.identity.name),
        aka: String(id.aka || base.identity.aka),
        level: Number(id.level) || base.identity.level,
        className: String(id.className || base.identity.className),
        race: String(id.race || base.identity.race),
        alignment: String(id.alignment != null ? id.alignment : base.identity.alignment),
        background: String(id.background != null ? id.background : base.identity.background),
      },
      abilities: usePlaceholderStats ? Object.assign({}, base.abilities) : {
        str: Number(ab.str) || 0,
        dex: Number(ab.dex) || 0,
        con: Number(ab.con) || 0,
        int: Number(ab.int) || 0,
        wis: Number(ab.wis) || 0,
        cha: Number(ab.cha) || 0,
      },
      combat: usePlaceholderCombat ? Object.assign({}, base.combat) : {
        proficiency: Number(combat.proficiency) || 0,
        ac: Number(combat.ac) || 0,
        hpCurrent: Number(combat.hpCurrent) || 0,
        hpMax: Number(combat.hpMax) || 0,
        hitDice: String(combat.hitDice != null ? combat.hitDice : base.combat.hitDice),
        speed: String(combat.speed != null ? combat.speed : base.combat.speed),
      },
      skills: useImportedLists ? skills : normalizeList(mergeKitFields(skills, base.skills), { withBonus: true }),
      features: useImportedLists ? (isBlingus ? upgradeFeatures(features) : features) : mergeKitFields(features, base.features),
      armor: useImportedLists ? normalizeList(raw.armor) : mergeKitFields(normalizeList(raw.armor), base.armor),
      weapons: useImportedLists ? weapons : normalizeList(mergeKitFields(weapons, base.weapons), { attackType: 'slash', withBonus: true }),
      gear: (cid === 'puck' ? dropRetiredPuckGear : (x) => x)(useImportedLists ? (isBlingus ? upgradeGearNotes(gear) : gear) : mergeKitFields(gear, base.gear)),
      spells: useImportedLists
        ? (isBlingus ? splitCombinedEnlargeReduce(spells) : spells)
        : normalizeList(mergeKitFields(spells, base.spells), { spellKind: true }),
      languages: Array.isArray(raw.languages)
        ? raw.languages.map((l) => String(l || '').trim()).filter(Boolean)
        : base.languages.slice(),
      notes: isBlingus
        ? ensureSession3Notes(ensurePhobiaNote(stripRetiredNotes(notesRaw)), 'blingus')
        : (shouldRefreshNotes(notesRaw) ? base.notes : ensureSession3Notes(String(notesRaw || ''), cid)),
      ...spellPointsField(raw.spellPoints),
    };
  }

  function readStoredRoster() {
    try {
      const raw = localStorage.getItem(ROSTER_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function readLegacyBlingus() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function lockedCharacterId() {
    return window.BlingusSite?.lockedCharacterId?.() || null;
  }

  function loadActiveId() {
    const locked = lockedCharacterId();
    if (locked) return knownCharacterId(locked);
    try {
      return knownCharacterId(localStorage.getItem(ACTIVE_KEY));
    } catch (e) {
      return 'blingus';
    }
  }

  function load() {
    activeId = loadActiveId();
    const stored = readStoredRoster();
    CHARACTERS.forEach((c) => {
      if (stored[c.id]) roster[c.id] = stored[c.id];
    });
    if (!roster.blingus) {
      const legacy = readLegacyBlingus();
      if (legacy) roster.blingus = legacy;
    }
    const beforeNotes = roster[activeId] ? String(roster[activeId].notes || '') : '';
    let hydrated = false;
    CHARACTERS.forEach((c) => {
      const raw = roster[c.id];
      const rawVersion = raw ? Number(raw.version) : 0;
      roster[c.id] = normalize(raw, c.id);
      if (c.id !== 'blingus' && !isImportedSheet(raw) && (
        !raw
        || isBlingusShaped(raw, c.id)
        || rawVersion < 4
        || !(raw.skills || []).length
        || abilitiesAreEmpty(raw.abilities)
        || combatNeedsPlaceholder(raw.combat)
      )) hydrated = true;
    });
    sheet = roster[activeId];
    if (hydrated || (sheet && sheet.notes !== beforeNotes && beforeNotes)) persistNow();
    return sheet;
  }

  function get() {
    if (!sheet) load();
    return sheet;
  }

  const CLASS_KEYS = [
    'bard', 'sorcerer', 'wizard', 'warlock', 'cleric', 'druid',
    'paladin', 'ranger', 'monk', 'fighter', 'rogue', 'barbarian', 'artificer',
  ];
  const CASTER_KEYS = [
    'bard', 'sorcerer', 'wizard', 'warlock', 'cleric', 'druid',
    'paladin', 'ranger', 'artificer',
  ];
  const KIT_KEYS = ['ranger', 'monk', 'fighter', 'rogue', 'barbarian', 'paladin'];
  const PARTY_CLASS = {
    blingus: 'bard',
    vadania: 'ranger',
    bruck: 'monk',
    puck: 'sorcerer',
  };

  function classKeys(fromSheet) {
    const s = fromSheet || get();
    const id = s?.characterId || activeId;
    const forced = PARTY_CLASS[id];
    const cls = String(s?.identity?.className || '').toLowerCase();
    let found = CLASS_KEYS.filter((key) => new RegExp('\\b' + key + '\\b').test(cls));
    if (forced) {
      if (!found.includes(forced)) found = [forced, ...found];
      if (id !== 'blingus') found = found.filter((key) => key !== 'bard');
      if (!found.length) found = [forced];
    }
    return found.length ? found : (forced ? [forced] : ['generic']);
  }

  function hasClass(name, fromSheet) {
    return classKeys(fromSheet).includes(name);
  }

  function isCaster(fromSheet) {
    return classKeys(fromSheet).some((key) => CASTER_KEYS.includes(key));
  }

  function speakerName(fromSheet) {
    const id = (fromSheet || get())?.identity || {};
    return String(id.aka || id.name || 'Character').trim() || 'Character';
  }

  function namedNonBard(fromSheet) {
    const id = (fromSheet || get())?.characterId || activeId;
    return id === 'vadania' || id === 'bruck' || id === 'puck';
  }

  function hasKaraoke(fromSheet) {
    if (namedNonBard(fromSheet)) return false;
    return hasClass('bard', fromSheet);
  }

  function hasSongbook(fromSheet) {
    return !hasKaraoke(fromSheet);
  }

  function hasBardic(fromSheet) {
    if (namedNonBard(fromSheet)) return false;
    return hasClass('bard', fromSheet);
  }

  function classLinesKey(fromSheet) {
    if (hasClass('ranger', fromSheet)) return 'ranger';
    if (hasClass('monk', fromSheet)) return 'monk';
    if (hasClass('sorcerer', fromSheet)) return 'sorcerer';
    return '';
  }

  function classLinesLabel(fromSheet) {
    const key = classLinesKey(fromSheet);
    if (key === 'ranger') return 'Marks';
    if (key === 'monk') return 'Focus';
    if (key === 'sorcerer') return 'Surges';
    return 'Class';
  }

  function classLinesIcon(fromSheet) {
    const key = classLinesKey(fromSheet);
    if (key === 'ranger') return '🏹';
    if (key === 'monk') return '👊';
    if (key === 'sorcerer') return '🌀';
    return '✨';
  }

  function hasClassLines(fromSheet) {
    return Boolean(classLinesKey(fromSheet)) && !hasBardic(fromSheet);
  }

  function hasCastTab(fromSheet) {
    const s = fromSheet || get();
    const keys = classKeys(s);
    if (hasKaraoke(s) && keys.every((key) => key === 'bard')) return false;
    const fullCasters = ['sorcerer', 'wizard', 'warlock', 'cleric', 'druid'];
    if (keys.some((key) => fullCasters.includes(key))) return true;
    return Array.isArray(s.spells) && s.spells.length > 0;
  }

  function hasKitTab(fromSheet) {
    const s = fromSheet || get();
    if (classKeys(s).some((key) => KIT_KEYS.includes(key))) return true;
    if (hasKaraoke(s) && classKeys(s).every((key) => key === 'bard')) return false;
    return Array.isArray(s.weapons) && s.weapons.length > 0;
  }

  function visibleSections(fromSheet) {
    const s = fromSheet || get();
    const out = [];
    if (hasKaraoke(s)) out.push('spells');
    if (hasSongbook(s)) out.push('songs');
    if (hasBardic(s)) out.push('bardic');
    if (hasClassLines(s)) out.push('classLines');
    if (hasKitTab(s)) out.push('kit');
    if (hasCastTab(s)) out.push('cast');
    out.push('outcomes', 'character', 'soundboard');
    return out;
  }

  function defaultSection(fromSheet) {
    return visibleSections(fromSheet)[0] || 'outcomes';
  }

  function listHasName(list, needle) {
    const want = String(needle || '').toLowerCase();
    return (list || []).some((row) => String(row && row.name || '').toLowerCase().includes(want));
  }

  function allowsOutcomeMod(modId, fromSheet) {
    const s = fromSheet || get();
    const race = String(s?.identity?.race || '').toLowerCase();
    const id = s?.characterId || activeId;
    if ((modId === 'mockery' || modId === 'cuttingWords' || modId === 'introduction')
        && id && id !== 'blingus' && PARTY_CLASS[id]) {
      return false;
    }
    if (modId === 'mockery') {
      return hasClass('bard', s) || listHasName(s.spells, 'vicious mockery');
    }
    if (modId === 'cuttingWords') {
      return hasClass('bard', s) || listHasName(s.features, 'cutting words');
    }
    if (modId === 'introduction') return hasClass('bard', s);
    if (modId === 'paulHarvey' || modId === 'productPlacement'
        || modId === 'infomercial' || modId === 'wrongSoundtrack'
        || modId === 'pharmaAd' || modId === 'confessional'
        || modId === 'cliffhanger' || modId === 'standup'
        || modId === 'troyMcClure' || modId === 'showtime'
        || modId === 'closer') {
      return id === 'blingus' || hasClass('bard', s);
    }
    if (modId === 'inspiration' || modId === 'songOfRest' || modId === 'storytime') {
      return hasClass('bard', s);
    }
    if (modId === 'healBuff') {
      return hasCastTab(s) || hasKaraoke(s) || (Array.isArray(s.spells) && s.spells.length > 0);
    }
    if (modId === 'trailCall') return hasClass('ranger', s);
    if (modId === 'focus') return hasClass('monk', s);
    if (modId === 'surge') return hasClass('sorcerer', s);
    if (modId === 'feyGambit') return /\bfairy\b|\bfey\b/.test(race);
    if (modId === 'spell') {
      return hasCastTab(s) || hasKaraoke(s) || (Array.isArray(s.spells) && s.spells.length > 0);
    }
    return true;
  }

  function persistNow() {
    if (sheet) {
      sheet.characterId = activeId;
      roster[activeId] = sheet;
    }
    try {
      const payload = {};
      CHARACTERS.forEach((c) => {
        if (roster[c.id]) payload[c.id] = roster[c.id];
      });
      localStorage.setItem(ROSTER_KEY, JSON.stringify(payload));
      localStorage.setItem(ACTIVE_KEY, activeId);
      if (roster.blingus) localStorage.setItem(STORAGE_KEY, JSON.stringify(roster.blingus));
    } catch (e) {
      /* ignore */
    }
    try {
      window.dispatchEvent(new CustomEvent('blingus-character-change', {
        detail: { sheet: clone(sheet), characterId: activeId },
      }));
    } catch (e) {
      /* ignore */
    }
    renderAllSwitchers();
  }

  function save(next) {
    sheet = normalize(next || sheet);
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, SAVE_DEBOUNCE_MS);
    return sheet;
  }

  function saveImmediate(next) {
    if (saveTimer) clearTimeout(saveTimer);
    sheet = normalize(next || sheet);
    persistNow();
    return sheet;
  }

  function reset() {
    sheet = defaultCharacter(activeId);
    saveImmediate(sheet);
    return sheet;
  }

  function getActiveId() {
    if (!sheet) load();
    return activeId;
  }

  function getRoster() {
    get();
    const out = {};
    CHARACTERS.forEach((c) => {
      if (roster[c.id]) out[c.id] = clone(roster[c.id]);
    });
    return out;
  }

  function listCharacters() {
    return CHARACTERS.map((c) => Object.assign({}, c, { active: c.id === getActiveId() }));
  }

  function setActive(characterId) {
    const locked = lockedCharacterId();
    const next = knownCharacterId(locked || characterId);
    if (!sheet) load();
    if (next === activeId) return sheet;
    persistNow();
    activeId = next;
    sheet = normalize(roster[next], next);
    roster[next] = sheet;
    persistNow();
    if (renderHost) render(renderHost);
    return sheet;
  }

  function setFromData(data) {
    if (data && typeof data === 'object' && !data.spellPoints && sheet && sheet.spellPoints) {
      data = Object.assign({}, data, { spellPoints: sheet.spellPoints });
    }
    sheet = normalize(data, activeId);
    if (sheet) sheet.characterId = activeId;
    saveImmediate(sheet);
    if (renderHost) render(renderHost);
    return sheet;
  }

  function mergeImportedNotes(existing, imported, meta) {
    const keep = String(existing || '').trim();
    const add = String(imported || '').trim();
    const stamp = 'Imported from D&D Beyond' + (meta && meta.fileName ? ' (' + meta.fileName + ')' : '') + '.';
    const keepIsPlaceholder = /PLACEHOLDER SHEET/.test(keep);
    const preserve = !keepIsPlaceholder && /TABLE-KNOWN|Witchlight|Phobias:|Quirk:/.test(keep);
    if (preserve) {
      const bits = [keep];
      if (add && keep.indexOf(add.slice(0, 80)) === -1) bits.push(add);
      if (keep.indexOf('Imported from D&D Beyond') === -1) bits.push(stamp);
      return bits.join('\n\n');
    }
    if (add) return add + (add.indexOf('Imported from D&D Beyond') === -1 ? '\n\n' + stamp : '');
    return keep || stamp;
  }

  async function importDdbFile(file) {
    if (!file) return null;
    if (!window.DdbSheetImport || !window.DdbSheetImport.parseFile) {
      throw new Error('Importer is not loaded.');
    }
    const result = await window.DdbSheetImport.parseFile(file);
    if (window.DdbSheetImport.sheetLooksPopulated && !window.DdbSheetImport.sheetLooksPopulated(result.sheet)) {
      throw new Error(result.error || 'This PDF has no readable stats. D&D Beyond print PDFs are images. Export the character as JSON and import that instead.');
    }
    const guessed = window.DdbSheetImport.guessRosterId(result.sheet);
    if (guessed && guessed !== activeId && !lockedCharacterId()) setActive(guessed);
    const current = get();
    const next = Object.assign({}, result.sheet, { characterId: activeId, importedSheet: true });
    next.notes = mergeImportedNotes(current.notes, result.sheet.notes, result);
    setFromData(next);
    result.appliedTo = characterMeta(activeId).label;
    return result;
  }

  function abilityMod(score) {
    return Math.floor((Number(score) - 10) / 2);
  }

  function modLabel(score) {
    const m = abilityMod(score);
    return (m >= 0 ? '+' : '') + m;
  }

  function listLine(rows) {
    if (!rows || !rows.length) return '(none)';
    return rows.map((r) => {
      const notes = (r.notes || '').trim();
      return notes ? `${r.name} (${notes})` : r.name;
    }).join('; ');
  }

  function toPersonalityBlock() {
    const c = get();
    const a = c.abilities;
    const combat = c.combat;
    const id = c.identity;
    const speaker = id.name || characterMeta(activeId).label;
    const lines = [
      `ACTIVE SPEAKER: ${speaker}` + (id.aka ? ` (aka ${id.aka})` : '') + `. Write as this character, not as anyone else.`,
      `Name: ${id.name}` + (id.aka ? ` (aka ${id.aka})` : ''),
      `Level ${id.level} ${id.race} ${id.className}, ${id.alignment}, ${id.background}.`,
      `STATS: STR ${a.str} (${modLabel(a.str)}), DEX ${a.dex} (${modLabel(a.dex)}), CON ${a.con} (${modLabel(a.con)}), INT ${a.int} (${modLabel(a.int)}), WIS ${a.wis} (${modLabel(a.wis)}), CHA ${a.cha} (${modLabel(a.cha)}); proficiency +${combat.proficiency}; AC ${combat.ac}; HP ${combat.hpCurrent}/${combat.hpMax}; Hit Dice ${combat.hitDice}; Speed ${combat.speed}.`,
      `SKILLS: ${listLine(c.skills)}.`,
      `FEATURES / FEATS: ${listLine(c.features)}.`,
      `ARMOR: ${listLine(c.armor)}.`,
      `WEAPONS: ${listLine(c.weapons)}.`,
      `GEAR: ${listLine(c.gear)}.`,
      `SPELLS / MAGIC OPTIONS: ${listLine(c.spells)}.`,
      `LANGUAGES: ${(c.languages || []).join(', ') || '(none)'}.`,
    ];
    if ((c.notes || '').trim()) lines.push(`NOTES: ${c.notes.trim()}`);
    lines.push('Honor this CURRENT CHARACTER SHEET over any older mechanical stats elsewhere in the personality text.');
    if (activeId !== 'blingus') {
      lines.push('This is NOT Blingus. Do not use Blingus\'s name-amnesia, clarinet, cloth wings, or Lore bard kit unless this sheet lists them.');
    }
    return lines.join('\n');
  }

  function getRollBonus(kind, name) {
    const c = get();
    const list = kind === 'weapon' ? (c.weapons || []) : (c.skills || []);
    const hit = list.find((row) => namesEqual(row.name, name));
    const n = hit ? Number(hit.bonus) : 0;
    return Number.isFinite(n) ? n : 0;
  }

  function getWeapons() {
    return get().weapons.slice();
  }

  function getWeaponsForAttackType(attackType) {
    const type = String(attackType || '').toLowerCase();
    return get().weapons.filter((w) => (w.attackType || '').toLowerCase() === type);
  }

  function normalizeName(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  function namesEqual(a, b) {
    const left = normalizeName(a);
    const right = normalizeName(b);
    if (!left || !right) return false;
    return left === right || left.replace(/ /g, '') === right.replace(/ /g, '');
  }

  function findSheetItem(detail) {
    const needle = String(detail || '').trim();
    if (!needle) return null;
    const c = get();
    const pools = []
      .concat(c.weapons || [])
      .concat(c.spells || [])
      .concat(c.features || [])
      .concat(c.skills || [])
      .concat(c.armor || [])
      .concat(c.gear || []);
    return pools.find((row) => namesEqual(row.name, needle)) || null;
  }

  function matchDetail(detail) {
    const hit = findSheetItem(detail);
    if (!hit) return '';
    const notes = (hit.notes || '').trim();
    return notes ? `${hit.name} (${notes})` : hit.name;
  }

  /** Physics / family hint so Claude does not swap longbow for spear, bolt for arrow, etc. */
  function detailFamilyHint(detail, attackType) {
    const n = normalizeName(detail);
    if (!n) return '';
    if (/crossbow/.test(n)) {
      return 'Ranged CROSSBOW. Fires BOLTS, not arrows. Crank or lock, then shoot. Never a bow, spear, or melee thrust.';
    }
    if (/(^| )bow$|longbow|shortbow/.test(n)) {
      return 'Ranged BOW. Fires ARROWS. Nock, draw, loose. Never a spear, bolt, dagger, or melee thrust.';
    }
    if (/sling/.test(n)) {
      return 'Ranged SLING. Hurls bullets or stones. Not a bow and not a melee club swing.';
    }
    if (/dart/.test(n)) {
      return 'Thrown DART. Small ranged pierce. Not a bow or spear.';
    }
    if (/spear|javelin/.test(n)) {
      return 'SPEAR or JAVELIN. Melee thrust or thrown shaft. Haft and point. Not a bow.';
    }
    if (/trident|pike|glaive|halberd/.test(n)) {
      return 'POLEARM. Reach, thrust or sweep with a long haft. Not a bow or short blade.';
    }
    if (/dagger|sickle/.test(n)) {
      return 'SMALL BLADE. Stab or cut up close, or thrown if a dagger. Not a bow or spear.';
    }
    if (/rapier|shortsword|scimitar|longsword|greatsword/.test(n)) {
      return 'SWORD. Cut or thrust with a blade. Not a bow, spear, or hammer.';
    }
    if (/battleaxe|greataxe|handaxe|\baxe\b/.test(n)) {
      return 'AXE. Chopping blade. Not a bow or hammer.';
    }
    if (/hammer|maul|mace|club|flail|morningstar|war pick|quarterstaff/.test(n)) {
      return 'BLUNT or pick. Crush or punch. Not a bowshot or spear thrust.';
    }
    if (/whip/.test(n)) {
      return 'WHIP. Lash at reach. Not a bow or blade chop.';
    }
    if (/vicious mockery/.test(n)) return 'Cantrip: spoken psychic roast. No physical weapon.';
    if (/true strike/.test(n)) return 'Cantrip: radiant rider on a weapon attack he actually makes (dagger or shortbow unless Detail says otherwise). Not a standalone spear.';
    if (/thunderclap/.test(n)) return 'Cantrip: thunder burst around him. Not a weapon swing.';
    if (/starry wisp/.test(n)) return 'Cantrip: radiant ranged spark. Not a weapon.';
    if (/dissonant whispers/.test(n)) return '1st: psychic whisper that forces a flee. Not a weapon.';
    if (/thunderwave/.test(n)) return '1st: thunder cone shove. CON save; half on success. No spell attack roll.';
    if (/earth tremor/.test(n)) return '1st: ground shake, prone. Not a weapon.';
    if (/cloud of daggers/.test(n)) return '2nd: hovering magic daggers in a cube. No save. Not a held dagger stab.';
    if (/shatter/.test(n)) return '2nd: thunder burst. CON save; half on success. Not a weapon.';
    if (/fireball/.test(n)) return '3rd: fire burst. DEX save; half on success. No spell attack roll.';
    if (/heat metal/.test(n)) return '2nd: heat an enemy\'s metal gear. Not a weapon swing.';
    if (/phantasmal force/.test(n)) return '2nd: one-target illusion. Not a weapon.';
    if (/phantasmal killer/.test(n)) return 'Psychic fear-vision. Use this spell, not a weapon.';
    if (/synaptic static/.test(n)) return 'Psychic burst. Use this spell, not a weapon.';
    if (attackType === 'magic') {
      return `Spell: ${detail}. Use this spell's effect, not a weapon and not a different spell.`;
    }
    if (attackType === 'pierce' || attackType === 'slash' || attackType === 'blunt') {
      return `${detail}: use this exact weapon. Do not swap in a different ${attackType} weapon.`;
    }
    return '';
  }

  function detailBrief(detail, attackType) {
    const name = String(detail || '').trim();
    if (!name) return '';
    const hit = findSheetItem(name);
    const family = detailFamilyHint(name, attackType);
    const parts = [`Item in play: ${name}.`];
    if (hit) {
      const notes = (hit.notes || '').trim();
      parts.push(notes ? `On the standing sheet: ${hit.name} (${notes}).` : `On the standing sheet: ${hit.name}.`);
    } else {
      const keys = classKeys();
      let hint = 'Do not substitute a different kit item.';
      if (keys.includes('bard')) {
        hint = 'Do not substitute Dagger, Shortbow, Vicious Mockery, or any other kit item.';
      } else if (keys.includes('ranger')) {
        hint = 'Do not substitute Longbow, Shortsword, Hunter\'s Mark, or any other kit item.';
      } else if (keys.includes('monk')) {
        hint = 'Do not substitute Unarmed Strike, Quarterstaff, or any other kit item.';
      } else if (keys.includes('sorcerer')) {
        hint = 'Do not substitute Fire Bolt, Chaos Bolt, Fireball, or any other kit item.';
      }
      parts.push('Not on the standing sheet. Still use THIS exact item for every line. ' + hint);
    }
    if (family) parts.push(family);
    return parts.join(' ');
  }

  function getSpells() {
    return get().spells.slice();
  }

  function getSkillNames() {
    const fromSheet = (get().skills || []).map((row) => String(row && row.name || '').trim()).filter(Boolean);
    if (!fromSheet.length) {
      return [
        'Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Deception',
        'History', 'Insight', 'Intimidation', 'Investigation', 'Medicine',
        'Nature', 'Perception', 'Performance', 'Persuasion', 'Religion',
        'Sleight of Hand', 'Stealth', 'Survival', 'Thieves\' Tools',
      ];
    }
    const order = [
      'Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Deception',
      'History', 'Insight', 'Intimidation', 'Investigation', 'Medicine',
      'Nature', 'Perception', 'Performance', 'Persuasion', 'Religion',
      'Sleight of Hand', 'Stealth', 'Survival', 'Thieves\' Tools',
    ];
    const have = new Set(fromSheet.map((name) => name.toLowerCase()));
    const ordered = order.filter((name) => have.has(name.toLowerCase()));
    const extra = fromSheet.filter((name) => !order.some((known) => known.toLowerCase() === name.toLowerCase()));
    return ordered.concat(extra);
  }

  function getClassCombatOptions() {
    const empty = { slash: [], pierce: [], blunt: [], magic: [] };
    const id = getActiveId();
    if (id === 'vadania') {
      empty.pierce.push({ label: "Van Damme's marks", ids: ["Hunter's Mark", "Extra Attack"] });
      empty.slash.push({ label: "Van Damme's marks", ids: ["Hunter's Mark", "Extra Attack"] });
      empty.magic.push({ label: "Van Damme's marks", ids: ["Hunter's Mark"] });
      return empty;
    }
    if (id === 'bruck') {
      empty.blunt.push({
        label: "Brawn's focus",
        ids: ["Flurry of Blows", "Stunning Strike", "Patient Defense", "Step of the Wind", "Crown of Remembrance"],
      });
      return empty;
    }
    if (id === 'puck') {
      empty.magic.push({
        label: "Puke's surges",
        ids: ["Wild Magic Surge", "Tides of Chaos", "Innate Sorcery", "Fairy Magic"],
      });
      return empty;
    }
    return empty;
  }

  function getMagicOptions(options) {
    const kinds = options && options.kinds;
    const allow = Array.isArray(kinds) && kinds.length ? new Set(kinds) : null;
    const c = get();
    const spellRows = (c.spells || []).filter((s) => !allow || allow.has(resolveSpellKind(s)));
    const buckets = { attack: [], save: [], damage: [], other: [] };
    const seen = new Set();
    function addMagic(row) {
      const name = String(row && row.name || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      const kind = resolveSpellKind(row);
      if (allow && !allow.has(kind)) return;
      seen.add(key);
      buckets[kind].push(name);
    }
    spellRows.forEach(addMagic);
    (c.features || []).forEach((row) => {
      if (row && row.magicUse) addMagic(row);
    });
    const labels = {
      attack: 'Spell attacks',
      save: 'Saving throws',
      damage: 'Damage (no attack roll)',
      other: 'Other (heal / utility)',
    };
    return SPELL_KINDS
      .filter((k) => !allow || allow.has(k))
      .map((k) => ({ label: labels[k], ids: uniqueNames(buckets[k]) }))
      .filter((g) => g.ids.length);
  }

  function uniqueNames(names) {
    const seen = new Set();
    const out = [];
    names.forEach((n) => {
      const key = n.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(n);
    });
    return out;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function field(labelText, input) {
    const wrap = el('label', 'sheet-field');
    wrap.appendChild(el('span', 'sheet-field__label', labelText));
    wrap.appendChild(input);
    return wrap;
  }

  function numInput(value, onChange, attrs) {
    const input = el('input', 'sheet-input sheet-input--num');
    input.type = 'number';
    input.value = value;
    if (attrs) Object.keys(attrs).forEach((k) => input.setAttribute(k, attrs[k]));
    input.addEventListener('change', () => onChange(Number(input.value)));
    return input;
  }

  function textInput(value, onChange, placeholder) {
    const input = el('input', 'sheet-input');
    input.type = 'text';
    input.value = value || '';
    if (placeholder) input.placeholder = placeholder;
    input.addEventListener('change', () => onChange(input.value));
    input.addEventListener('input', () => {
      /* live-update stored value without full re-render */
    });
    return input;
  }

  function notesInput(value, placeholder) {
    const input = document.createElement('textarea');
    input.className = 'sheet-input sheet-input--notes';
    input.rows = 1;
    input.value = value || '';
    input.title = value || '';
    if (placeholder) input.placeholder = placeholder;
    input.addEventListener('input', () => {
      input.title = input.value;
    });
    return input;
  }

  function bindText(input, apply) {
    input.addEventListener('change', () => {
      apply(input.value);
      save(sheet);
    });
  }

  function renderListSection(container, title, key, options) {
    options = options || {};
    const section = el('section', 'sheet-card');
    const head = el('div', 'sheet-card__head');
    head.appendChild(el('h3', 'sheet-card__title', title));
    const addBtn = el('button', 'btn btn--ghost btn--compact', '+ Add');
    addBtn.type = 'button';
    addBtn.addEventListener('click', () => {
      const extras = {};
      if (options.attackType) extras.attackType = options.attackType;
      if (options.magicUse) extras.magicUse = true;
      if (options.showSpellKind) extras.spellKind = 'other';
      if (key === 'weapons' || key === 'skills') extras.bonus = 0;
      sheet[key].push(item(options.defaultName || 'New item', extras));
      saveImmediate(sheet);
      if (renderHost) render(renderHost);
    });
    head.appendChild(addBtn);
    section.appendChild(head);
    if (options.showSpellKind) {
      section.appendChild(el(
        'p',
        'sheet-empty',
        'Attack = spell attack roll. Save = they roll a save. Damage = harm with no attack roll (Fireball, Magic Missile); still gets fail / make / N/A because many of these are save-for-half. Other = heal / utility. Multi = several creatures; Mixed if some fail and some make it.'
      ));
    }

    const list = el('div', 'sheet-list');
    if (!sheet[key].length) {
      list.appendChild(el('p', 'sheet-empty', 'None yet. Add one.'));
    }
    sheet[key].forEach((row, index) => {
      const rowEl = el('div', 'sheet-row');
      const name = textInput(row.name, () => {});
      name.classList.add('sheet-input--name');
      bindText(name, (v) => { sheet[key][index].name = v.trim() || 'Untitled'; });
      const notes = notesInput(row.notes, 'Notes');
      bindText(notes, (v) => { sheet[key][index].notes = v; });
      if (key === 'skills' && window.SheetClips && window.SheetClips.enabled(activeId)) {
        const nameWrap = el('div', 'sheet-name');
        nameWrap.dataset.clipKind = 'skill';
        nameWrap.dataset.clipId = window.SheetClips.slug(row.name);
        nameWrap.dataset.clipLabel = row.name || 'skill';
        nameWrap.appendChild(name);
        rowEl.appendChild(nameWrap);
      } else {
        rowEl.appendChild(name);
      }

      if (options.showAttackType) {
        const type = el('select', 'sheet-input sheet-input--select');
        ['slash', 'pierce', 'blunt', 'magic'].forEach((t) => {
          const opt = el('option', null, t);
          opt.value = t;
          if ((row.attackType || 'slash') === t) opt.selected = true;
          type.appendChild(opt);
        });
        type.addEventListener('change', () => {
          sheet[key][index].attackType = type.value;
          save(sheet);
        });
        rowEl.appendChild(type);
      }

      if (options.showSpellKind) {
        const kind = el('select', 'sheet-input sheet-input--select');
        kind.title = 'Spell attack, save, damage with no attack roll, or other';
        SPELL_KINDS.forEach((t) => {
          const opt = el('option', null, SPELL_KIND_LABELS[t]);
          opt.value = t;
          if (resolveSpellKind(row) === t) opt.selected = true;
          kind.appendChild(opt);
        });
        kind.addEventListener('change', () => {
          sheet[key][index].spellKind = kind.value;
          save(sheet);
        });
        rowEl.appendChild(kind);
        const targets = el('select', 'sheet-input sheet-input--select');
        targets.title = 'One target, or more than one';
        SPELL_TARGET_SCOPES.forEach((t) => {
          const opt = el('option', null, SPELL_TARGET_LABELS[t]);
          opt.value = t;
          if (resolveSpellTargets(row) === t) opt.selected = true;
          targets.appendChild(opt);
        });
        targets.addEventListener('change', () => {
          sheet[key][index].spellTargets = targets.value;
          save(sheet);
        });
        rowEl.appendChild(targets);
      }

      if (key === 'weapons' || key === 'skills') {
        const bonus = document.createElement('input');
        bonus.type = 'number';
        bonus.className = 'sheet-input sheet-input--bonus';
        bonus.title = 'Roll modifier';
        bonus.placeholder = '+0';
        bonus.value = String(Number(row.bonus) || 0);
        bonus.addEventListener('input', () => {
          sheet[key][index].bonus = Number(bonus.value) || 0;
          save(sheet);
        });
        rowEl.appendChild(bonus);
      }

      if (options.showMagicUse) {
        const magicLabel = el('label', 'sheet-check');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(row.magicUse);
        cb.addEventListener('change', () => {
          sheet[key][index].magicUse = cb.checked;
          save(sheet);
        });
        magicLabel.appendChild(cb);
        magicLabel.appendChild(document.createTextNode(' Magic chip'));
        rowEl.appendChild(magicLabel);
      }

      rowEl.appendChild(notes);
      const del = el('button', 'btn btn--ghost btn--compact sheet-row__del', '×');
      del.type = 'button';
      del.title = 'Remove';
      del.addEventListener('click', () => {
        sheet[key].splice(index, 1);
        saveImmediate(sheet);
        if (renderHost) render(renderHost);
      });
      if (key === 'weapons' || key === 'skills') {
        const d20Btn = el('button', 'btn btn--ghost btn--compact sheet-row__d20', 'd20');
        d20Btn.type = 'button';
        d20Btn.title = 'Roll d20';
        const padHost = el('div', 'd20-pad-host');
        padHost.hidden = true;
        d20Btn.addEventListener('click', () => {
          const opening = padHost.hidden;
          padHost.hidden = !opening;
          if (opening && window.D20Roll) {
            window.D20Roll.renderPad(padHost, {
              kind: key === 'weapons' ? 'weapon' : 'skill',
              label: sheet[key][index].name,
              attackType: sheet[key][index].attackType || (key === 'weapons' ? 'slash' : ''),
              bonus: Number(sheet[key][index].bonus) || 0,
              onResolved: (payload) => {
                if (window.ActionWorkflow?.beginFromRoll) {
                  window.ActionWorkflow.beginFromRoll(payload);
                }
              },
            });
          }
        });
        rowEl.appendChild(d20Btn);
        rowEl.appendChild(del);
        const wrap = el('div', 'sheet-row-stack');
        wrap.appendChild(rowEl);
        wrap.appendChild(padHost);
        list.appendChild(wrap);
      } else {
        rowEl.appendChild(del);
        list.appendChild(rowEl);
      }
    });
    section.appendChild(list);
    container.appendChild(section);
  }

  function render(host) {
    if (!host) return;
    renderHost = host;
    get();
    host.innerHTML = '';

    const meta = characterMeta(activeId);
    const root = el('div', 'character-sheet');
    const locked = Boolean(lockedCharacterId());
    let switcher = null;
    if (!locked) {
      const cast = el('div', 'character-sheet__cast');
      cast.appendChild(el('span', 'character-switcher__label', 'Playing as'));
      switcher = el('div', 'character-switcher chips chips--pills');
      switcher.setAttribute('data-character-switcher', '1');
      cast.appendChild(switcher);
      root.appendChild(cast);
    }
    const toolbar = el('div', 'character-sheet__toolbar');
    toolbar.appendChild(el('h2', 'character-sheet__heading', meta.label));
    const hint = el('p', 'character-sheet__hint', locked
      ? 'Live sheet for Outcomes and Claude. Edits save automatically.'
      : 'Live sheet for Outcomes and Claude. Switch characters anytime. Edits save automatically.');
    const actions = el('div', 'character-sheet__actions');
    const soundBtn = el('button', 'btn btn--secondary btn--compact', 'Sound off');
    soundBtn.type = 'button';
    if (window.D20Roll?.bindSoundToggle) window.D20Roll.bindSoundToggle(soundBtn);
    actions.appendChild(soundBtn);
    if (window.SheetClips && window.SheetClips.enabled(activeId)) {
      const clipsBtn = el('button', 'btn btn--secondary btn--compact', 'Clips');
      clipsBtn.type = 'button';
      clipsBtn.title = 'Speak a line onto ability scores and skills';
      clipsBtn.addEventListener('click', () => {
        const names = (sheet.skills || []).map((row) => row && row.name);
        window.SheetClips.open(activeId, names);
      });
      actions.appendChild(clipsBtn);
    }
    const resetBtn = el('button', 'btn btn--secondary btn--compact', 'Reset this sheet');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      const who = characterMeta(activeId).label;
      if (!confirm('Reset ' + who + '\'s sheet to the starter defaults? Your edits for this character will be lost.')) return;
      reset();
      render(host);
      if (typeof window.showToast === 'function') window.showToast(who + ' sheet reset');
    });
    actions.appendChild(resetBtn);
    const importBtn = el('button', 'btn btn--secondary btn--compact', 'Import D&D Beyond PDF or JSON');
    importBtn.type = 'button';
    importBtn.title = 'Prefer a D&D Beyond character JSON export. Print PDFs are images and usually have no readable stats.';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.pdf,.json,application/pdf,application/json';
    fileInput.hidden = true;
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      importBtn.disabled = true;
      importBtn.textContent = 'Reading…';
      try {
        const result = await importDdbFile(file);
        const extra = (result.warnings && result.warnings.length) ? ' ' + result.warnings[0] : '';
        if (typeof window.showToast === 'function') {
          window.showToast('Imported ' + (result.sheet.identity && result.sheet.identity.name || 'sheet') + ' onto ' + result.appliedTo + '.' + extra);
        }
      } catch (err) {
        if (typeof window.showToast === 'function') {
          window.showToast(err && err.message ? err.message : 'Could not import that file.');
        } else {
          alert(err && err.message ? err.message : 'Could not import that file.');
        }
      } finally {
        importBtn.disabled = false;
        importBtn.textContent = 'Import D&D Beyond PDF or JSON';
      }
    });
    importBtn.addEventListener('click', () => fileInput.click());
    actions.appendChild(importBtn);
    actions.appendChild(fileInput);
    toolbar.appendChild(hint);
    toolbar.appendChild(actions);
    root.appendChild(toolbar);

    if (window.SpellPoints && window.SpellPoints.mount) {
      try { window.SpellPoints.mount(root); } catch (e) { /* tracker is optional */ }
    }

    const top = el('div', 'character-sheet__top');
    const main = el('div', 'character-sheet__main');
    const colLeft = el('div', 'character-sheet__col');
    const colRight = el('div', 'character-sheet__col');

    // Identity + combat
    const stats = el('section', 'sheet-card');
    stats.appendChild(el('h3', 'sheet-card__title', 'Identity & combat'));
    const grid = el('div', 'sheet-grid');
    const id = sheet.identity;
    const combat = sheet.combat;

    function idField(label, key) {
      const input = textInput(id[key], () => {});
      bindText(input, (v) => { sheet.identity[key] = v; });
      return field(label, input);
    }
    function combatNum(label, key) {
      return field(label, numInput(combat[key], (n) => {
        sheet.combat[key] = n;
        save(sheet);
      }));
    }

    grid.appendChild(idField('Name', 'name'));
    grid.appendChild(idField('Also known as', 'aka'));
    grid.appendChild(field('Level', numInput(id.level, (n) => { sheet.identity.level = n; save(sheet); }, { min: '1', max: '20' })));
    grid.appendChild(idField('Class', 'className'));
    grid.appendChild(idField('Race', 'race'));
    grid.appendChild(idField('Alignment', 'alignment'));
    grid.appendChild(idField('Background', 'background'));
    grid.appendChild(combatNum('Proficiency', 'proficiency'));
    grid.appendChild(combatNum('AC', 'ac'));
    grid.appendChild(combatNum('HP current', 'hpCurrent'));
    grid.appendChild(combatNum('HP max', 'hpMax'));
    const hd = textInput(combat.hitDice, () => {});
    bindText(hd, (v) => { sheet.combat.hitDice = v; });
    grid.appendChild(field('Hit dice', hd));
    const spd = textInput(combat.speed, () => {});
    bindText(spd, (v) => { sheet.combat.speed = v; });
    grid.appendChild(field('Speed', spd));
    stats.appendChild(grid);

    const hpRow = el('div', 'sheet-hp-nudge');
    [-1, 1].forEach((delta) => {
      const btn = el('button', 'btn btn--secondary btn--compact', delta > 0 ? 'HP +1' : 'HP −1');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        sheet.combat.hpCurrent = Math.max(0, Number(sheet.combat.hpCurrent) + delta);
        saveImmediate(sheet);
        render(host);
      });
      hpRow.appendChild(btn);
    });
    const full = el('button', 'btn btn--ghost btn--compact', 'Full heal');
    full.type = 'button';
    full.addEventListener('click', () => {
      sheet.combat.hpCurrent = sheet.combat.hpMax;
      saveImmediate(sheet);
      render(host);
    });
    hpRow.appendChild(full);
    stats.appendChild(hpRow);
    top.appendChild(stats);

    // Abilities
    const abCard = el('section', 'sheet-card sheet-card--abilities');
    abCard.appendChild(el('h3', 'sheet-card__title', 'Ability scores'));
    const abGrid = el('div', 'sheet-grid sheet-grid--abilities');
    ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach((key) => {
      const score = sheet.abilities[key];
      const wrap = field(key.toUpperCase() + ' (' + modLabel(score) + ')', numInput(score, (n) => {
        sheet.abilities[key] = n;
        saveImmediate(sheet);
        render(host);
      }, { min: '1', max: '30' }));
      if (window.SheetClips && window.SheetClips.enabled(activeId)) {
        const cell = el('div', 'sheet-ability');
        cell.dataset.clipKind = 'ability';
        cell.dataset.clipId = key;
        cell.dataset.clipLabel = key.toUpperCase();
        cell.appendChild(wrap);
        abGrid.appendChild(cell);
      } else {
        abGrid.appendChild(wrap);
      }
    });
    abCard.appendChild(abGrid);

    const langCard = el('section', 'sheet-card');
    langCard.appendChild(el('h3', 'sheet-card__title', 'Languages'));
    const langInput = textInput((sheet.languages || []).join(', '), () => {}, 'Common, Draconic, Elvish');
    bindText(langInput, (v) => {
      sheet.languages = v.split(',').map((s) => s.trim()).filter(Boolean);
    });
    langCard.appendChild(field('Languages', langInput));

    const topSide = el('div', 'character-sheet__top-side');
    topSide.appendChild(abCard);
    topSide.appendChild(langCard);
    top.appendChild(topSide);
    root.appendChild(top);

    renderListSection(colLeft, 'Skills', 'skills');
    renderListSection(colLeft, 'Features / feats', 'features', { showMagicUse: true, defaultName: 'New feature' });
    renderListSection(colLeft, 'Armor', 'armor', { defaultName: 'Armor' });
    renderListSection(colRight, 'Weapons', 'weapons', { showAttackType: true, attackType: 'slash', defaultName: 'Weapon' });
    renderListSection(colRight, 'Gear', 'gear', { defaultName: 'Gear' });
    renderListSection(colRight, 'Spells', 'spells', { defaultName: 'Spell', showSpellKind: true });
    main.appendChild(colLeft);
    main.appendChild(colRight);
    root.appendChild(main);

    const notesCard = el('section', 'sheet-card sheet-card--notes');
    const notesHead = el('div', 'sheet-card__head');
    notesHead.appendChild(el('h3', 'sheet-card__title', 'Character notes'));
    notesCard.appendChild(notesHead);
    notesCard.appendChild(el(
      'p',
      'sheet-empty',
      'Paste the real sheet, loot, wounds, or anything Claude should remember about ' + characterMeta(activeId).label + '\'s current status.'
    ));
    const notes = document.createElement('textarea');
    notes.className = 'sheet-input sheet-input--area sheet-input--notes-large';
    notes.rows = 12;
    notes.placeholder = 'Paste freely…';
    notes.value = sheet.notes || '';
    notes.addEventListener('input', () => {
      sheet.notes = notes.value;
      save(sheet);
    });
    notes.addEventListener('change', () => {
      sheet.notes = notes.value;
      saveImmediate(sheet);
    });
    notesCard.appendChild(notes);
    root.appendChild(notesCard);

    host.appendChild(root);
    renderSwitcher(switcher);
    if (window.SheetClips && window.SheetClips.enabled(activeId)) {
      window.SheetClips.decorate(root, activeId);
    }
  }

  function updateCharacterTabLabel() {
    const tab = document.getElementById('characterTabLabel');
    if (tab) tab.textContent = 'Character · ' + characterMeta(activeId).label;
  }

  function renderSwitcher(host) {
    if (!host) return;
    host.innerHTML = '';
    host.classList.add('character-switcher', 'chips', 'chips--pills');
    host.setAttribute('role', 'tablist');
    host.setAttribute('aria-label', 'Active character');
    CHARACTERS.forEach((c) => {
      const btn = el('button', 'chip chip--pill' + (c.id === activeId ? ' chip--active' : ''), c.label);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', c.id === activeId ? 'true' : 'false');
      btn.addEventListener('click', () => {
        setActive(c.id);
        if (typeof window.showToast === 'function') window.showToast('Playing as ' + c.label);
      });
      host.appendChild(btn);
    });
    updateCharacterTabLabel();
  }

  function renderAllSwitchers() {
    document.querySelectorAll('[data-character-switcher]').forEach(renderSwitcher);
  }

  // Eager load
  load();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderAllSwitchers);
  } else {
    renderAllSwitchers();
  }

  window.CharacterSheet = {
    STORAGE_KEY,
    ROSTER_KEY,
    ACTIVE_KEY,
    CHARACTERS,
    defaultCharacter,
    load,
    get,
    getActiveId,
    getRoster,
    acceptsRemoteSheet,
    classKeys,
    hasClass,
    isCaster,
    speakerName,
    namedNonBard,
    hasKaraoke,
    hasSongbook,
    hasBardic,
    hasClassLines,
    classLinesKey,
    classLinesLabel,
    classLinesIcon,
    hasCastTab,
    hasKitTab,
    visibleSections,
    defaultSection,
    allowsOutcomeMod,
    lockedCharacterId,
    getSkillNames,
    listCharacters,
    setActive,
    save,
    saveImmediate,
    reset,
    setFromData,
    importDdbFile,
    toPersonalityBlock,
    renderSwitcher,
    getRollBonus,
    getWeapons,
    getWeaponsForAttackType,
    getSpells,
    getMagicOptions,
    getClassCombatOptions,
    resolveSpellKind,
    resolveSpellTargets,
    matchDetail,
    detailBrief,
    render,
  };

  if (window.TabNavigation?.refreshForCharacter) {
    window.TabNavigation.refreshForCharacter();
  }
})();
