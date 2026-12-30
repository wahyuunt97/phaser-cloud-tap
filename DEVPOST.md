# Cloud Tap

**Tagline:** A booth game where your phone is the controller and the laptop broadcasts everyone's run live.

**Category:** 3, event mini game

## Inspiration

A booth game has to work for someone walking past. They need to start quickly, understand it without a manual, and give the people waiting something to watch. Cloud Tap is built around that: scan a QR code, type a name, move the phone to aim, tap to shoot.

## What it does

Players shoot flying clouds on their own phone and hold fire on the suns and storm clouds. A run lasts up to 90 seconds with 3 lives. Shots closer to the middle score more, and hits in a row multiply points up to 4x.

The laptop shows the players like a match broadcast. It picks the most interesting run to show large, keeps the others in small cameras, adds a caption, and lists today's scores. Ten people can play at once and the rest wait in line.

A phone without a motion sensor can still play: the ring stays in the middle and you tap when a cloud crosses it.

## How we built it

- TypeScript and Phaser for the phone game and the laptop screen
- Node.js and WebSocket (`ws`) for player slots, the queue and scores
- `qrcode` for the join code, esbuild for the build

The phone sends its taps, not video and not only a final score. The laptop replays each run from the same seed about one second behind, and the server replays it too and saves its own result.

## How we used JetBrains tools

The project was developed in JetBrains Rider. AI coding agents (Claude Code) wrote code under my direction.

## Challenges

- Browsers only share the motion sensor over HTTPS, so the local server also opens an HTTPS port with its own certificate, which each phone accepts once. A public tunnel mode avoids the warning.
- Showing many players on one screen without streaming video. Replaying taps from a shared seed solved it.

## What's next

The current art is placeholder. Next is final art and the official Cloud9 logo, used according to the brand guidelines.

## Try it

- Code: https://github.com/wahyuunt97/phaser-cloud-tap
- Download: https://github.com/wahyuunt97/phaser-cloud-tap/releases/latest
- Video: [YOUTUBE LINK]

Fan-made hackathon project. Not affiliated with or endorsed by Cloud9 or JetBrains.
