# lantern-post

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/jikakuwe-byte/lantern-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/jikakuwe-byte/lantern-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Lantern Post — fly the night mail through the storm fronts: push now, or divert and pay. A complete offline flight game in static files: 9 sorties of different kinds (lit gates, mail drops, landmark photography, lake scoops for a fire line, storm runs), 3 airframes, 18 refits and 20 feats that each change how the plane flies or pays, moving storm fronts you brief against before every leg, fuel and per-part damage that turn each sortie into decisions, graded landings, a coached first sortie, a settle sheet after every flight, and a career logbook with a flight-recorder graph. Chase and cockpit cameras with lit instruments, altitude, speed and heading on the HUD, keyboard and mouse, synthesised engine and wind, and a feedback layer that shows its work — gate sparkle, landing dust, damage smoke, douse steam, contrails and outlined score popups, quieter under reduced-motion, plus a pause panel that is also the help screen with five saved pilot settings (inverted pitch, sound, reduced motion, gate labels, gentle assist), a versioned career save that resumes at the briefing after a refresh (validated on load, erasable with X, bypassed by screenshot mode), and a self-test autopilot (?test=1) that flies the first sortie under ordinary stick limits and reports 13/13 checks — gates, a Butter landing, ledger invariants — in the page title — all drawn and sounded by its own code, no assets, no network.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — arrows or WASD to fly (up climbs), E/Q or the mouse wheel for throttle, Space drops the mail, C changes camera, P pauses, M mutes. Hold the mouse to fly with a pointer stick.

---

<sub>Entered on [make.fun](https://make.fun/?ref=7ap5s6yb&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
