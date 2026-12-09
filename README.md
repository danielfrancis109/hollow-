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
- **Hollow Run (original 3D)** is one tap away: the **Style** switch on the main menu flips between
  🎨 Painted and 🧊 Original 3D (the page reloads; the choice is remembered). You can also link straight
  to it with `?look=3d`. Set `VITE_PAINTED=0` at build time to make 3D the default instead.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
