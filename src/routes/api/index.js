const express = require("express");
const router = express.Router();

router.get("/", (_req, res) => {
  res.json({
    name: "RateStuff API",
    version: "1.0.0",
    authentication: "Include your API key as: Authorization: Bearer <api-key>",
    endpoints: {
      categories: {
        list: "GET    /api/categories",
        get: "GET    /api/categories/:slug",
        create: "POST   /api/categories",
        update: "PUT    /api/categories/:slug",
        delete: "DELETE /api/categories/:slug",
      },
      targets: {
        list: "GET    /api/targets[?category=<slug>&slug=<slug>]",
        get: "GET    /api/targets/:id",
        create: "POST   /api/targets",
        batchCreate: "POST   /api/targets/batch",
        update: "PUT    /api/targets/:id",
        delete: "DELETE /api/targets/:id",
      },
      reviews: {
        list: "GET    /api/reviews[?category=<slug>&target=<id>]",
        get: "GET    /api/reviews/:id",
        create: "POST   /api/reviews",
        batchCreate: "POST   /api/reviews/batch",
        update: "PUT    /api/reviews/:id",
        delete: "DELETE /api/reviews/:id",
      },
    },
  });
});

router.use("/categories", require("./categories"));
router.use("/targets", require("./targets"));
router.use("/reviews", require("./reviews"));

module.exports = router;
