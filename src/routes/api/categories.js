const express = require("express");
const router = express.Router();
const slugify = require("slugify");
const db = require("../../config/database");
const { requireApiAuth } = require("../../middleware/auth");

function toSlug(name) {
  return slugify(name, { lower: true, strict: true });
}

// GET /api/categories
router.get("/", async (_req, res, next) => {
  try {
    const categories = await db("categories").orderBy("name");
    res.json({ data: categories });
  } catch (err) {
    next(err);
  }
});

// GET /api/categories/:slug
router.get("/:slug", async (req, res, next) => {
  try {
    const category = await db("categories")
      .where({ slug: req.params.slug })
      .first();
    if (!category)
      return res.status(404).json({ error: "Category not found." });

    const targets = await db("targets")
      .where({ category_id: category.id })
      .orderBy("name");

    res.json({ data: { ...category, targets } });
  } catch (err) {
    next(err);
  }
});

// POST /api/categories
router.post("/", requireApiAuth, async (req, res, next) => {
  try {
    const { name, description, rating_icon, max_rating } = req.body;
    if (!name) return res.status(400).json({ error: "`name` is required." });

    const slug = toSlug(name);
    const existing = await db("categories").where({ slug }).first();
    if (existing)
      return res
        .status(409)
        .json({ error: `Category with slug "${slug}" already exists.` });

    const [id] = await db("categories").insert({
      name,
      slug,
      description: description || null,
      rating_icon: rating_icon || "star",
      max_rating: max_rating ? parseInt(max_rating) : 5,
    });

    const category = await db("categories").where({ id }).first();
    res.status(201).json({ data: category });
  } catch (err) {
    next(err);
  }
});

// PUT /api/categories/:slug
router.put("/:slug", requireApiAuth, async (req, res, next) => {
  try {
    const category = await db("categories")
      .where({ slug: req.params.slug })
      .first();
    if (!category)
      return res.status(404).json({ error: "Category not found." });

    const { name, description, rating_icon, max_rating } = req.body;
    const updates = { updated_at: new Date().toISOString() };

    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (rating_icon !== undefined) updates.rating_icon = rating_icon;
    if (max_rating !== undefined) updates.max_rating = parseInt(max_rating);

    await db("categories").where({ id: category.id }).update(updates);
    const updated = await db("categories").where({ id: category.id }).first();
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/categories/:slug
router.delete("/:slug", requireApiAuth, async (req, res, next) => {
  try {
    const category = await db("categories")
      .where({ slug: req.params.slug })
      .first();
    if (!category)
      return res.status(404).json({ error: "Category not found." });

    await db("categories").where({ id: category.id }).delete();
    res.json({ message: "Category deleted." });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
