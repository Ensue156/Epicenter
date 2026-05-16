# Epicenter Launch Guide

This guide assumes you are not a developer and want the fastest path to seeing the app running.

## Part A — Run it on your computer

### Step 1 — Install Node.js

Download and install the LTS version of Node.js from the official Node.js website.

After installing, open Terminal or PowerShell and check:

```bash
node -v
npm -v
```

If both commands print version numbers, you are ready.

### Step 2 — Open the project folder

Unzip the folder. Then open Terminal/PowerShell and go into the folder.

Mac example:

```bash
cd ~/Desktop/epicenter-launch-pack
```

Windows example:

```powershell
cd $HOME\Desktop\epicenter-launch-pack
```

### Step 3 — Start the app

```bash
npm start
```

### Step 4 — Open the app

Go to:

```text
http://localhost:3000
```

### Step 5 — Create a room

- Enter your name.
- Enter a room title.
- Leave video URL blank for the easiest first test.
- Click Create watch room.
- Click Copy link.

### Step 6 — Test two viewers

Open the copied link in another browser tab. Post comments from both tabs.

If both tabs update, the core app is working.

---

## Part B — Put it online

The local version works on your computer. To invite people anywhere, deploy it online.

The simplest path is Render:

1. Create a GitHub account if you do not have one.
2. Create a new GitHub repository.
3. Upload every file from this folder.
4. Create a new Render Web Service.
5. Connect the GitHub repository.
6. Use `npm start` as the Start command.
7. Deploy.

Render will give you a public URL. That URL becomes your MVP launch link.

---

## Part C — What to test before sharing publicly

Use this checklist:

- Create a room.
- Join the room from a second tab.
- Post comments.
- Use spoiler shield.
- Use +10s / -10s.
- Click Play room and Pause room.
- Reload the page and confirm comments remain.
- Create a YouTube room.
- Create a manual sync room for Netflix/Hulu/Tubi/etc.

---

## Common issues

### Terminal says node is not found

Node.js is not installed correctly or your terminal was opened before installation finished. Close Terminal/PowerShell and reopen it.

### Browser says site cannot be reached

Make sure `npm start` is still running. Do not close the terminal window while testing locally.

### Friends cannot open my localhost link

`localhost` only works on your computer. Deploy online first, then send the online URL.

### YouTube does not sync automatically

This MVP embeds YouTube, but YouTube clock control is intentionally manual in this version. Direct `.mp4` video can sync more tightly.

### Netflix/Hulu do not embed

Most major streaming services block embedding and direct overlay integration. Use manual sync mode for those platforms.
