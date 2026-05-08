const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");

const AUTH_FILE = path.resolve(process.cwd(), "auth.json");

function loadAuth() {
  try {
    return JSON.parse(fs.readFileSync(AUTH_FILE, "utf-8"));
  } catch {
    return null;
  }
}

/**
 * API middleware: validates `Authorization: Bearer <api-key>` header.
 */
function requireApiAuth(req, res, next) {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    return res
      .status(500)
      .json({ error: "API_KEY not configured. Run `npm run set-password`." });
  }
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({
        error: "Unauthorized. Provide: Authorization: Bearer <api-key>",
      });
  }
  if (header.slice(7) !== apiKey) {
    return res.status(401).json({ error: "Invalid API key." });
  }
  next();
}

/**
 * Web middleware: validates session cookie.
 * Redirects to /login if not authenticated.
 */
function requireWebAuth(req, res, next) {
  if (req.session && req.session.authenticated) {
    return next();
  }
  req.session.returnTo = req.originalUrl;
  res.redirect("/login");
}

/**
 * Verify a plaintext password against the stored bcrypt hash.
 */
async function verifyPassword(password) {
  const auth = loadAuth();
  if (!auth || !auth.hash) return false;
  return bcrypt.compare(password, auth.hash);
}

module.exports = { requireApiAuth, requireWebAuth, verifyPassword };
