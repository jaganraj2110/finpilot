# Firebase setup for FinPilot sync (phone ↔ PC)

Do this once so data syncs between devices.

## 1. Create Firebase project
1. Open https://console.firebase.google.com/
2. **Add project** → name it e.g. `finpilot-sync`
3. Disable Google Analytics if you want (optional) → Create

## 2. Create Realtime Database
1. Build → **Realtime Database** → Create Database  
2. Start in **test mode** first (or use the rules below)  
3. Pick a region → Enable  
4. Copy the database URL (looks like `https://xxxx-default-rtdb.firebaseio.com`)

## 3. Enable Anonymous Auth
1. Build → **Authentication** → Get started  
2. Sign-in method → **Anonymous** → Enable → Save  

## 4. Database rules
In Realtime Database → **Rules**, paste:

```json
{
  "rules": {
    "finpilot": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

Publish.

## 5. Register a Web app
1. Project settings → Your apps → **Web** (`</>`)  
2. Nickname: FinPilot  
3. Copy the `firebaseConfig` values  

## 6. Paste into FinPilot
Edit both:
- `public/js/firebase-config.js`
- `docs/js/firebase-config.js`

Replace all `YOUR_...` values with your Firebase config.

## 7. Deploy
```powershell
cd E:\fin_v1
.\SYNC_DOCS.bat
git add -A
git commit -m "Enable FinPilot cloud sync"
git push
```

Wait 1–2 minutes, then hard-refresh phone and PC.

## 8. Check
Login on phone and PC. Create a customer on one device — within a few seconds it should appear on the other (or after refresh).

A green **Cloud sync on** chip appears in the sidebar when connected.
