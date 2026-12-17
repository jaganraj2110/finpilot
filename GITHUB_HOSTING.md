# Host FinPilot on GitHub Pages (github.io)

Your app files are in the `public` folder. GitHub Pages will serve that folder.

## Option A — Fastest (recommended)

### 1. Create a public repo
1. Open https://github.com/new  
2. Repository name: `finpilot`  
3. Visibility: **Public**  
4. Do **not** add README / .gitignore / license  
5. Create repository  

### 2. Push this project
In PowerShell:

```powershell
cd E:\fin_v1
git add -A
git commit -m "Publish FinPilot for GitHub Pages"
git remote remove origin 2>$null
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/finpilot.git
git push -u origin main
```

Replace `YOUR_GITHUB_USERNAME` with your GitHub username (for example `sysraam`).

### 3. Turn on Pages
1. Open the repo on GitHub  
2. **Settings** → **Pages**  
3. Under **Build and deployment**:
   - Source: **GitHub Actions**  
4. Wait for the workflow **Deploy FinPilot to GitHub Pages** to finish (Actions tab)

### 4. Open your app
After 1–2 minutes:

`https://YOUR_GITHUB_USERNAME.github.io/finpilot/`

---

## Option B — Deploy from /public folder (no Actions)

1. **Settings** → **Pages**  
2. Source: **Deploy from a branch**  
3. Branch: `main`  
4. Folder: `/public`  
5. Save  

URL is the same: `https://YOUR_GITHUB_USERNAME.github.io/finpilot/`

---

## Phone install
1. Open the github.io link in Chrome  
2. Menu → **Install app** / **Add to Home screen**  

Login: `admin` / `admin123`

Data stays on each device (browser storage). Use **Backup** in the app regularly.
