/**
 * Initial schema: categories, targets, reviews
 */
exports.up = function (knex) {
  return knex.schema
    .createTable("categories", (table) => {
      table.increments("id").primary();
      table.string("name").notNullable();
      table.string("slug").notNullable().unique();
      table.text("description");
      // rating_icon controls which glyph is rendered (star, bean, heart, circle, …)
      table.string("rating_icon").defaultTo("star");
      table.integer("max_rating").defaultTo(5);
      table.timestamps(true, true);
    })
    .createTable("targets", (table) => {
      table.increments("id").primary();
      table.string("name").notNullable();
      table.string("slug").notNullable();
      table
        .integer("category_id")
        .notNullable()
        .references("id")
        .inTable("categories")
        .onDelete("RESTRICT");
      table.text("description");
      table.string("image_path");
      // Free-form JSON metadata for category-specific fields
      table.text("metadata");
      table.timestamps(true, true);
      table.unique(["slug", "category_id"]);
    })
    .createTable("reviews", (table) => {
      table.increments("id").primary();
      table
        .integer("target_id")
        .notNullable()
        .references("id")
        .inTable("targets")
        .onDelete("CASCADE");
      table
        .integer("category_id")
        .notNullable()
        .references("id")
        .inTable("categories")
        .onDelete("RESTRICT");
      table.integer("score").notNullable();
      table.text("comment");
      table.string("image_path");
      // reviewed_at can be backdated; created_at/updated_at are system timestamps
      table.datetime("reviewed_at").defaultTo(knex.fn.now());
      table.timestamps(true, true);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists("reviews")
    .dropTableIfExists("targets")
    .dropTableIfExists("categories");
};
