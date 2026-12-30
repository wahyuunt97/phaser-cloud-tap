# How to install Cloud Tap

Cloud Tap runs on your own computer. The computer is the server and shows the big screen. Phones join by scanning a QR code. You do not need to install anything else.

Bahasa Indonesia: [INSTALL.id.md](INSTALL.id.md)

## 1. Download

Open the [latest release](https://github.com/wahyuunt97/phaser-cloud-tap/releases/latest) and download one file:

| Your computer | File |
|---|---|
| Mac with Apple chip (M1 or newer) | `cloud-tap-mac-apple-silicon.zip` |
| Mac with Intel chip | `cloud-tap-mac-intel.zip` |
| Windows 64-bit | `cloud-tap-windows.zip` |

Not sure which Mac you have? Click the Apple menu, then **About This Mac**. "Chip: Apple M..." is Apple chip. "Processor: ... Intel" is Intel.

## 2. Start on a Mac

1. Double-click the zip to unzip it.
2. Open the folder and double-click **start.command**.
3. macOS will probably block it the first time, because the file is not signed. Click **Done**.
4. Open **System Settings**, then **Privacy & Security**. Scroll down and click **Open Anyway** next to the message about `start.command`.
5. Double-click **start.command** again.
6. If macOS asks whether to accept incoming network connections, click **Allow**, so phones can join.

A black Terminal window opens, then your browser shows the big screen.

## 2. Start on Windows

1. Right-click the zip and choose **Extract All**. Do not run the game from inside the zip.
2. Open the folder and double-click **start.bat**.
3. If you see "Windows protected your PC", click **More info**, then **Run anyway**.
4. If the firewall asks, allow access on **private networks**, so phones can join.

A black window opens, then your browser shows the big screen.

The Windows package has not been tested on a Windows computer yet. If something fails, please [open an issue](https://github.com/wahyuunt97/phaser-cloud-tap/issues) with the text from the black window.

## 3. Play

**With phones**

1. Connect the phone to the same Wi-Fi as the computer.
2. Scan the QR code on the big screen.
3. Type a name and tap **Play**.
4. Shoot the flying clouds. Do not shoot the suns or the storm clouds.

**Aim by moving the phone (Mac):** the game shows an "Aim by moving your phone" link. Your phone warns that the connection is not private, because the certificate is made by your own computer. Open the details and continue, then allow motion access.

**On Windows**, aiming by moving the phone works only with a public address (see below). Without it, the ring stays in the middle and you tap when a cloud crosses it.

**Without a phone:** click **Play on this laptop**, then press Space or click.

## 4. Stop

Close the black window.

## If something goes wrong

| Problem | What to try |
|---|---|
| The phone cannot open the page | Check both are on the same Wi-Fi. Guest and office networks often block devices from each other; a phone hotspot for the computer usually works |
| The browser opens but shows "can't connect" | Wait a few seconds and reload |
| The message says the port is already in use | Cloud Tap is already running. Close the other black window |
| The QR code shows the wrong address | Set `JOIN_URL` to the computer's Wi-Fi address before starting, for example `http://192.168.1.20:5080/` |
| The phone never asks for motion access | Use the "Aim by moving your phone" link, not the plain address |

## Public address (optional)

Lets phones join from any network. Install [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), open the start file in a text editor, and add `--public` after `server.mjs`. Anyone who has the address can open the game while it runs.

Scores are saved in the `data` folder next to the start file.
