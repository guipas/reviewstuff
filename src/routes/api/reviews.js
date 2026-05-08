const express = require("express");
const router = express.Router();
const db = require("../../config/database");
const { requireApiAuth } = require("../../middleware/auth");
const upload = require("../../middleware/upload");

function validateScore(score, maxRating = 5) {
  const n = parseInt(score);
  if (isNaN(n) || n < 1 || n > maxRating) return null;
  return n;
}

// GET /api/reviews[?category=<slug>&target=<id>&limit=50&offset=0]
router.get("/", async (req, res, next) => {
  try {
    const { category, target, limit = 50, offset = 0 } = req.query;

    let query = db("reviews")
      .join("targets", "reviews.target_id", "targets.id")
      .join("categories", "reviews.category_id", "categories.id")
      .select(
        "reviews.*",
        "targets.name as target_name",
        "targets.slug as target_slug",
        "categories.name as category_name",
        "categories.slug as category_slug",
        "categories.rating_icon",
        "categories.max_rating",
      )
      .orderBy("reviews.reviewed_at", "desc")
      .limit(parseInt(limit))
      .offset(parseInt(offset));

    if (category) query = query.where("categories.slug", category);
    if (target) query = query.where("reviews.target_id", parseInt(target));

    const reviews = await query;
    res.json({ data: reviews });
  } catch (err) {
    next(err);
  }
});

// GET /api/reviews/:id
router.get("/:id", async (req, res, next) => {
  try {
    const review = await db("reviews")
      .join("targets", "reviews.target_id", "targets.id")
      .join("categories", "reviews.category_id", "categories.id")
      .where("reviews.id", req.params.id)
      .select(
        "reviews.*",
        "targets.name as target_name",
        "targets.slug as target_slug",
        "categories.name as category_name",
        "categories.slug as category_slug",
        "categories.rating_icon",
        "categories.max_rating",
      )
      .first();

    if (!review) return res.status(404).json({ error: "Review not found." });
    res.json({ data: review });
  } catch (err) {
    next(err);
  }
});

// POST /api/reviews  (multipart/form-data for optional image)
router.post(
  "/",
  requireApiAuth,
  upload.single("image"),
  async (req, res, next) => {
    try {
      const { target_id, score, comment, reviewed_at } = req.body;

      if (!target_id)
        return res.status(400).json({ error: "`target_id` is required." });
      if (score === undefined)
        return res.status(400).json({ error: "`score` is required." });

      const target = await db("targets")
        .where({ id: parseInt(target_id) })
        .first();
      if (!target)
        return res
          .status(400)
          .json({ error: `Target ${target_id} not found.` });

      const category = await db("categories")
        .where({ id: target.category_id })
        .first();
      const scoreNum = validateScore(score, category?.max_rating || 5);
      if (scoreNum === null) {
        return res
          .status(400)
          .json({
            error: `score must be an integer between 1 and ${category?.max_rating || 5}.`,
          });
      }

      const [id] = await db("reviews").insert({
        target_id: parseInt(target_id),
        category_id: target.category_id,
        score: scoreNum,
        comment: comment || null,
        image_path: req.file ? req.file.filename : null,
        reviewed_at: reviewed_at || new Date().toISOString(),
      });

      const review = await db("reviews").where({ id }).first();
      res.status(201).json({ data: review });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/reviews/batch  (JSON body, no image upload)
router.post("/batch", requireApiAuth, async (req, res, next) => {
  try {
    const { reviews } = req.body;
    if (!Array.isArray(reviews) || reviews.length === 0) {
      return res
        .status(400)
        .json({ error: "`reviews` must be a non-empty array." });
    }

    const created = [];
    const errors = [];

    for (const r of reviews) {
      try {
        const { target_id, score, comment, reviewed_at } = r;
        if (!target_id || score === undefined) {
          errors.push({
            input: r,
            error: "`target_id` and `score` are required.",
          });
          continue;
        }
        const target = await db("targets")
          .where({ id: parseInt(target_id) })
          .first();
        if (!target) {
          errors.push({ input: r, error: `Target ${target_id} not found.` });
          continue;
        }
        const category = await db("categories")
          .where({ id: target.category_id })
          .first();
        const scoreNum = validateScore(score, category?.max_rating || 5);
        if (scoreNum === null) {
          errors.push({
            input: r,
            error: `score must be 1–${category?.max_rating || 5}.`,
          });
          continue;
        }
        const [id] = await db("reviews").insert({
          target_id: parseInt(target_id),
          category_id: target.category_id,
          score: scoreNum,
          comment: comment || null,
          reviewed_at: reviewed_at || new Date().toISOString(),
        });
        created.push(await db("reviews").where({ id }).first());
      } catch (err) {
        errors.push({ input: r, error: err.message });
      }
    }

    res.status(207).json({ data: created, errors });
  } catch (err) {
    next(err);
  }
});

// PUT /api/reviews/:id  (multipart/form-data for optional image)
router.put(
  "/:id",
  requireApiAuth,
  upload.single("image"),
  async (req, res, next) => {
    try {
      const review = await db("reviews").where({ id: req.params.id }).first();
      if (!review) return res.status(404).json({ error: "Review not found." });

      const { score, comment, reviewed_at } = req.body;
      const updates = { updated_at: new Date().toISOString() };

      if (score !== undefined) {
        const category = await db("categories")
          .where({ id: review.category_id })
          .first();
        const scoreNum = validateScore(score, category?.max_rating || 5);
        if (scoreNum === null) {
          return res
            .status(400)
            .json({ error: `score must be 1–${category?.max_rating || 5}.` });
        }
        updates.score = scoreNum;
      }
      if (comment !== undefined) updates.comment = comment;
      if (reviewed_at !== undefined) updates.reviewed_at = reviewed_at;
      if (req.file) updates.image_path = req.file.filename;

      await db("reviews").where({ id: review.id }).update(updates);
      const updated = await db("reviews").where({ id: review.id }).first();
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/reviews/:id
router.delete("/:id", requireApiAuth, async (req, res, next) => {
  try {
    const review = await db("reviews").where({ id: req.params.id }).first();
    if (!review) return res.status(404).json({ error: "Review not found." });

    await db("reviews").where({ id: review.id }).delete();
    res.json({ message: "Review deleted." });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
