# Host FinPilot on GitHub Pages (github.io)

Repo: [jaganraj2110/finpilot](https://github.com/jaganraj2110/finpilot)

Your app files are in the `public` folder. GitHub Pages will serve that folder.

## Push / update code

```powershell
cd E:\fin_v1
git add -A
git commit -m "Update FinPilot"
git push -u origin main
```

Remote is already set to:

`https://github.com/jaganraj2110/finpilot.git`

## Turn on Pages

1. Open https://github.com/jaganraj2110/finpilot  
2. **Settings** → **Pages**  
3. Under **Build and deployment**:
   - Source: **GitHub Actions**  
4. Wait for the workflow **Deploy FinPilot to GitHub Pages** to finish (**Actions** tab)

Or use:
- Source: **Deploy from a branch**
- Branch: `main`
- Folder: `/public`

## App URL

After 1–2 minutes:

**https://jaganraj2110.github.io/finpilot/**

## Phone install

1. Open the github.io link in Chrome  
2. Menu → **Install app** / **Add to Home screen**  

Login: `admin` / `admin123`

Data stays on each device (browser storage). Use **Backup** in the app regularly.
