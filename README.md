# evolve (Evolve Idle — mobile fork)

Android Capacitor build of [Evolve](https://github.com/pmotschmann/Evolve) with mobile game-loop and UI fixes.

## Mobile fixes (this fork)

- Main-thread game loop on Capacitor (no Web Worker on app)
- Post-sentience: clean `tmp_vars` RNA/DNA so `resetResBuffer` does not crash
- Population resource key migration (`ensurePopulationResource`)
- Mobile HUD refresh (`refreshMobileHud`) and calendar bootstrap after sentience

## Build APK

```bash
npm install
npm run evolve
npm run android:public
cd android && ./gradlew assembleDebug
```

Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk` (not committed; build locally).

## License

Upstream Evolve license applies to game code; this repo tracks local mobile changes only.