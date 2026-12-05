# aiko.riv — Revision Log (v1.0.0)

- **Tanggal:** 2026-12-05
- **Karakter:** Aiko Dewdrop (tetesan air translucent — menggantikan desain hamster/beruang lama)
- **Artboard:** `Aiko` (`240 × 256`, latar transparan, titik lantai `y = 218`)
- **State Machine:** `AikoStateMachine` (5 layer paralel: `BaseLife`, `Expression`, `Action`, `LipSync`, `ThemeCalibration`)
- **ViewModel:** `AikoViewModel` (16 properti: `stateId`, `isListening`, `isThinking`, `isSpeaking`, `onDark`, `gazeX`, `gazeY`, `tilt`, `squish`, `mouthOpen`, `trigJumpSplash`, `trigCelebrate`, `trigWave`, `trigPoke`, `trigPet`, `trigGiggle`)
- **Isi Animasi:**
  - 16 state ekspresi (`0..15`: `senang` s.d. `mengetik`), termasuk siklus hop ritmis `semangat` (`1.56s`) & `merayakan` (`1.24s`)
  - 6 klip one-shot (`jumpSplash`, `doubleCelebrate`, `waveHello`, `pokeJelly`, `petPurr`, `giggleShimmy`) + efek `FX_Splash` 4 lapis
  - 11 paket FX partikel + `BlendState1DViewModel` lip-sync 4 pose (`mouthOpen`) + 2 Joystick (`gazeX/Y`, `tilt/squish`)
- **Rive Editor File:** `https://editor.rive.app/file/aiko/2775698` (Revision `50798394`)
- **Ukuran file:** `assets/aiko.riv` (`42 KB`, 0 error, 0 warning, `problems: []`)

