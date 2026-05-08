require("dotenv").config();
const express = require("express");
const path = require("path");
const session = require("express-session");
const { engine } = require("express-handlebars");

const app = express();

// View engine
app.engine(
  "hbs",
  engine({
    extname: ".hbs",
    layoutsDir: path.join(__dirname, "views/layouts"),
    partialsDir: path.join(__dirname, "views/partials"),
    defaultLayout: "main",
    helpers: require("./helpers/handlebars"),
  }),
);
app.set("view engine", "hbs");
app.set("views", path.join(__dirname, "views"));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session
app.use(
  session({
    secret: process.env.SESSION_SECRET || "ratestuff-dev-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
  }),
);

// Static files
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
// Root-level public/ directory — arbitrary files (docs, assets, etc.)
app.use("/public", express.static(path.join(process.cwd(), "public")));

// Routes
app.use("/api", require("./routes/api"));
app.use("/", require("./routes/web"));

// 404 handler
app.use((req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ error: "Not found" });
  }
  res
    .status(404)
    .render("error", {
      title: "Not Found",
      message: "Page not found",
      code: 404,
    });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  if (req.path.startsWith("/api")) {
    return res
      .status(status)
      .json({ error: err.message || "Internal server error" });
  }
  res.status(status).render("error", {
    title: "Error",
    message: err.message || "Something went wrong",
    code: status,
  });
});

module.exports = app;
