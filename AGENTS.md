# AGENTS.md — RateStuff

This file is for agents (AI coding assistants, LLMs working on this repo) to understand the project before making changes.

---

## What this project is

**RateStuff** is a personal review and rating web application. The owner can rate anything — coffees, films, books, restaurants — organised into categories. It is primarily consumed via its HTTP API by LLM agents and curl, with a read-mostly browser UI built in Handlebars.

There is **one user** (the owner). Authentication is handled via:
- **API**: `Authorization: Bearer <api-key>` header
- **Browser**: password → session cookie

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Runtime | Node.js (plain JavaScript, no TypeScript) |
| Framework | Express.js |
| Templating | express-handlebars (`.hbs` files, server-rendered, zero client-side JS) |
| Database | SQLite via `better-sqlite3` |
| Query builder | Knex.js |
| Auth | bcryptjs (password hash in `auth.json`) |
| File uploads | multer (images stored in `uploads/`) |
| Password / key setup | `scripts/set-password.js` |

---

## Project structure

```
ratestuff/
├── AGENTS.md                       ← you are here
├── README.md                       ← human-facing setup guide
├── public/                         ← publicly served files (GET /public/*)
│   └── api.md                      ← LLM-facing API reference (point agents here)
├── uploads/                        ← user-uploaded images (served at /uploads/*)
├── data/
│   └── ratestuff.db                ← SQLite database (gitignored)
├── auth.json                       ← bcrypt password hash (gitignored)
├── .env                            ← PORT, SESSION_SECRET, API_KEY (gitignored)
├── .env.example                    ← template for .env
├── knexfile.js                     ← Knex config for dev + production
├── package.json
├── scripts/
│   └── set-password.js             ← `npm run set-password` — hashes password, generates API key
└── src/
    ├── server.js                   ← entry point — starts HTTP server
    ├── app.js                      ← Express app setup (middleware, routes, error handlers)
    ├── config/
    │   └── database.js             ← Knex singleton (auto-creates data/ dir)
    ├── helpers/
    │   └── handlebars.js           ← Handlebars helpers: ratingIcons, formatDate, eq, pluralize, json
    ├── middleware/
    │   ├── auth.js                 ← requireApiAuth, requireWebAuth, verifyPassword
    │   └── upload.js               ← multer instance (10 MB, image types only)
    ├── db/
    │   ├── migrations/
    │   │   └── 001_initial.js      ← creates categories, targets, reviews tables
    │   └── seeds/
    │       └── 001_coffee_category.js  ← seeds the Coffee category (bean icon)
    ├── routes/
    │   ├── api/
    │   │   ├── index.js            ← mounts /api/categories, /api/targets, /api/reviews
    │   │   ├── categories.js       ← CRUD for categories
    │   │   ├── targets.js          ← CRUD + batch for targets
    │   │   └── reviews.js          ← CRUD + batch for reviews
    │   └── web/
    │       └── index.js            ← browser routes: /, /login, /:category, /:category/:target
    ├── views/
    │   ├── layouts/
    │   │   └── main.hbs            ← HTML shell, loads style.css, includes {{> nav}}
    │   ├── partials/
    │   │   ├── nav.hbs             ← site header / nav bar
    │   │   └── review-card.hbs     ← reusable review card (used on home feed)
    │   ├── home.hbs                ← homepage: category pills + recent reviews grid
    │   ├── category.hbs            ← category page: targets grid with avg scores
    │   ├── target.hbs              ← target detail: full review list
    │   ├── login.hbs               ← password form
    │   └── error.hbs               ← generic error page
    └── public/
        └── css/
            └── style.css           ← single stylesheet — dark theme, no frameworks
```

---

## Data model

