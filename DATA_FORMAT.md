# Portable data format

JSON exports use schema version `2`. Shared URL payloads use compact schema version `5` for colleagues and `6` for clients. Version 4 links still open when their menu is compatible with the current catalog. Version 4 client menus have substitutions disabled because those links did not carry reliable exclusion data.

## JSON backup

Top-level fields:

- `v`: schema version;
- `profile`: bounded profile and medical-screening values;
- `settings`: generation settings, exclusions, and sanitized meal times;
- `days`: seven days of meal components;
- `weights` and `checkins`: normalized progress records;
- `note`, `done`, and `activeDay`: specialist note, completion checklist, and current day;
- `ui`: display mode and whether a legacy client program has substitutions disabled;
- `customProducts`: sanitized custom food records;
- `exportedAt`: ISO timestamp.

Imports are allowlisted. Unknown object properties are ignored; strings and collections are size-limited; numeric settings are clamped to UI-supported ranges; product IDs and checklist keys must match their expected shapes. Unsupported versions and invalid meal structures are rejected before replacing the open program. Version 1 and unversioned backups that contain an identifiable profile and settings remain supported. Older flat exclusions are migrated.

## Compact shared payload

Compact keys are `p` (profile), `s` (settings), `d` (days), `n` (note), `m` (mode), and `c` (custom foods). The outer URL marker identifies raw or deflate-raw encoding. Encoding is compression, not encryption.

The simplified-view variant deliberately omits identifying, medical, and progress-history fields. It carries the effective exclusions in `s.excluded` without preset names or reasons. See [PRIVACY.md](PRIVACY.md).


## Current-week food diary

Backups and opt-in local storage include a Monday day number in `week`, meal snapshots in `eaten`, percentages in `percent` keyed by day and meal, and up to 500 additional foods in `extras` as {di, id, g}. An older checked meal defaults to 100%. The app resets the diary on Monday. The copied report includes current-week totals by day when there are entries. Neither link variant includes diary records. Version 6 client links carry fixed portions and the issued calorie and macro targets.


### Dish-plan client link v7
A compact v7 client link uses the existing bounded hash transport. It carries `p` (goal/diet only), the client settings and effective exclusions in `s`, issued targets, the optional client-facing note, and `dp.days`/used `dp.recipes` (with selected custom food definitions only). It does not include the profile, pantry, search history, diary, or progress. The dish portions in the received plan are read-only. Diary entries are stored separately in the local draft using the week start and day/meal keys. Older v4–v6 links retain their existing view.
