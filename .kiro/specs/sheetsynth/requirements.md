# Requirements — SheetSynth

## Introduction

SheetSynth is a Frankenstein fusion of two technologies that were never meant to
meet: the spreadsheet and the music step-sequencer. The grid *is* the
spreadsheet — column letters, row numbers, a formula bar, arrow-key navigation —
and every cell is a musical event. Users compose by clicking cells, typing note
names, and writing spreadsheet formulas (`=euclid(5,16)`, `=arp(C major)`) that
generate rhythms and melodies. All sound is synthesized live in the browser with
the Web Audio API. No backend, no build step, no paid services, no accounts.

## Glossary

- **Grid**: 8 tracks (rows) x 16 steps (columns). Columns are labelled A-P,
  rows 1-8, so every cell has a spreadsheet address (e.g. `E3`).
- **Track**: one row of the grid. A track is either a *drum* track (cells are
  hits) or a *melodic* track (cells hold a note name, e.g. `C4`).
- **Cell**: one grid position. Holds `on` (boolean), `note` (string or null),
  `velocity` (0-1).
- **Formula**: a `=function(args)` expression typed in the formula bar and
  applied to the selected row.
- **Step**: one 16th-note time slot. The sequencer loops 16 steps.
- **Preset**: a complete saved grid state (tracks, BPM, swing) bundled with the app.

## Requirements

### Requirement 1: Spreadsheet grid

**User Story:** As a musician, I want the sequencer to look and behave like a
spreadsheet, so that composing feels like filling in cells.

#### Acceptance Criteria

1. WHEN the app loads THEN the system SHALL display an 8-row x 16-column grid
   with column headers A-P and row headers 1-8.
2. WHEN a user clicks a cell THEN the system SHALL toggle that cell on or off
   and show the cell as selected with its address (e.g. `E3`) in the formula bar.
3. WHEN a user presses an arrow key THEN the system SHALL move the cell
   selection one cell in that direction, clamping to the grid.
4. WHEN a user types a note name (e.g. `C#4`) while a melodic cell is selected
   THEN the system SHALL set that cell's note and turn the cell on.
5. WHEN a user types a note name into a drum-track cell THEN the system SHALL
   ignore the note and toggle the hit instead.

### Requirement 2: Playback engine

**User Story:** As a musician, I want to hear my grid as a loop, so that I can
evaluate and perform what I composed.

#### Acceptance Criteria

1. WHEN the user presses Play THEN the system SHALL start a lookahead
   scheduler that plays the 16 steps in a loop at the selected BPM.
2. WHEN playback is running THEN the system SHALL highlight the currently
   sounding step column.
3. WHEN the user presses Space THEN the system SHALL toggle playback.
4. WHEN the user changes BPM (60-180) THEN the system SHALL apply the new
   tempo immediately without restarting the loop.
5. WHEN swing is set above 0 THEN the system SHALL delay every second 16th
   note by the swing amount.
6. WHEN a track is muted THEN the system SHALL skip that track's notes during
   playback; WHEN any track is soloed THEN the system SHALL play only soloed
   tracks.

### Requirement 3: Synthesized sound

**User Story:** As a musician, I want every sound generated in the browser, so
that the app works offline with no audio files.

#### Acceptance Criteria

1. WHEN a kick cell sounds THEN the system SHALL synthesize a kick drum
   (sine pitch drop) with the Web Audio API.
2. WHEN a snare or hat cell sounds THEN the system SHALL synthesize the drum
   from filtered noise with the Web Audio API.
3. WHEN a melodic cell sounds THEN the system SHALL synthesize a pitched voice
   (oscillator + envelope) at the cell's note frequency.
4. WHEN the user changes master volume THEN the system SHALL scale all output
   through a master gain node.

### Requirement 4: Formula engine

**User Story:** As a spreadsheet user, I want to write formulas that generate
music, so that I can compose patterns faster than clicking.

#### Acceptance Criteria

1. WHEN the user enters `=seq(C4 E4 G4)` in the formula bar THEN the system
   SHALL fill the selected row with that note sequence, cycling across steps.
2. WHEN the user enters `=euclid(5,16)` THEN the system SHALL distribute 5
   hits evenly across 16 steps (Euclidean rhythm).
3. WHEN the user enters `=arp(C major)` THEN the system SHALL fill the row
   with an arpeggio of the named chord.
4. WHEN the user enters `=scale(A minor)` THEN the system SHALL fill the row
   with ascending notes of the named scale.
5. WHEN the user enters `=rand(0.5)` THEN the system SHALL randomly turn on
   cells with the given probability.
6. WHEN the user enters `=repeat(C4,4)` THEN the system SHALL place the note
   every 4th step.
7. WHEN the user enters `=clear()` THEN the system SHALL turn off every cell
   in the selected row.
8. WHEN the user enters `=shift(N)` THEN the system SHALL rotate the row's
   pattern by N steps.
9. WHEN the user enters `=invert()` THEN the system SHALL invert the on/off
   state of every cell in the selected row.
10. WHEN the user enters an unknown function or malformed formula THEN the
    system SHALL show an error in the status bar and leave the grid unchanged.

### Requirement 5: Presets, save, share

**User Story:** As a user, I want built-in songs, autosave, and sharing, so
that I can start instantly and send my work to others.

#### Acceptance Criteria

1. WHEN the app loads THEN the system SHALL offer at least 4 built-in presets
   that load a complete song into the grid.
2. WHEN the grid changes THEN the system SHALL autosave the state to
   localStorage and restore it on the next visit.
3. WHEN the user exports THEN the system SHALL download the full state as a
   JSON file.
4. WHEN the user imports a valid state JSON file THEN the system SHALL load it
   into the grid.
5. WHEN the user clicks Share THEN the system SHALL copy a URL whose hash
   encodes the full state, and loading that URL SHALL restore the state.

### Requirement 6: Zero-dependency deployment

**User Story:** As a developer, I want the app to run from static files alone,
so that it deploys free on GitHub Pages or any static host.

#### Acceptance Criteria

1. WHEN the repo is served by any static file server THEN the system SHALL run
   with no build step and no npm install.
2. WHEN the app runs THEN the system SHALL make no network requests to any
   API or asset host.
3. WHEN `npm test` runs THEN the system SHALL execute the formula-engine unit
   tests with zero dependencies (Node's built-in test runner).
