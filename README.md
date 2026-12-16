# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Which version builds

This repo holds both versions of the game in one codebase:

- **Hollow Run Hero (painted 2.5D)** is the default. `npm run dev` and `npm run build` give you this one.
- **Hollow Run (original 2D)** is one tap away: the **Style** switch on the main menu flips between
  🎨 Painted and 🕹 Original 2D, the original flat top-down game (the page reloads; the choice is
  remembered). You can also link straight to it with `?look=2d` (an old `?look=3d` link opens
  Original 2D too). These are the only two looks: there is no 3D view and no camera picker in
  Settings. Set `VITE_PAINTED=0` at build time to make Original 2D the default instead.

## iOS app (App Store)

**No Mac needed:** the GitHub Action `iOS App Store build` builds, signs and uploads the app for
you. Setup, store listing text, screenshots and privacy answers are in
[`store/APP_STORE.md`](store/APP_STORE.md).

To build on your own Mac instead:

The iOS app bundles the whole game (no website needed, works offline). You need a Mac with Xcode
and an Apple Developer account.

```sh
npm i
cp .env.example .env   # fill in the Supabase values
npm run build:ios      # builds the game into dist-ios and copies it into the Xcode project
open ios/App/App.xcodeproj
```

In Xcode: pick your Team under Signing & Capabilities, then Product → Archive → Distribute App →
App Store Connect.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
