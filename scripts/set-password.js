#!/usr/bin/env node
/**
 * npm run set-password
 *
 * Prompts for a password, hashes it with bcrypt, and saves it to auth.json.
 * Also generates a random API key and writes it to .env.
 */

require("dotenv").config();
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const readline = require("readline");

const AUTH_FILE = path.resolve(process.cwd(), "auth.json");
const ENV_FILE = path.resolve(process.cwd(), ".env");

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ask(prompt) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) =>
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer);
    }),
  );
}

/** Ask for a password with echo suppressed (best-effort on TTY). */
function askPassword(prompt) {
  if (!process.stdin.isTTY) return ask(prompt);

  return new Promise((resolve) => {
    process.stdout.write(prompt);

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    // Suppress echo by overriding the internal write method
    rl._writeToOutput = (s) => {
      if (s === prompt || s === "") return;
      // Print nothing — keeps password hidden
    };

    rl.question("", (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

/** Merge or create .env — updates API_KEY and SESSION_SECRET if missing. */
function updateEnv(apiKey) {
  let content = fs.existsSync(ENV_FILE)
    ? fs.readFileSync(ENV_FILE, "utf-8")
    : "";

  function setVar(src, key, value) {
    if (new RegExp(`^${key}=`, "m").test(src)) {
      return src.replace(new RegExp(`^${key}=.*$`, "m"), `${key}=${value}`);
    }
    return src.trimEnd() + `\n${key}=${value}\n`;
  }

  if (!content.includes("PORT=")) content = setVar(content, "PORT", "3000");
  if (!content.includes("NODE_ENV="))
    content = setVar(content, "NODE_ENV", "development");
  if (!content.includes("SESSION_SECRET="))
    content = setVar(
      content,
      "SESSION_SECRET",
      crypto.randomBytes(32).toString("hex"),
    );

  content = setVar(content, "API_KEY", apiKey);

  fs.writeFileSync(ENV_FILE, content.trimStart());
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n=== RateStuff — password setup ===\n");

  const password = await askPassword("New password: ");
  if (password.length < 8) {
    console.error("\nPassword must be at least 8 characters.");
    process.exit(1);
  }

  const confirm = await askPassword("Confirm password: ");
  if (password !== confirm) {
    console.error("\nPasswords do not match.");
    process.exit(1);
  }

  // Hash password
  const hash = await bcrypt.hash(password, 12);
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ hash }, null, 2) + "\n");
  console.log("\n✓ Password saved to auth.json");

  // Generate API key
  const apiKey = crypto.randomBytes(32).toString("hex");
  updateEnv(apiKey);
  console.log("✓ API key saved to .env\n");
  console.log("Your API key (save this — it won't be shown again):\n");
  console.log(`  ${apiKey}\n`);
  console.log("Use in API requests:");
  console.log("  Authorization: Bearer " + apiKey + "\n");
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
