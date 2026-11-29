# Lore pack for the character-app generators

This folder is a curated lore pack for Blingus's Bardbook and the Puck, Brawn (bruck), and Vadania apps. A cloud agent can copy it into the app repo. It is not wired into `generate-outcome.php` yet.

## Files

| File | What it holds |
|---|---|
| `blingus.json` | Blingus the Wayfarer, table canon and radio bits |
| `puck.json` | Puck Pinewhistle |
| `bruck.json` | Bruck, called Brawn O'Neil at the table |
| `vadania.json` | Vadania Amakiir (Van Damme). He or neutral wording only |
| `shared.json` | Party-wide Witchlight facts, NPCs, open mysteries, FM framing |
| `legends.json` | Older campaigns, written in-world as tales from earlier eras, tagged `legend` |
| `CONTRADICTION_FIXES.md` | Exact app text to change before or while wiring the pack |
| `README.md` | This file: schema and sampler rules |

## Hook schema

Every hook in every JSON file uses the same shape:

```json
{
  "id": "blingus-motto",
  "tag": "table-real",
  "era": "witchlight",
  "characters": ["Blingus"],
  "topics": ["roleplay", "bardic", "toast", "catchphrase"],
  "basis": "table",
  "text": "Blingus the Wayfarer's motto is: the world's a big place, and big problems don't solve themselves.",
  "catchphrase": true
}
```

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique across the whole pack |
| `tag` | yes | `table-real` (Witchlight session/backstory canon), `radio-only` (Blingus FM show bits), or `legend` (older-campaign tales, `legends.json` only) |
| `era` | yes | `witchlight`, `blingus-fm`, or a prior-campaign era in `legends.json` |
| `characters` | yes | In-world character or PC names only. Never real player names or emails. May be an empty list for place or rumor hooks |
| `topics` | yes | Used by the sampler to decide whether the hook fits this batch |
| `basis` | yes | `table` (session or sheet notes), `song` (an established table or songbook line, told as a tale), or `show` (FM framing or invented radio business) |
| `text` | yes | One or two sentences the model may lean on. No em dashes or en dashes. No real lyrics quoted, and no real artist names in generated lines |
| `raunch` | no | If `true`, eligible only when the content rating already allows adult talk (`r` or `x`, or unset party-raunch mode) |
| `catchphrase` | no | If `true`, this hook is also a short standing line or refrain |

Character and shared files also have file-level fields:

- `version`, `id`, `description`
- `doNotInvent`: standing bans. Always include the speaker's list plus `shared.json`
- `catchphrases`: an index of hook ids that have `"catchphrase": true`

`legends.json` keeps a file-level `sampler` block of its own, and does not repeat `doNotInvent` (those bans live in `shared.json`).

## Sampler rules

When the generator builds a batch, sample a handful of relevant hooks and inject them into the system prompt as **TABLE LORE THIS BATCH**. Do not paste a whole file. Stay inside the chosen hook text. Do not invent further plot.

### 1. Always-on Witchlight pack

From `blingus.json`, `puck.json`, `bruck.json`, `vadania.json`, and `shared.json`:

- Prefer hooks that match the active speaker, the named subject, the scene, and the outcome type.
- Include a short slice of `doNotInvent` on every batch (shared list plus the speaker's list).
- A handful means a few, not the whole pack: enough to flavor the batch, typically about 3 to 8 hooks.

### 2. Radio-only hooks

Hooks tagged `radio-only` may be sampled **only** when FM or radio flavor is requested (Situation or intent mentions Blingus FM, radio, on air, producer, broadcast, studio, listeners, or a similar show ask).

Do not treat tent-studio framing, Producer's Corner, or thin on-air rumors as table events in an ordinary Witchlight scene.

### 3. Legends (`legends.json`)

At most **one** legend hook per batch, and only for tales, toasts, or songs:

- Toasts
- Roleplay whose intent is telling a story or performing
- Tavern tales (Tavern, Inn, Listening for Rumors, Camp, and similar)
- Bardic stories (introductions, motivational speeches, eulogies)
- Song references, including song-parody mode

Do not pull legends into ordinary combat lines, battle cries, insults, roasts, skill checks, spell casts, or "meanwhile" beats unless the player's Situation or intent explicitly asks for a tale, toast, or song.

Treat the people in a legend hook as figures from an earlier age, not as extra PCs in the current scene, unless the player named that figure as the subject.

If the scene, Name, Detail, or Situation suggests a theme (dragon, undead, giants, hell, jungle, treasure, and so on), prefer a legend that shares that theme.

### 4. Raunch

Hooks marked `"raunch": true` stay off unless the content rating is already `r` or `x`, or the table's unset party-raunch mode is on. All other hooks are safe at PG-13.

### 5. Standing canon the sampler must honor

- Unicorn costume: Puck head, Blingus neck, Brawn front, Vadania rear.
- Vadania: he or neutral wording only.
- Character and PC names only. No real player names, emails, or private mail.
- Do not invent unpublished Witchlight (see `doNotInvent` in `shared.json`).
- Do not name who cast the Loomlurch Scorching Ray.

See `CONTRADICTION_FIXES.md` for app text that still disagrees with this pack.
