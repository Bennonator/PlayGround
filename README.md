# PlayGround

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/Bennonator/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/Bennonator/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/Bennonator/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/Bennonator/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/Bennonator/PlayGround).
- 🛠️ [Check build runs](https://github.com/Bennonator/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/Bennonator/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/Bennonator).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->

## ASCHENFRONT

A playable, mobile-first top-down tactical RTS set in a destroyed modern city. Hold the line, capture sectors, call in reinforcements, and destroy the enemy HQ.

### Run

The game is a static site. Serve the project root with any static file server, for example:

```bash
python3 -m http.server 3002
```

Then open `http://localhost:3002/`.

### Controls

- **Camera:** drag with one finger or the mouse; pinch with two fingers to zoom.
- **Select / move:** tap a friendly unit, then tap the map. Tap an enemy to focus an attack.
- **Reinforcements:** tap the cards in the bottom bar; they cost command points and have individual cooldowns.
- **Stance / Grenade / Medkit:** use the buttons on the right rail. Grenades require a second tap to choose the target point.
- **Direct Control:** drive a selected unit with the on-screen joystick and hold **FEUER** to engage the current target.
- **Desktop extras:** WASD / arrow keys pan the camera; `1`–`6` request reinforcements; `Q` cycles stance; `E` arms a grenade; `R` uses a medkit; `Space` toggles Direct Control; `Esc` pauses.

### Features

- Canvas battlefield with pre-rendered destroyed-city art, dynamic fog of war, decals, and effects.
- Infantry squads and armored vehicles with armor-facing damage and track immobilization.
- Automatic cover seeking, destructible cover with line-of-sight updates, grenades, medkits, and stances.
- Reinforcement economy, sector control bonuses, enemy waves, HQ objectives, and victory/defeat flows.
- Responsive landscape HUD for phones, tablets, and desktop, including orientation handling and safe-area support.
