const knex = require("knex");
const path = require("path");
const fs = require("fs");
const config = require("../../knexfile");

const env = process.env.NODE_ENV || "development";

// Ensure the data directory exists before Knex tries to open the DB file
const dbPath = config[env].connection.filename;
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = knex(config[env]);

module.exports = db;
