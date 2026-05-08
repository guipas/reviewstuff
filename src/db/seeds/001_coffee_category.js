/**
 * Seed: create the initial Coffee category.
 * Safe to re-run (no-op if the category already exists).
 */
exports.seed = async function (knex) {
  const existing = await knex("categories").where({ slug: "coffee" }).first();
  if (existing) return;

  await knex("categories").insert({
    name: "Coffee",
    slug: "coffee",
    description:
      "Coffees, espressos, roasters, blends — anything to do with coffee.",
    rating_icon: "bean",
    max_rating: 5,
  });
};
