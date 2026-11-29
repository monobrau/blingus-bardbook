# Sample Assembled Prompts with Lore Integration

This document shows examples of how the lore sampler injects curated hooks into the generation prompts.

## Test Case 1: Blingus Toast (Tavern, PG-13)

**Context:**
- Speaker: Blingus
- Outcome: Toast
- Scene: Tavern
- Subject: Puck
- Rating: PG-13

**Lore Block Injected:**
```
TABLE LORE THIS BATCH:
Hooks the generator may lean on when they fit this selection:
- Clapperclaw is the pincer-clawed scarecrow of Downfall, the best guide in Hither, and knows the way to Thither.
- Open Loomlurch leftovers, do not invent answers: a jar of moths in Granny's bedroom, the contents of a rocking cradle, a hinged sealed attic Granny's hand did not open, and a mirror trigger word that was never recovered.
- Blingus bluffs that fairy custom binds the mark: rule of three, reciprocity, true-name, or an octave / eight-day. He knows he is selling mystique.
- During the crowning of the Witchlight Monarch, while Puck held the spotlight, Blingus pickpocketed Mr. Witch's watch.
- Blingus dropped a shortbow critical on a manticore after a musical intervention failed.
- Blingus the Wayfarer's motto is: the world's a big place, and big problems don't solve themselves.
- (LEGEND, earlier era) One ode says a leprechaun stole a portable hole and paused to dance, and T-bone ran a kobold dead end, lost his weapons, and got them all back later.

DO NOT INVENT (standing bans for this character):
- Do not invent unpublished Witchlight plot, rooms, or answers to open mysteries.
- Do not name who cast the Loomlurch Scorching Ray that hit Vadania.
- Do not invent unpublished fey law. Blingus may bluff that fairy custom binds someone.
- Do not invent that a Tarrasque or rust monster is actually present unless the scene says so.
- Do not steal Puck's wild-magic voice, Brawn's Crown, or Vadania's journal-wound.
```

## Test Case 2: Blingus FM Radio Show

**Context:**
- Speaker: Blingus
- Outcome: Roleplay
- Scene: Radio studio
- Intent: Blingus FM show
- Rating: Unset

**Lore Block Injected (includes radio-only hooks):**
```
TABLE LORE THIS BATCH:
Hooks the generator may lean on when they fit this selection:
- Loomlurch had grappling mimic chairs and a marching-band near-wipe.
- Will of the Feywild needs bog oil for his sentient oilcan Squirt. The table kept calling him Foxy Cleopatra.
- Hither, Thither, and Yon were once one kingdom. A catastrophe sundered them.
- Bo is the closest thing Blingus has to family and a mentor. Zybilna has been silent more than a year.
- Ellywick Tumblestrum, a gnome bard, arranged the party's carnival tickets.
- Producer's Corner is a Blingus FM segment, with Puck as producer. [RADIO-ONLY]
- (LEGEND, earlier era) They still argue about the Battle of the Boat: Brick grappled a snake-tailed lady over the rail.

DO NOT INVENT (standing bans for this character):
[Same as above]
```

## Test Case 3: Vadania Trail Watch (G-Rated)

**Context:**
- Speaker: Vadania
- Outcome: Roleplay
- Scene: Forest trail
- Rating: G (no raunch hooks)

**Lore Block Injected:**
```
TABLE LORE THIS BATCH:
Hooks the generator may lean on when they fit this selection:
- Granny Nightshade was incinerated in her own oven. Mishka, a chained nine-year-old, supervised.
- Sir Talavar is a fairy dragon who was found caged, a royal nobleness.
- A table song sendoff the party uses: and as always, undead take times two to fire!
- Amadore the dandelion, in Yon, may guide the party to the Palace of Heart's Desire.
- At Loomlurch a mimic-chair bit Vadania, and a Scorching Ray hit him. Trust scorched away.
- (LEGEND, earlier era) Laura sang about Bantar, ten-foot-ten, who slew the wyrm that had used kobolds as bait.

DO NOT INVENT (standing bans for this character):
- Write as Vadania, not as Blingus. Vadania is male but a bit gender-ambiguous. Use he or neutral wording only.
- Do not name who cast the Loomlurch Scorching Ray.
- Unicorn costume canon: Vadania is the rear. Puck head, Blingus neck, Brawn front, Vadania rear.
- Do not make Vadania a karaoke bard, and do not give him name-amnesia on purpose.
```

## Test Case 4: Brawn Battle Cry (Combat)