```
categories
  id          INTEGER PK
  name        TEXT
  slug        TEXT UNIQUE          ← auto-generated from name via slugify
  description TEXT
  rating_icon TEXT  DEFAULT 'star' ← star | bean | heart | circle
  max_rating  INTEGER DEFAULT 5
  created_at, updated_at

targets                            ← the thing being reviewed (a coffee, a film, …)
  id          INTEGER PK
  name        TEXT
  slug        TEXT                 ← unique within a category
  category_id INTEGER FK → categories.id
  description TEXT
  image_path  TEXT                 ← filename only (relative to uploads/)
  metadata    TEXT                 ← free-form JSON string
  created_at, updated_at

reviews
  id          INTEGER PK
  target_id   INTEGER FK → targets.id  (CASCADE DELETE)
  category_id INTEGER FK → categories.id
  score       INTEGER              ← 1..category.max_rating (validated server-side)
  comment     TEXT
  image_path  TEXT                 ← filename only (relative to uploads/)
  reviewed_at DATETIME             ← can be backdated; defaults to now
  created_at, updated_at
```

**Invariants to preserve:**
- `score` must be an integer in `[1, category.max_rating]`.
- A target's `slug` is unique within its category (not globally).
- Deleting a target cascades to its reviews. Deleting a category is blocked if targets exist.

---

## npm scripts

| Command | Effect |
|---------|--------|
| `npm start` | Start the server (`node src/server.js`) |
| `npm run dev` | Start with `--watch` (auto-restart) |
| `npm run migrate` | Run pending Knex migrations |
| `npm run migrate:rollback` | Roll back the last migration batch |
| `npm run seed` | Run seed files (idempotent — skips existing data) |
| `npm run set-password` | Interactive prompt: set password + generate API key |
| `npm run setup` | `migrate` + `set-password` in one step |

---

## Coding conventions

- **Pure JavaScript** — no TypeScript, no transpilation.
- **No client-side JavaScript** — all UI is server-rendered Handlebars. Do not add `<script>` tags or bundle steps.
- **No ORM** — use Knex query builder directly. Models live inside route handlers.
- **Error handling** — route handlers use `try/catch` and `next(err)`. The global error handler in `app.js` decides JSON vs HTML response based on whether the path starts with `/api`.
- **API responses** always wrap data: `{ "data": … }` for success, `{ "error": "…" }` for failures.
- **Batch endpoints** return HTTP 207 with `{ "data": […], "errors": […] }` — process each item individually, accumulate results.
- **File uploads** — multer puts files in `uploads/`. Store only the `filename` (not the full path) in the database. Files are served at `/uploads/<filename>`.
- **Slugs** — generated with `slugify(name, { lower: true, strict: true })`. Never accept a slug from the client for new records; always derive it from the name.
- **Migrations** — sequential numeric prefix (`001_`, `002_`, …). Never edit an existing migration; add a new one.

---

## Adding a new category

```bash
curl -X POST http://localhost:3000/api/categories \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name":        "Films",
    "description": "Movies, short films, documentaries.",
    "rating_icon": "star",
    "max_rating":  5
  }'
```

No code changes needed — categories are data, not code.

## Adding a new Handlebars helper

1. Add the function to `src/helpers/handlebars.js`.
2. Use it in any `.hbs` file as `{{helperName arg1 arg2}}`.
3. For HTML output use `{{{helperName …}}}` (triple-stash) and wrap the return value in `new Handlebars.SafeString(…)`.

## Adding a new migration

```bash
# Create the file manually:
# src/db/migrations/002_your_description.js
# Then run:
npm run migrate
```

## Adding a new route

- **API route**: add a file under `src/routes/api/` and mount it in `src/routes/api/index.js`.
- **Web route**: add handlers to `src/routes/web/index.js` and a corresponding `.hbs` view.

---

## Files never to commit

- `auth.json` — bcrypt password hash
- `.env` — secrets (API_KEY, SESSION_SECRET)
- `data/` — SQLite database
- `uploads/` — user images
- `node_modules/`

All of the above are in `.gitignore`.

---

## LLM API reference

The full API reference for making HTTP calls is served at runtime:

```
GET http://localhost:3000/public/api.md
```

Or read the file directly at `public/api.md`.
