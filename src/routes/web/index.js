const express = require("express");
const router = express.Router();
const db = require("../../config/database");
const { verifyPassword } = require("../../middleware/auth");

// ─── Home ────────────────────────────────────────────────────────────────────

router.get("/", async (req, res, next) => {
  try {
    const categories = await db("categories").orderBy("name");

    const recentReviews = await db("reviews")
      .join("targets", "reviews.target_id", "targets.id")
      .join("categories", "reviews.category_id", "categories.id")
      .select(
        "reviews.*",
        "targets.name as target_name",
        "targets.slug as target_slug",
        "targets.image_path as target_image",
        "categories.name as category_name",
        "categories.slug as category_slug",
        "categories.rating_icon",
        "categories.max_rating",
      )
      .orderBy("reviews.reviewed_at", "desc")
      .limit(24);

    res.render("home", {
      title: "Home",
      categories,
      reviews: recentReviews,
      isAuthenticated: !!req.session?.authenticated,
    });
  } catch (err) {
    next(err);
  }
});

// ─── Auth ────────────────────────────────────────────────────────────────────

router.get("/login", (req, res) => {
  if (req.session?.authenticated) return res.redirect("/");
  res.render("login", { title: "Login", layout: "main" });
});

router.post("/login", async (req, res) => {
  const { password } = req.body;
  try {
    const valid = await verifyPassword(password);
    if (valid) {
      req.session.authenticated = true;
      const returnTo = req.session.returnTo || "/";
      delete req.session.returnTo;
      return res.redirect(returnTo);
    }
    res.render("login", { title: "Login", error: "Incorrect password." });
  } catch {
    res.render("login", {
      title: "Login",
      error: "Authentication error. Try again.",
    });
  }
});

router.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

// ─── Category page ───────────────────────────────────────────────────────────

router.get("/:categorySlug", async (req, res, next) => {
  try {
    const category = await db("categories")
      .where({ slug: req.params.categorySlug })
      .first();
    if (!category) return next(); // fall through to 404

    // Fetch targets with aggregated review stats
    const targets = await db("targets")
      .where({ category_id: category.id })
      .orderBy("name");
    const targetIds = targets.map((t) => t.id);

    const stats = targetIds.length
      ? await db("reviews")
          .whereIn("target_id", targetIds)
          .select("target_id")
          .avg("score as avg_score")
          .count("* as review_count")
          .groupBy("target_id")
      : [];

    const statsMap = {};
    stats.forEach((s) => {
      statsMap[s.target_id] = {
        avg_score:
          s.avg_score !== null
            ? parseFloat(parseFloat(s.avg_score).toFixed(1))
            : null,
        review_count: parseInt(s.review_count),
      };
    });

    const targetsWithStats = targets.map((t) => ({
      ...t,
      avg_score: statsMap[t.id]?.avg_score ?? null,
      review_count: statsMap[t.id]?.review_count ?? 0,
    }));

    res.render("category", {
      title: category.name,
      category,
      targets: targetsWithStats,
      isAuthenticated: !!req.session?.authenticated,
    });
  } catch (err) {
    next(err);
  }
});

// ─── Target / item page ──────────────────────────────────────────────────────

router.get("/:categorySlug/:targetSlug", async (req, res, next) => {
  try {
    const category = await db("categories")
      .where({ slug: req.params.categorySlug })
      .first();
    if (!category) return next();

    const target = await db("targets")
      .where({ slug: req.params.targetSlug, category_id: category.id })
      .first();
    if (!target) return next();

    const reviews = await db("reviews")
      .where({ target_id: target.id })
      .orderBy("reviewed_at", "desc");

    const avgScore =
      reviews.length > 0
        ? parseFloat(
            (
              reviews.reduce((sum, r) => sum + r.score, 0) / reviews.length
            ).toFixed(1),
          )
        : null;

    res.render("target", {
      title: `${target.name} — ${category.name}`,
      category,
      target,
      reviews,
      avgScore,
      isAuthenticated: !!req.session?.authenticated,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
