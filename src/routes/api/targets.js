const express = require("express");
const router = express.Router();
const slugify = require("slugify");
const db = require("../../config/database");
const { requireApiAuth } = require("../../middleware/auth");
const upload = require("../../middleware/upload");

function toSlug(name) {
  return slugify(name, { lower: true, strict: true });
}

async function resolveCategory(slugOrId) {
  if (!slugOrId) return null;
  return db("categories").where({ slug: slugOrId }).first();
}

// GET /api/targets[?category=<slug>&slug=<slug>&limit=50&offset=0]
router.get("/", async (req, res, next) => {
  try {
    const { category, slug, limit = 50, offset = 0 } = req.query;

    let query = db("targets")
      .join("categories", "targets.category_id", "categories.id")
      .select(
        "targets.*",
        "categories.name as category_name",
        "categories.slug as category_slug",
        "categories.rating_icon",
        "categories.max_rating",
      )
      .orderBy("targets.name")
      .limit(parseInt(limit))
      .offset(parseInt(offset));

    if (category) query = query.where("categories.slug", category);
    if (slug) query = query.where("targets.slug", slug);

    const targets = await query;
    res.json({ data: targets });
  } catch (err) {
    next(err);
  }
});

// GET /api/targets/:id
router.get("/:id", async (req, res, next) => {
  try {
    const target = await db("targets")
      .join("categories", "targets.category_id", "categories.id")
      .where("targets.id", req.params.id)
      .select(
        "targets.*",
        "categories.name as category_name",
        "categories.slug as category_slug",
        "categories.rating_icon",
        "categories.max_rating",
      )
      .first();

    if (!target) return res.status(404).json({ error: "Target not found." });

    const reviews = await db("reviews")
      .where({ target_id: target.id })
      .orderBy("reviewed_at", "desc");

    res.json({ data: { ...target, reviews } });
  } catch (err) {
    next(err);
  }
});

// POST /api/targets  (multipart/form-data for optional image)
router.post(
  "/",
  requireApiAuth,
  upload.single("image"),
  async (req, res, next) => {
    try {
      const { name, category, description, metadata } = req.body;
      if (!name) return res.status(400).json({ error: "`name` is required." });
      if (!category)
        return res
          .status(400)
          .json({ error: "`category` (slug) is required." });

      const cat = await resolveCategory(category);
      if (!cat)
        return res
          .status(400)
          .json({ error: `Category "${category}" not found.` });

      const slug = toSlug(name);
      const existing = await db("targets")
        .where({ slug, category_id: cat.id })
        .first();
      if (existing)
        return res
          .status(409)
          .json({ error: `Target "${name}" already exists in this category.` });

      const [id] = await db("targets").insert({
        name,
        slug,
        category_id: cat.id,
        description: description || null,
        image_path: req.file ? req.file.filename : null,
        metadata: metadata || null,
      });

      const target = await db("targets").where({ id }).first();
      res.status(201).json({ data: target });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/targets/batch  (JSON body, no image upload)
// Note: must be registered before PUT /:id so Express sees the literal path first
router.post("/batch", requireApiAuth, async (req, res, next) => {
  try {
    const { targets } = req.body;
    if (!Array.isArray(targets) || targets.length === 0) {
      return res
        .status(400)
        .json({ error: "`targets` must be a non-empty array." });
    }

    const created = [];
    const errors = [];

    for (const t of targets) {
      try {
        const { name, category, description, metadata } = t;
        if (!name || !category) {
          errors.push({
            input: t,
            error: "`name` and `category` are required.",
          });
          continue;
        }
        const cat = await resolveCategory(category);
        if (!cat) {
          errors.push({ input: t, error: `Category "${category}" not found.` });
          continue;
        }
        const slug = toSlug(name);
        const existing = await db("targets")
          .where({ slug, category_id: cat.id })
          .first();
        if (existing) {
          created.push(existing);
          continue;
        }
        const [id] = await db("targets").insert({
          name,
          slug,
          category_id: cat.id,
          description: description || null,
          metadata: metadata ? JSON.stringify(metadata) : null,
        });
        created.push(await db("targets").where({ id }).first());
      } catch (err) {
        errors.push({ input: t, error: err.message });
      }
    }

    res.status(207).json({ data: created, errors });
  } catch (err) {
    next(err);
  }
});

// PUT /api/targets/:id  (multipart/form-data for optional image)
router.put(
  "/:id",
  requireApiAuth,
  upload.single("image"),
  async (req, res, next) => {
    try {
      const target = await db("targets").where({ id: req.params.id }).first();
      if (!target) return res.status(404).json({ error: "Target not found." });

      const { name, description, metadata } = req.body;
      const updates = { updated_at: new Date().toISOString() };

      if (name !== undefined) {
        updates.name = name;
        updates.slug = toSlug(name);
      }
      if (description !== undefined) updates.description = description;
      if (metadata !== undefined) updates.metadata = metadata;
      if (req.file) updates.image_path = req.file.filename;

      await db("targets").where({ id: target.id }).update(updates);
      const updated = await db("targets").where({ id: target.id }).first();
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/targets/:id
router.delete("/:id", requireApiAuth, async (req, res, next) => {
  try {
    const target = await db("targets").where({ id: req.params.id }).first();
    if (!target) return res.status(404).json({ error: "Target not found." });

    await db("targets").where({ id: target.id }).delete();
    res.json({ message: "Target deleted." });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
