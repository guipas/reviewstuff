# RateStuff — LLM API Reference

This document is intended to be shared with LLMs (e.g. via a system prompt or in-context reference).
Point the model to this URL: `http://localhost:3000/public/api.md`

---

## Authentication

All **write** operations (POST, PUT, DELETE) require an API key sent as a Bearer token:

```
Authorization: Bearer <your-api-key>
```

The key is generated once via `npm run set-password` and stored in `.env` as `API_KEY`.
Read operations (GET) are public.

---

## Base URL

```
http://localhost:3000
```

---

## Data model

```
Category
  id, name, slug, description, rating_icon, max_rating

Target   (the thing being reviewed — a coffee, film, book, …)
  id, name, slug, category_id, description, image_path, metadata

Review
  id, target_id, category_id, score, comment, image_path, reviewed_at
```

`rating_icon` controls the symbol shown in the UI: `star` ★, `bean` ◉, `heart` ♥, `circle` ●.
`max_rating` is the top of the scale (default 5).
`score` must be an integer in `[1, max_rating]`.
`reviewed_at` is an ISO-8601 datetime string and can be backdated.

---

## Categories

### List all categories
```
GET /api/categories
```
Response: `{ "data": [ { id, name, slug, description, rating_icon, max_rating, … } ] }`

### Get a single category (with its targets)
```
GET /api/categories/:slug
```

### Create a category
```
POST /api/categories
Authorization: Bearer <key>
Content-Type: application/json

{
  "name":        "Coffee",          // required
  "description": "...",             // optional
  "rating_icon": "bean",            // optional — star|bean|heart|circle (default: star)
  "max_rating":  5                  // optional — integer (default: 5)
}
```
The `slug` is auto-generated from `name`.

### Update a category
```
PUT /api/categories/:slug
Authorization: Bearer <key>
Content-Type: application/json

{ "description": "Updated description.", "rating_icon": "heart" }
```

### Delete a category
```
DELETE /api/categories/:slug
Authorization: Bearer <key>
```

---

## Targets

Targets are items to be reviewed (a specific coffee, a film, a restaurant, …).

### List targets
```
GET /api/targets[?category=<slug>&slug=<slug>&limit=50&offset=0]
```

### Get a single target (with its reviews)
```
GET /api/targets/:id
```

### Create a target (JSON)
```
POST /api/targets
Authorization: Bearer <key>
Content-Type: application/json

{
  "name":        "Blue Bottle Coffee",   // required
  "category":    "coffee",               // required — category slug
  "description": "Oakland roaster.",     // optional
  "metadata":    "{\"origin\":\"Ethiopia\"}"  // optional — free-form JSON string
}
```

### Create a target (with image)
Send `multipart/form-data` with the same fields plus:
```
image: <file>   // optional — jpg, jpeg, png, gif, webp, avif — max 10 MB
```

### Batch-create targets
Useful for importing a list at once. Existing targets (same name in the same category) are returned as-is (no duplicate created).

```
POST /api/targets/batch
Authorization: Bearer <key>
Content-Type: application/json

{
  "targets": [
    { "name": "Onyx Coffee Lab",  "category": "coffee" },
    { "name": "Intelligentsia",   "category": "coffee", "description": "Chicago roaster." },
    { "name": "Square Mile",      "category": "coffee" }
  ]
}
```
Response HTTP 207: `{ "data": [ …created ], "errors": [ …failures ] }`

### Update a target
```
PUT /api/targets/:id
Authorization: Bearer <key>
Content-Type: application/json

{ "name": "New Name", "description": "Updated." }
```

### Delete a target
```
DELETE /api/targets/:id
Authorization: Bearer <key>
```

---

## Reviews

### List reviews
```
GET /api/reviews[?category=<slug>&target=<id>&limit=50&offset=0]
```
Returns reviews newest-first. Each row includes denormalised fields: `target_name`, `target_slug`, `category_name`, `category_slug`, `rating_icon`, `max_rating`.

### Get a single review
```
GET /api/reviews/:id
```

### Create a review (JSON)
```
POST /api/reviews
Authorization: Bearer <key>
Content-Type: application/json

{
  "target_id":   1,                        // required — integer
  "score":       4,                        // required — integer 1..max_rating
  "comment":     "Clean finish, bright.",  // optional
  "reviewed_at": "2026-03-15T09:00:00Z"   // optional — ISO-8601, can be backdated
}
```

### Create a review (with image)
Send `multipart/form-data` with the same fields plus:
```
image: <file>   // optional — jpg, jpeg, png, gif, webp, avif — max 10 MB
```

### Batch-create reviews
```
POST /api/reviews/batch
Authorization: Bearer <key>
Content-Type: application/json

{
  "reviews": [
    { "target_id": 1, "score": 5, "comment": "Outstanding.", "reviewed_at": "2026-01-10T08:00:00Z" },
    { "target_id": 2, "score": 3, "comment": "Decent." },
    { "target_id": 3, "score": 4 }
  ]
}
```
Response HTTP 207: `{ "data": [ …created ], "errors": [ …failures ] }`

### Update a review
```
PUT /api/reviews/:id
Authorization: Bearer <key>
Content-Type: application/json

{ "score": 5, "comment": "Changed my mind — excellent." }
```

### Delete a review
```
DELETE /api/reviews/:id
Authorization: Bearer <key>
```

---

## Typical LLM workflow

1. **Find or create a target** — search by name first:
   ```
   GET /api/targets?category=coffee&slug=blue-bottle-coffee
   ```
   If the array is empty, create it:
   ```
   POST /api/targets  { "name": "Blue Bottle Coffee", "category": "coffee" }
   ```

2. **Post a review** using the returned `id`:
   ```
   POST /api/reviews  { "target_id": <id>, "score": 4, "comment": "…" }
   ```

3. **Bulk import** — use the batch endpoints to minimise round-trips.

---

## Browser views

| URL | Description |
|-----|-------------|
| `/` | Home — 24 most recent reviews across all categories |
| `/<category>` | All targets in a category with average scores |
| `/<category>/<target>` | Full review history for one target |
| `/login` | Password login (session cookie) |
| `/logout` | End session |

---

## Error format

All API errors return JSON:

```json
{ "error": "Human-readable message." }
```

Common status codes: `400` bad input, `401` missing/invalid key, `404` not found, `409` conflict (duplicate).
Batch endpoints return `207` with per-item errors in the `errors` array even on partial success.
