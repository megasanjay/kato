# Kato

**A calm place to land every time you open a new tab.**

Most new tab pages are noisy: headlines, shortcuts, ads and suggestions you never asked for. Kato is the opposite. You see a calming wallpaper and the time, and everything else waits quietly until you need it.

Try it at **[kato.day](https://kato.day)**. It's free, and you can start without an account.

[![Kato - A calm new tab page with todos, habits and RSS | Product Hunt](https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1342921&theme=light&t=1796366372631)](https://www.producthunt.com/products/kato-4?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-kato-4)

## What you get

- **A calming wallpaper** that fills the screen and gently moves with your mouse, or with your finger as you drag on a phone. Kato switches between light and dark mode to suit it.
- **A clock**, big and clear, right in the middle.
- **To Do**: a simple list for today. Type a task, press Enter, done.
- **Habits**: tick off what you did each day, watch your streaks grow and see your whole year at a glance. You can save your year as an image or share it.
- **Notes**: little notes for anything you want to keep in view.
- **Pomodoro timer**: work in focused blocks with breaks in between. The countdown shows in your browser tab, so you can keep an eye on it from anywhere.
- **Countdowns**: count down to birthdays, trips and deadlines, including ones that repeat. Just describe it, like "Mom's birthday on June 12", and Kato fills in the details.
- **RSS reader**: follow up to 10 of your favourite blogs and news sites and see their latest 50 posts in one place, without the algorithm.
- **Fewer distractions** when you want them: one tap hides your tabs and leaves just the clock and wallpaper.

## On your phone

Kato works on your phone too, with a simpler layout made for small screens. Your To Do list, Habits, Countdowns and RSS feeds sit under the clock, and you swipe between them.

For the best experience, add Kato to your home screen. It then opens full screen, just like an app:

- **iPhone**: open [kato.day](https://kato.day) in Safari, tap the Share button, then "Add to Home Screen".
- **Android**: open [kato.day](https://kato.day) in Chrome, tap the menu, then "Add to home screen" or "Install app".

## Make it your new tab page

Kato is a website, not an extension, so it works in Chrome, Firefox, Safari, Edge and Brave. The [About page](https://kato.day/about) has short step-by-step instructions for each browser.

## Private by design

- **No email address needed.** Sign up with just a username and password.
- **No ads, no tracking cookies**, and your data is never sold or shared.
- **Two-factor authentication** with an authenticator app protects password changes and lets you reset a forgotten password. It isn't needed to log in.
- **You're in control.** Clear everything Kato saved on a device with one button, or delete your account and all of its data at any time.

Read the full [Privacy Policy](https://kato.day/privacy).

---

## For developers

Kato is built with Nuxt 4, Nuxt UI, TypeScript, Prisma, Kysely and PostgreSQL.

### Getting started

Install dependencies with pnpm:

```bash
pnpm install
```

Copy the example environment and fill in the values you need (`NUXT_APP_SECRET` is required for sign-in sessions):

```bash
cp .env.example .env
```

Start the local Postgres container if you want the bundled development database:

```bash
docker compose -f dev-docker-compose.yaml up -d
```

Generate the Prisma client and sync the schema:

```bash
pnpm prisma:generate
pnpm prisma:db:push
```

Start the development server:

```bash
pnpm dev
```

### Useful commands

```bash
pnpm lint
pnpm build
pnpm preview
pnpm scripts:generate:affirmations
pnpm scripts:generate:background:images
pnpm scripts:refresh:rss
```

### Project layout

- `app/`: pages, layouts, components, composables and styles. Phones get their own home layout (`components/main/MainMobileHome.vue`).
- `server/`: API routes, middleware, scheduled tasks and database utilities
- `scripts/`: jobs for affirmations, wallpapers and RSS feeds
- `prisma/`: Prisma schema and migrations
- `shared/`: code shared by the app and server, including the generated Prisma and Kysely clients
- `public/`: icons and the web app manifest that lets Kato be installed on a phone
