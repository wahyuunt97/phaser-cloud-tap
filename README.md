# Cloud Tap

A one-button booth game. Players scan a QR code, shoot flying clouds on their own phone, and a laptop shows everyone live like a match broadcast.

Made for the [Cloud9 x JetBrains "Sky's the Limit" Hackathon 2026](https://cloud9.devpost.com), category 3 (event mini game).

![The laptop screen: one player large, the others in small cameras, with the QR code and today's scores](docs/display.jpg)

<p>
  <img src="docs/phone-start.jpg" alt="Phone start screen with a name field and a Play button" width="240">
  &nbsp;
  <img src="docs/phone-play.jpg" alt="Phone game with the ring, a flying cloud, remaining lives and the score" width="240">
</p>

The screenshots use simulated players.

**Status:** playable prototype with placeholder art.

## Download and play

No install needed. Download the zip for your computer, unzip it, and double-click the start file.

| Your computer | Download | Start file |
|---|---|---|
| Mac with Apple chip (M1 or newer) | [cloud-tap-mac-apple-silicon.zip](https://github.com/wahyuunt97/phaser-cloud-tap/releases/latest/download/cloud-tap-mac-apple-silicon.zip) | `start.command` |
| Mac with Intel chip | [cloud-tap-mac-intel.zip](https://github.com/wahyuunt97/phaser-cloud-tap/releases/latest/download/cloud-tap-mac-intel.zip) | `start.command` |
| Windows 64-bit | [cloud-tap-windows.zip](https://github.com/wahyuunt97/phaser-cloud-tap/releases/latest/download/cloud-tap-windows.zip) | `start.bat` |

Step by step, with what to do about security warnings: [INSTALL.md](INSTALL.md) (Bahasa Indonesia: [INSTALL.id.md](INSTALL.id.md)).

## How to play

1. Open the game on your phone and type a name.
2. Move the phone to aim the ring. Tap once to shoot.
3. Shoot the flying clouds. Hold fire on the suns and storm clouds.

- A run lasts up to 90 seconds and you have 3 lives. A missed cloud or a shot decoy costs one.
- The closer the shot is to the middle, the more points it scores. Hits in a row multiply the points, up to 4x.
- Without a motion sensor, the ring stays in the middle and you tap when a cloud crosses it.
- 10 people play at once. The others wait in line.

## Run from source

Needs Node 20 or later.

```bash
npm install
```

```bash
npm start
```

Open http://localhost:5080/display on the laptop and scan the QR code. The phone must reach the laptop, for example on the same Wi-Fi.

Browsers only share the motion sensor over HTTPS, so the server also opens port 5443 with its own certificate. Each phone has to accept it once.

**Play without a phone:** click "Play on this laptop", then press Space or click. This needs no network.

**Play from anywhere:** install `cloudflared` once (`brew install cloudflared` on a Mac), then start with:

```bash
npm run public
```

The QR code changes to a public HTTPS address, with no certificate warning. Anyone who has that address can open the game until you press Ctrl+C.

## Settings

| Variable | Default | Use |
|---|---|---|
| `PORT` | 5080 | Server port |
| `JOIN_URL` | This computer's network address | Address shown in the QR code, for example a tunnel |
| `SLOTS` | 10 | How many people play at once |
| `SCORES` | `data/scores.jsonl` | Score file, kept on the computer running the server |
| `PRO_NAME`, `PRO_SCORE` | Not set | A score to beat, shown on the laptop. Say so in the name if it is sample data |

## How it works

The phone sends its taps, not video and not just a score. The laptop screen replays each run from the same seed about one second late, and `display/director.ts` picks which player to show large. The server replays the run too and saves its own result.

| Folder | What is in it |
|---|---|
| `shared/` | Game rules and difficulty table (`WAVES` in `rules.ts`) |
| `game/` | Phone game |
| `display/` | Laptop screen |
| `server/` | Slots, queue and scores |
| `tests/` | Tests |

[DESIGN.md](DESIGN.md) records the visual direction and the reason behind each decision.

## Built with

TypeScript, [Phaser](https://phaser.io), Node.js, WebSocket (`ws`), `qrcode` and esbuild. The project is developed in JetBrains Rider, with AI coding agents writing code under the author's direction.

## Checks

```bash
npm test
```

```bash
npm run check
```

## Licence and credits

The code and the original art are released under the [MIT licence](LICENSE).

- Font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P), SIL Open Font Licence, installed from `@fontsource/press-start-2p`.
- Phaser, `ws` and `qrcode` are MIT licensed.
- Cloud9 and JetBrains names and logos belong to their owners and are **not** covered by the MIT licence.

Fan-made hackathon project. Not affiliated with or endorsed by Cloud9 or JetBrains.
