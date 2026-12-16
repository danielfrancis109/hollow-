# Hollow Run — App Store kit

Everything App Store Connect asks for, ready to paste.

## 1. One-time setup (about 15 minutes)

1. **App Store Connect API key** — appstoreconnect.apple.com → Users and Access → Integrations →
   App Store Connect API → Team Keys → **+**. Role: **Admin** (needed so the build can create its
   own signing certificate). Download the `.p8` file (you can only download it once) and note the
   **Key ID** and the **Issuer ID** shown above the list.
2. **Team ID** — developer.apple.com → Account → Membership details.
3. **GitHub secrets** — in this repo: Settings → Secrets and variables → Actions → New repository
   secret. Add:

   | Secret | Value |
   |---|---|
   | `APPLE_TEAM_ID` | your 10-character Team ID |
   | `ASC_KEY_ID` | the API Key ID |
   | `ASC_ISSUER_ID` | the Issuer ID |
   | `ASC_KEY_P8` | open the `.p8` file in a text editor and paste all of it |
   | `DOT_ENV` | the contents of your `.env` file (Supabase settings) |

   Nothing else to set: the build looks up the live Hollow Run app (App Store id 6808845340),
   reuses its bundle ID and ships the next version (e.g. live 1.2 → this build 1.3). To force a
   version, add `APP_VERSION` under the **Variables** tab.
4. **The update** — App Store Connect → Apps → Hollow Run → **+ Version or Platform** → iOS, and
   enter the same version number the build used (shown in the Actions log line "Shipping version …").

## 2. Build and upload

GitHub → **Actions** → **iOS App Store build** → **Run workflow**. It takes about 15–20 minutes
on a GitHub Mac. When it is green, the build appears in App Store Connect → TestFlight after
Apple finishes processing (usually 10–30 minutes). Install TestFlight on your iPhone to try it.

## 3. Store listing (copy and paste)

**Name:** Hollow Run
**Subtitle (30 max):** Chibi action RPG adventure

**Promotional text (170 max):**
Brave the Shadow Labyrinth, merge relics in the Hollow Bazaar and battle through 28 hand-painted
campaign levels. Switch between the painted look and the original 2D any time!

**Description:**
Hollow Run is a touch-first chibi action RPG. Pick up your sword or bow and fight through waves of
shadow beasts, towering bosses and a world that changes as you grow.

⚔ CAMPAIGN — 28 levels of fast, satisfying combat with hidden secrets and vault chests.
∞ SURVIVAL & SAVAGE — endless modes for when you just want to keep going.
🌀 SHADOW LABYRINTH — dash through ever-changing mazes, grab power-ups (magnet, shield, gold
rush, bomb…), smash cracked walls for shortcuts, hunt the shadows and earn three-star clears.
🧩 HOLLOW BAZAAR — merge supplies into rare relics, serve VIP and express customers, and send
your caravan to seven far-off markets.
🦸 GROW YOUR HERO — level up, evolve through new forms, unlock weapons, companions and powers.
🎨 TWO LOOKS — play in the hand-painted style or switch to the original 2D game in one tap.

No account needed: your progress is saved on your device. No ads, no tracking.

**Keywords (100 max):**
rpg,action,chibi,hero,dungeon,maze,labyrinth,merge,survival,roguelike,sword,bow,boss,fantasy

**Category:** Games → Action (secondary: Role Playing)
**Support URL / Marketing URL:** your website
**Privacy Policy URL:** https://claude.ai/artifact/NUPi6tGZ58ojbDisY86AAm (open it, Share → make it public first). The same page is in `store/privacy-policy.html` if you would rather host it on your own website.
**Copyright:** 2026 (your name or company)

## 4. Screenshots

Upload from `store/screenshots/`:
- **iPhone 6.9" display:** `iphone-6.9/` (1320 × 2868)
- **iPad 13" display:** `ipad-13/` (2064 × 2752)

Order: menu, battle, labyrinth, bazaar.

## 5. App Privacy (the questionnaire)

- Do you or your third-party partners collect data from this app? **No** → "Data Not Collected".

The app has no sign-in, no ads, no analytics and no tracking; all progress is stored on the device.

## 6. Age rating questionnaire

Answer **Infrequent/Mild** for *Cartoon or Fantasy Violence*, **None** for everything else,
no in-app purchases, no gambling, no user-generated content, no unrestricted web access.
Expected rating: **9+**.

## 7. What's New in This Version

Version 1.1.1:

> New app icon! The Style switch on the main menu now lets you play in the hand-painted look or
> switch to the original 2D game any time. Bug fixes and polish.

Previous (1.1), for reference:

> A big update! Hollow Run now runs fully on your device and works offline. New hand-painted look
> (switch back to classic 3D any time from the menu), a reworked Hollow Bazaar with VIP customers,
> express orders and a caravan journey, and a Shadow Labyrinth packed with dashes, power-ups,
> chests, traps, teleporters and three-star rounds. Sign-in is no longer needed: your progress is
> now saved on your device.
>
> Please note: this update starts everyone on a fresh adventure, so earlier progress does not carry
> over. Thank you for playing!

## 8. Review notes (App Review Information)

> No login is required. Tap PLAY NOW, then Campaign to start. The Style switch on the main menu
> swaps between the painted look and the original 2D game. All progress is stored locally on the device.

Sign-in required: **No**. Then press **Add for Review → Submit**.
