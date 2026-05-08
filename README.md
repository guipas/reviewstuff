# RateStuff

A personal review and rating app. Rate anything — coffees, films, books, restaurants — organised by category. Built with Node.js, Express, Handlebars, SQLite (via Knex), and zero front-end JavaScript.

## Setup

```bash
npm install
npm run setup        # runs migrations + prompts for password
```

`npm run setup` will:
1. Create the SQLite schema (`data/ratestuff.db`)
2. Ask for your password → save a bcrypt hash to `auth.json`
3. Generate a random API key → save it to `.env`

Copy `.env.example` to `.env` before running if you want to customise `PORT` or `SESSION_SECRET`.

## Running

```bash
npm start            # production
npm run dev          # development (auto-restart on file changes)
```

The app runs on `http://localhost:3000` by default.

## API

All write endpoints require a Bearer token:

```
Authorization: Bearer <your-api-key>
```

The API key is shown once during `npm run set-password` and written to `.env`.

### Quick start with curl

```bash
KEY="your-api-key-here"

# Create a target (item to review)
curl -X POST http://localhost:3000/api/targets \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "Blue Bottle Coffee", "category": "coffee"}'

# Post a review  (use the id returned above)
curl -X POST http://localhost:3000/api/reviews \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"target_id": 1, "score": 4, "comment": "Lovely single origin, clean finish."}'

# Batch-create targets
curl -X POST http://localhost:3000/api/targets/batch \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"targets": [{"name": "Onyx Coffee Lab", "category": "coffee"}, {"name": "Intelligentsia", "category": "coffee"}]}'

# List reviews for a category
curl http://localhost:3000/api/reviews?category=coffee
```

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/categories` | List all categories |
| POST | `/api/categories` | Create a category |
| GET | `/api/categories/:slug` | Get category + its targets |
| PUT | `/api/categories/:slug` | Update a category |
| DELETE | `/api/categories/:slug` | Delete a category |
| GET | `/api/targets` | List targets (`?category=<slug>&slug=<slug>`) |
| POST | `/api/targets` | Create a target (supports `image` file upload) |
| POST | `/api/targets/batch` | Batch-create targets |
| GET | `/api/targets/:id` | Get target + its reviews |
| PUT | `/api/targets/:id` | Update a target |
| DELETE | `/api/targets/:id` | Delete a target |
| GET | `/api/reviews` | List reviews (`?category=<slug>&target=<id>`) |
| POST | `/api/reviews` | Create a review (supports `image` file upload) |
| POST | `/api/reviews/batch` | Batch-create reviews |
| GET | `/api/reviews/:id` | Get a review |
| PUT | `/api/reviews/:id` | Update a review |
| DELETE | `/api/reviews/:id` | Delete a review |

### Image uploads

Send `multipart/form-data` with a field named `image`:

```bash
curl -X POST http://localhost:3000/api/reviews \
  -H "Authorization: Bearer $KEY" \
  -F "target_id=1" \
  -F "score=5" \
  -F "comment=Perfect." \
  -F "image=@/path/to/photo.jpg"
```

Uploaded files are served at `/uploads/<filename>`.

## Browser

| URL | Page |
|-----|------|
| `/` | Home — recent reviews across all categories |
| `/<category>` | Category page — all rated items |
| `/<category>/<item>` | Item detail — all reviews for that item |
| `/login` | Log in (session cookie) |
| `/logout` | Log out |

## Categories

Each category has a `rating_icon` field that controls the displayed glyph:

| Value | Glyph |
|-------|-------|
| `star` | ★ ☆ (default) |
| `bean` | ◉ ○ |
| `heart` | ♥ ♡ |
| `circle` | ● ○ |

The seeded **Coffee** category uses `bean`. You can add more categories via the API.

## Resetting your password / API key

```bash
npm run set-password
```
