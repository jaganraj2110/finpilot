# FinPilot — Money Lending App

Offline money lending app: login, customers, loans, daily collection, due & profit.

## Host on GitHub Pages

See **`GITHUB_HOSTING.md`** for full steps.

Repo: [jaganraj2110/finpilot](https://github.com/jaganraj2110/finpilot)  

**Live URL:** https://jaganraj2110.github.io/finpilot/  
(Use `jaganraj2110` — not `jaganraj211`)

**Important:** Enable Pages once: Settings → Pages → Branch `main` → Folder **/docs** → Save.  
(GitHub only allows `/` or `/docs`, not `/public`.)  
Or run `ENABLE_PAGES.bat`.

## Daily use on this PC (no Command Prompt)

1. Double-click `Create Desktop Shortcut.vbs` (once)
2. Open **FinPilot** from your Desktop every day

Or double-click `Open FinPilot.vbs`.

- Login: `admin` / `admin123`
- App folder: `E:\fin_v1\public\`
- Details: see `HOW_TO_USE.md`

## Optional old server mode

```powershell
cd E:\fin_v1
npm start
```

Only needed if you still want the Node/API version. Daily use should use the desktop shortcut instead.
