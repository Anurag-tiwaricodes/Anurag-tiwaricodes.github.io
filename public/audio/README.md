# Studio Custom Foley Audio (Optional)

Drop custom `.mp3` files into this folder to override the built-in Web Audio API procedural Foley synthesizer for any event:

- `doorOpen.mp3`
- `lampSwitch.mp3`
- `remoteClick.mp3`
- `tvPowerOn.mp3`
- `tvPowerOff.mp3`
- `cdHover.mp3`
- `cdTrayOpen.mp3`
- `cdInsert.mp3`
- `cdTrayClose.mp3`
- `cdSpinUp.mp3`

When running locally via `node scripts/dev_server.mjs`, `.mp3` files placed here are detected automatically. For static hosts, add their filenames to `public/audio/manifest.json`. Any sound without a custom `.mp3` plays via the built-in procedural synthesizer cleanly out of the box.
