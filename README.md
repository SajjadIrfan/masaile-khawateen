# TuhrTrack

Offline-first Hanafi Fiqh Progressive Web App (PWA) for calculating **Haiz**, **Nifas**, **Isqaat (Miscarriage)**, and **Istihaza** rulings in **Roman Urdu**, **English**, and **Urdu (RTL)**.

- **Live URL:** https://sajjadirfan.github.io/masaile-khawateen/
- **Repository:** https://github.com/SajjadIrfan/masaile-khawateen

---

## Features

- **Haiz Calculator:** Strict Gregorian date validation, optional exact `HH:MM` start/end time (`72h` min / `240h` max, capped at 10 days when exact hours <= 240h), previous habit (`Pichli Aadat`), purity days (`Tuhr`), `Tuhr-e-Fasid` (<15 days) and `Istimrar` complex-case protection.
- **Advanced Previous Cycle (`<details>`):** Previous Haiz start/end dates, auto-calculated purity with mismatch cross-check, and `Aadat-e-Tuhr` (`15–365` days) comparison.
- **Nifas Calculator:** Up to 40 days / `960h`, previous Nifas habit, optional exact times, and `Istimrar` flagging.
- **Isqaat (Miscarriage) Calculator:** Mandatory 3-option limb formation status (`formed` -> Nifas rules, `unformed` -> Haiz/Istihaza rules, `unsure` -> Mufti consultation required).
- **Ramadan Qaza Roza Counter:** Optional Ramadan toggle with override count validation (`0 <= override <= primaryDays`) and Fajr-to-Maghrib note.
- **Cycle Case Analyzer (Tafseeli Hisaab):** 100% offline rule-based parser supporting English, Roman Urdu, and Urdu script (`جنوری`–`دسمبر`, Urdu/Eastern Arabic digits, numeric & cross-month ranges, clause-level delivery detection, year-rollover safety).
- **Monthly Grid Calendar:** Full 7-column grid synced with all saved History records and Bookmarks, Today button, Purity (`Tuhr`) & short purity (`<15`) indicators, complex-case striped warning cells, and optional Hijri day numbers (`-1 / 0 / +1` offset).
- **Mufti / Aalima Anonymous Share:** Copy Summary (with WebView fallback) and WhatsApp share link (`https://wa.me/?text=...`).
- **3 Languages (100% Key Parity):** Roman Urdu (LTR), English (LTR), and Urdu (RTL, `Noto Nastaliq Urdu` cached offline after first visit with graceful local fallbacks).
- **Local Privacy PIN Lock (4–6 digits):** Random salt + SHA-256 hash via `crypto.subtle`, persistent progressive lockout across reloads (`30s / 2m / 5m`), and double-confirmed *Forgot PIN? Erase All Local Data* reset.
- **Local JSON Backup (Export / Import):** Exports `hanafi-calc-backup-YYYY-MM-DD.json` (excluding PIN hash/salt). Import enforces `<= 2 MB`, validates JSON schema/ISO dates, and supports **Merge** (with unique ID regeneration) or **Replace**.
- **Offline PWA & Safe Updates:** Network-First same-origin Service Worker (`tuhrtrack-v1`), persistent font cache (`taharah-fonts-v1`), and non-intrusive *Update available — Reload* banner.
- **Hidden Browser Bar:** Configured with `display: "standalone"` and `display_override: ["standalone", "fullscreen"]` so the Chrome address bar is hidden when installed as a PWA.

---

## Privacy & Security Disclaimer

- All data is stored strictly locally in your browser's `localStorage`. No servers, no cloud sync, no external AI APIs, no ads, and no trackers.
- The **4–6 digit PIN Lock** is a **local screen lock only**. Records in browser storage are **not encrypted** against someone with direct device or DevTools access.

---

## Android TWA / Digital Asset Links Note

If you package this PWA into an Android APK/TWA via PWABuilder:
- **Do NOT** put `.well-known/assetlinks.json` inside this subpath repository (`masaile-khawateen`).
- For Chrome address-bar removal, host `assetlinks.json` at the **root user-site repository**:
  `https://sajjadirfan.github.io/.well-known/assetlinks.json` (repo: `SajjadIrfan/SajjadIrfan.github.io`).

---

## Local Testing

Open `index.html` over HTTP (required for Service Worker & `crypto.subtle`), for example:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

### Regenerating Icons From a Custom Source Image

Place a square `source-icon.png` in the repo root and run:

```bash
python scripts/build_icons.py
```

---

## Important Fiqh Disclaimer

This application provides preliminary calculations based on standard Hanafi fiqh principles. For complex situations (such as *Tuhr-e-Fasid*, *Istimrar*, *Ma'roofah / Mudarribah* splits, or uncertain Isqaat), always consult a qualified Mufti or Aalima.
