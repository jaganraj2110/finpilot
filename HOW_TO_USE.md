# FinPilot — Use like a normal app (no Command Prompt)

## On this Windows PC (recommended)

1. Double-click **`Create Desktop Shortcut.vbs`** once  
2. On Desktop, double-click **FinPilot** every day  

Or double-click **`Open FinPilot.vbs`** directly.

Login: `admin` / `admin123`

Data is saved in the browser on this PC (offline). Use **Backup data** in the app sidebar regularly.

---

## On Android phone (like an APK icon)

A Play Store APK needs Android Studio build tools. Closest daily experience without that:

### Option A — Install as app from Chrome (looks like APK)

1. Copy the `public` folder to your phone, **or** open the same files from a shared link / local host  
2. In Chrome: open `index.html`  
3. Menu → **Install app** / **Add to Home screen**  
4. FinPilot icon appears like an installed app  

> Tip: For easiest phone install, host the `public` folder once (GitHub Pages / Netlify) then Install app from Chrome. Data stays on that phone’s browser storage.

### Option B — Real `.apk` file later

We can package this as a Capacitor Android APK if you install Android Studio. Say if you want that next.

---

## Important about storage

| Place | What is stored |
|-------|----------------|
| This PC browser | Customers, loans, collections (localStorage) |
| Phone browser / installed PWA | Separate copy on that device |
| GitHub | Code only — not live customer data |

Backup often from the sidebar so you never lose lending records.
