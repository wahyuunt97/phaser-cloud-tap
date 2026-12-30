# How Cloud Tap was built with JetBrains Rider and an AI coding agent

Cloud Tap is a booth game for category 3 of the Cloud9 x JetBrains hackathon: players use their phones as controllers and a laptop shows every run live.

## Who did what

- **Claude Code** wrote the code under my direction.
- **In JetBrains Rider** I read and reviewed the code, ran the game and the tests, and edited code by hand. The `.idea` folder in this repository comes from that work.

Junie and JetBrains Air were not used.

## What was built this way

- A phone game and a laptop screen in TypeScript and Phaser, with a Node.js and WebSocket server.
- A replay design: the phone sends its taps, the laptop replays the run from the same seed about one second behind, and the server replays it too and saves its own result.
- Tests in `tests/` for the rules, flight paths, motion sensor input, the player queue, names and the broadcast director.
- [DESIGN.md](DESIGN.md), which records the visual direction and the reason behind each decision.

## Check it yourself

Open the folder in Rider, then run in its terminal:

```bash
npm install
npm test
npm start
```
