require("dotenv").config();
const path = require("path");
const fs = require("fs");

// Ensure the data directory exists before Knex opens the DB file
const dataDir = path.resolve(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

module.exports = {
  development: {
    client: "better-sqlite3",
    connection: {
      filename: path.resolve(__dirname, "data/ratestuff.db"),
    },
    migrations: {
      directory: path.resolve(__dirname, "src/db/migrations"),
    },
    seeds: {
      directory: path.resolve(__dirname, "src/db/seeds"),
    },
    useNullAsDefault: true,
  },
  production: {
    client: "better-sqlite3",
    connection: {
      filename: process.env.DATABASE_PATH
        ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
        : path.resolve(__dirname, "data/ratestuff.db"),
    },
    migrations: {
      directory: path.resolve(__dirname, "src/db/migrations"),
    },
    seeds: {
      directory: path.resolve(__dirname, "src/db/seeds"),
    },
    useNullAsDefault: true,
  },
};
