# Background Playback Plan

**Status:** implemented in code (2026-10-24), not yet verified on devices. Explicit `clearLockScreenControls()` was skipped: native player release already clears the controls on unmount, and `setActiveForLockScreen` overwrites them on a track change.
**Goal:** a chant keeps playing when the screen locks or the user switches apps, with lock-screen / notification controls.

## Root cause

1. `hooks/use-audio-player.ts` calls `setAudioModeAsync({ playsInSilentMode: true })` only. `shouldPlayInBackground` defaults to `false`, so expo-audio pauses all players on background (`AudioModule.kt` `OnActivityEntersBackground`, same on iOS).
2. iOS: `app.json` has no `UIBackgroundModes: ["audio"]`, so iOS suspends the process shortly after lock. The expo-audio 1.1.1 plugin only adds it via `enableBackgroundRecording`, which also adds mic permissions. Don't use it.
3. Android: expo-audio ships a `mediaPlayback` foreground service (`AudioControlsService`), but it only starts on `player.setActiveForLockScreen(true, …)`. Without it, Doze and OEM battery killers stop playback.

`ios/` and `android/` are gitignored (CNG), so all changes go in `app.json` + JS.

## Decisions

| # | Decision | Rejected |
|---|----------|----------|
| 1 | Scope: audio survives screen lock / app switch | Keep-screen-awake (`expo-keep-awake`): battery cost, new dep |
| 2 | Lock-screen controls on both platforms: title + artist, play/pause + scrubber | Artwork: tracks have none, `artworkUrl` needs a URI via `expo-asset`. Seek buttons: chants are heard straight through |
| 3 | `interruptionMode: 'doNotMix'` | `mixWithOthers` (iOS default): iOS shows no lock-screen controls for mixable sessions. `duckOthers`: chant overlaps other audio |
| 4 | Leaving the player screen still pauses (existing `beforeRemove`) and clears lock-screen controls | Global player + mini-player: new feature, not requested |
| 5 | No new unit test: no new pure logic. Verify on physical devices | Simulators don't reproduce suspension / Doze |

## Implementation

### 1. `app.json`

```json
"ios": {
  "infoPlist": {
    "ITSAppUsesNonExemptEncryption": false,
    "UIBackgroundModes": ["audio"]
  }
}
```

### 2. `hooks/use-audio-player.ts`

- Audio mode:
  ```ts
  setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
  ```
- In the track-load effect, after `player.replace(source)`:
  ```ts
  player.setActiveForLockScreen(true, {
    title: i18n.t(`tracks.${track.id.replace(/-/g, '_')}.title`),
    artist: i18n.t('player.lock_screen_artist'),
  }, { showSeekForward: false, showSeekBackward: false });
  ```
  The title key pattern matches `components/player-screen.tsx`.
- Cleanup: no explicit `clearLockScreenControls()`. Native release on unmount clears the controls, and the next `setActiveForLockScreen` overwrites them on a track change.

### 3. i18n

Added `player.lock_screen_artist` to **both** `app/locales/en.json` and `app/locales/vi.json`.

## Ship

- Needs a new native build, not OTA (`expo-updates` isn't installed): `npx expo prebuild --clean`, then `npm run ios` / `npm run android` or `eas build`.
- `npm run lint` → `npx tsc --noEmit` → `npm test`.
- App Store: `UIBackgroundModes: audio` is justified by user-started audio playback.

## Device checklist (iPhone + Android, ideally Samsung/Xiaomi)

1. Start a chant, lock the screen, wait at least 2 min: audio keeps playing.
2. Play/pause from the lock screen or notification works.
3. Let the chant finish while locked, then unlock: the completion is recorded in history and the milestone modal shows if one was crossed.
4. Spotify playing, then start a chant: Spotify pauses.
5. Leave the player: audio stops and the notification clears.

## Open

- Which physical devices are available for testing. Mark any untested platform as unverified.
