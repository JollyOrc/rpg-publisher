# Example: an OSR statblock

[Back to Entries](entries.md#statblocks-for-other-game-systems)

A preset for an old-school game: armour class, hit dice, hit points and
movement on one line, the saving throws on a row of their own, morale,
alignment and experience below, then the attacks, the special abilities
and the spells. The hit points are tick boxes; there is no state track.

Copy the first block into a new note in your preset folder (see
[Presets](presets.md)) and make it the active preset. The second block is a
creature note to try it with: the heading `Bestiary` is the entries
chapter (`headingRules`), so the creature gets a page of its own. The
creature names its layout (`layout: page-text`, see
[Layouts](entries.md#layouts)), so the export has nothing to report. Both are
examples: change the keys and labels to the ones your game uses.

## The preset note

````markdown
---
schemaVersion: 1
page:
  trimSize: A5
headingRules:
  Bestiary: entries
entries:
  statblock:
    stats:
      - {key: ac, label: AC}
      - {key: hd, label: HD}
      - {key: hp, label: HP}
      - {key: mv, label: MV}
    traits:
      - {key: ml, label: ML}
      - {key: al, label: AL}
      - {key: xp, label: XP}
    boxes: hp
    skillsLabel: Special
    rows:
      - name: saves
        fields:
          - {key: sv, label: Save}
    blocks:
      - {key: spells, label: Spells}
    order: [attributes, boxes, saves, traits, attacks, skills, spells]
    frame: {color: "#3B2F2F", width: 0.75}
    rules: {color: "#3B2F2F", width: 0.4}
    bandFill: "#3B2F2F"
    bandColor: "#F5EFE3"
  tagLabels: {human: Human, undead: Undead, beast: Beast}
---
A compact OSR statblock: AC, HD, HP and MV, the saves row, ML, AL and XP,
hit points as tick boxes, special abilities and spells.
````

What each new key does here:

- `skillsLabel: Special` prints the `skills` list as
  `Special: Reads the reeds, Never lost in fog`.
- The row `saves` prints the creature's `sv` value on a line of its own,
  `Save D12 W13 P14 B15 S16`.
- The block `spells` prints the creature's `spells` list under the heading
  **Spells**, one line each, the part before the first `: ` in bold.
- `order` puts the attributes first, then the hit-point boxes, the saves,
  the traits, the attacks, the special abilities and the spells. `tags` is
  not named, so it follows at the end.

## A creature to try it with

````markdown
# Bestiary

## Marsh Hermit
```o2t-entry
ac: 9
hd: 3
hp: 12
mv: "120' (40')"
sv: D12 W13 P14 B15 S16
ml: 7
al: Neutral
xp: 65
attacks:
  - "Staff: 1d6"
skills:
  - Reads the reeds
  - Never lost in fog
spells:
  - "1st level: sleep, light"
  - "2nd level: find the way"
tags:
  - human
layout: page-text
```
Marsh hermits live alone on the islands of the fen, in huts of reed and
driftwood. They trade herbs for salt and news, and they send lost travellers
home by the safe paths, if asked politely and paid in bread.
````

In the PDF this creature's statblock reads, from the top: the band
**◆ Marsh Hermit ◆**, `AC 9 · HD 3 · MV 120′ (40′)` (the hit points are not
repeated here: they stand with their boxes), `HP 12` with twelve tick
boxes, `Save D12 W13 P14 B15 S16`, `ML 7 · AL Neutral · XP 65`, the staff
and its dice, `Special: Reads the reeds, Never lost in fog`, the two spell
lines under **Spells**, and the tag **Human**.
