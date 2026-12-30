# Design direction

Status: prototype. Art is placeholder. The official Cloud9 logo file is not added yet. "Cloud Tap" is a working title.

Fan-made hackathon project. Not affiliated with or endorsed by Cloud9 or JetBrains.

Read as: arcade booth game for Cloud9 Esports fans, bright pixel sky in Cloud9 blue. Dial: ENERGY 3 / RHYTHM 2 / MOTION 3.

## Palette

| Colour | Hex | Use |
|---|---|---|
| Cloud9 blue | #00AEEF | Sky and most of the screen |
| White | #FFFFFF | Clouds, ring, main text |
| Black | #000000 | Outlines, shadows, decoys, a small share of the screen |

Text on blue must be black or dark. White on this blue has too little contrast.

Three tints of Cloud9 blue are used only for shading, never as separate brand colours: a pale cyan for cloud shadows, a lighter blue for the dither dots in the sky, and a dim light blue for background clouds. Background clouds never use pure white, so the targets stay the most contrasty thing on screen.

## Visual style

Pixel art like the Cloud9 2026 campaign sky: a flat blue sky with a checkered dither of lighter dots in the lower half. Targets are white pixel clouds with stepped edges, a pale cyan shadow, and a black outline all the way round. Background clouds are dim light blue and sit low, so the bottom of the sky is never empty. Hard edges, no blur, one pixel grid for the whole screen. The reference image's JetBrains lockup is not used.

## Logo rules (Cloud9 2026 Logo Guidelines)

- Use the official logo file. Never redraw it, pixelate it, rotate, stretch, animate, or add gradients.
- Only the blue, white, or black versions.
- Keep clear space around it. Never place it on a busy background.
- Never write CLOUD9 as plain text without the icon.
- Only on the laptop display and the phone start screen. Never a target, mascot, or the gun.
- The game name stays "Cloud Tap", with original art and characters.

Small text on the display and the start screen: "Fan-made hackathon project. Not affiliated with or endorsed by Cloud9 or JetBrains."

## Decisions

| Decision | Reason |
|---|---|
| Cloud9 blue, white, black | Matches the Cloud9 Esports brand colours, which the logo guidelines also use |
| Main buttons are Cloud9 blue with black text. Input boxes stay white | The palette stays blue, white and black. Orange is not in the Cloud9 palette |
| Lives: full is a black box, lost is an empty outline | The same on the phone, the laptop, and the black player bars, where the outline turns white |
| Error messages: black box with white text, shown only when there is an error | A failure is clear without adding a new colour |
| Press Start 2P for numbers and labels | The game is an arcade score chase. Long text uses the system font so it stays readable |
| Hard edges, no blur, 4 px blocks | Matches the pixel art |
| Moving the phone moves the ring, and one tap fires | Watchers see the player aim, and position decides the hit instead of timing |
| Without a motion sensor or HTTPS, the ring stays in the middle | The laptop and older phones can still play |
| The ring tightens on anything inside it, decoys included | It confirms the aim and never says what to shoot |
| One closing circle, on the next target only, decoys included | It shows when to tap and never what to tap |
| Level flight for the first 20 seconds | The player learns the timing before the directions |
| Frog in a raincoat (placeholder) | It cheers a new combo and laughs at mistakes, so watchers have something to laugh at |
| Big screen as a match broadcast | Grid, close-up and caption follow the most interesting player |
| Effects only on tap, hit and mistake | Everything else that moves is a target |
| Decoys (sun and storm) are black; targets are white | A player can tell at a glance what not to shoot, using only the Cloud9 palette |
| The sun decoy has clear rays and a stern face, not a friendly one | It reads as "do not shoot" at a glance |

Original art only, apart from the Cloud9 logo under the rules above. No JetBrains logos, weapons or characters.
