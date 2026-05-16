# Epicenter Launch Pack

Epicenter is a runnable MVP for a second-screen watch-room app: timestamped comments, room links, manual stream sync, spoiler-shielded comments, direct-video support, YouTube embedding, and a simple moment-spike timeline.

This version is intentionally built with **zero npm package dependencies** so it is easy to launch. You only need Node.js.

## What this MVP does

- Create a watch room with a shareable room code/link
- Post live comments tied to the current room timestamp
- Hide spoilers until a viewer clicks reveal
- Sync a room clock for external services like Netflix, Hulu, Tubi, Kick, DirecTV, etc.
- Embed YouTube links when possible
- Play direct `.mp4`, `.webm`, or `.ogg` URLs in the page
- Show a moment map where comment spikes happen
- Save rooms/comments locally in `data/db.json`

## What this MVP does not do yet

- It does not bypass Netflix, Hulu, YouTube, or any streamer restrictions.
- It does not scrape protected video streams.
- It does not provide login/accounts yet.
- It does not include a production database yet.

The safest launch path is to use this as a legal second-screen experience first, then add approved integrations or a browser extension later where platform terms allow it.

---

## Local launch instructions

### 1. Install Node.js

Install the **LTS** version of Node.js from nodejs.org.

### 2. Unzip the project

Unzip `epicenter-launch-pack.zip` somewhere easy, such as your Desktop.

### 3. Open Terminal in the project folder

On Mac:

```bash
cd ~/Desktop/epicenter-launch-pack
```

On Windows PowerShell, it may look like:

```powershell
cd $HOME\Desktop\epicenter-launch-pack
```

### 4. Start the app

```bash
npm start
```

You should see:

```text
Epicenter is running at http://localhost:3000
```

### 5. Open it

Open this in your browser:

```text
http://localhost:3000
```

Create a room, copy the room link, and send it to someone on the same network or use an online deployment for public sharing.

---

## Public launch on Render

This app can be deployed as a simple Node web service.

### 1. Create a GitHub repo

Upload the entire `epicenter-launch-pack` folder to a new GitHub repository.

### 2. Create a Render Web Service

In Render:

- New → Web Service
- Connect your GitHub repo
- Runtime: Node
- Build command: leave blank or use `npm install`
- Start command: `npm start`

### 3. Open the Render URL

Render will give you a public URL. Open it and create a room. That public URL is the link you can send to friends.

---

## Recommended first test

1. Start the app locally.
2. Create a room called `Test Movie Night`.
3. Leave video URL blank for manual mode.
4. Click `Play room`.
5. Post a few comments.
6. Copy the link and open it in a second browser tab.
7. Confirm the comments and clock show up in both tabs.

---

## File map

```text
epicenter-launch-pack/
  server.js                 Node server + API + realtime room events
  package.json              Run scripts and Node version requirement
  public/
    index.html              App shell
    styles.css              Full UI styling
    app.js                  Frontend logic
    manifest.json           Basic PWA metadata
  data/
    .gitkeep                Placeholder; real database becomes data/db.json
  docs/
    LAUNCH_GUIDE.md         Step-by-step beginner instructions
    PRODUCT_BRIEF.md        Product direction and next versions
    TECHNICAL_OVERVIEW.md   How the MVP works internally
  extension/
    README.md               Optional browser extension notes for later
```

---

## Next build steps

Best next upgrades:

1. Add user accounts and profiles.
2. Move `data/db.json` to Postgres or Supabase.
3. Add persistent scheduled watch events.
4. Add friend lists and private/public rooms.
5. Build a Chrome extension for supported video pages.
6. Add moderation tools and reporting.
7. Add mobile install prompts and push notifications.