**Context:**
- Speaker: Bruck (Brawn)
- Outcome: Battle Cry
- Scene: Combat
- Rating: Unset

**Lore Block Injected (table-real only, no legends for battle cries):**
```
TABLE LORE THIS BATCH:
Hooks the generator may lean on when they fit this selection:
- Ellywick Tumblestrum arranged the party's carnival tickets.
- Elkhorn of Valor's Call was freed at Loomlurch.
- Will of the Feywild needs bog oil for his sentient oilcan Squirt.
- A table song sendoff: and as always, undead take times two to fire!
- Brawn wears the Crown of Remembrance: holly and amber, +1 AC and saves, three ally names.

DO NOT INVENT (standing bans for this character):
- Write as Brawn, not as Blingus. Prefer the spelling O'Neil.
- The Crown of Remembrance is Brawn's.
- Do not name Steve Urkel. After violence, sometimes 'Oh well!' and sometimes 'Did I do that?'
- Unicorn costume canon: Brawn is the front. Puck head, Blingus neck, Brawn front, Vadania rear.
```

## Test Case 5: Blingus Eulogy (Tale Outcome, Legend Included)

**Context:**
- Speaker: Blingus
- Outcome: Eulogy
- Scene: Campfire
- Subject: Harshnag
- Rating: Unset

**Lore Block Injected (includes exactly 1 legend for tale-type outcome):**
```
TABLE LORE THIS BATCH:
Hooks the generator may lean on when they fit this selection:
- Blingus bluffs that fairy custom binds the mark: rule of three, reciprocity, true-name, octave.
- A Blingus refrain: I just can't recall, my darling... what's your name again?
- Fairy-twin insult bit with Puck: they impersonate each other and say nasty things about "themselves."
- The player characters are Blingus (bard), Puck (sorcerer), Brawn (monk), Vadania (ranger). Bo is an NPC.
- Blingus the Wayfarer's motto: the world's a big place, and big problems don't solve themselves.
- (LEGEND, earlier era) Wood-elf tales mention Ron Burgundy, a noble archer who swore by Great Caesar's Testicle.

DO NOT INVENT (standing bans for this character):
[Same as Test Case 1]
```

## Test Case 6: Puck Toast (R-Rated, Raunch Allowed)

**Context:**
- Speaker: Puck
- Outcome: Toast
- Scene: Inn
- Rating: R (raunch hooks eligible)

**Lore Block Injected:**
```
TABLE LORE THIS BATCH:
Hooks the generator may lean on when they fit this selection:
- Puck habits: watch a spark crawl his fingers, listen for the next surge, fuss the wings, sneeze glitter.
- A swan boatwoman on the lazy river asked What is Joy? The party brushed it off, and she dumped them.
- Will of the Feywild needs bog oil for Squirt. The table kept calling him Foxy Cleopatra.
- Puck hovers at a standard thirty feet, and he stayed up there when the flower mound tried to pull him down.
- Loomlurch had grappling mimic chairs and a marching-band near-wipe.
- Puck answers to Puke. The nickname is affectionate, not a secret.
- (LEGEND, earlier era) Kingsholm stories give the dragon Noak to Bella's badgers.

DO NOT INVENT (standing bans for this character):
- Write as Puck, not as Blingus. Do not steal Blingus's name-amnesia or karaoke-bard bit.
- Do not confess that Puck cast the Loomlurch Scorching Ray.
- Do not use the fairy-twin insult bit on Brawn, Vadania, or Bo.
```

---

## Sampler Behavior Summary

The lore sampler implements these rules:

1. **Source Files**: Loads character.json + shared.json (always) + legends.json (for tales/toasts/songs)
2. **Hook Selection**:
   - Prefers `table-real` hooks (up to 5)
   - Includes `radio-only` hooks only when FM/radio keywords detected (up to 2)
   - Includes `catchphrase` hooks occasionally (up to 1)
   - Excludes `raunch` hooks unless rating is R/X or unset
3. **Legend Sampling**:
   - At most 1 legend per batch
   - Only for tale outcomes: toast, eulogy, storytime, introduction, motivation, bardic, songs
   - Matched by topic relevance
   - Framed as "LEGEND, earlier era"
4. **Safety Bans**: Always includes top 5 `doNotInvent` items from character + shared files
5. **Total Size**: Roughly 4-6 hooks + legend + bans = small, focused prompt addition
6. **Graceful Failure**: Returns empty string if lore files missing; request proceeds without lore

This keeps prompts enriched with table canon while staying within token budgets.
