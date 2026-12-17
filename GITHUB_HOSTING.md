# Host FinPilot on GitHub Pages

**Correct live URL (note the `0`):**

**https://jaganraj2110.github.io/finpilot/**

Wrong: `jaganraj211.github.io` (missing `0`)  
Right: `jaganraj2110.github.io`

Repo: https://github.com/jaganraj2110/finpilot

---

## Enable Pages (required once — site 404s until this is done)

1. Sign in as **jaganraj2110**
2. Open: https://github.com/jaganraj2110/finpilot/settings/pages
3. Under **Build and deployment**:
   - **Source:** Deploy from a branch
   - **Branch:** `main`
   - **Folder:** `/public`
4. Click **Save**
5. Wait 1–2 minutes
6. Open: https://jaganraj2110.github.io/finpilot/

Login: `admin` / `admin123`

---

## Update code later

```powershell
cd E:\fin_v1
git add -A
git commit -m "Update FinPilot"
git push
```
