const Handlebars = require("handlebars");

const ICONS = {
  star: { filled: "★", empty: "☆" },
  bean: { filled: "◉", empty: "○" },
  heart: { filled: "♥", empty: "♡" },
  circle: { filled: "●", empty: "○" },
};

module.exports = {
  // Render rating icon row: {{{ratingIcons score max_rating rating_icon}}}
  ratingIcons(score, maxRating, iconType) {
    const type = typeof iconType === "string" ? iconType : "star";
    const icon = ICONS[type] || ICONS.star;
    const max = parseInt(maxRating) || 5;
    const filled = Math.round(parseFloat(score) || 0);

    let html = '<span class="rating">';
    for (let i = 1; i <= max; i++) {
      const cls = i <= filled ? "filled" : "empty";
      html += `<span class="rating-icon ${cls} icon-${type}">${i <= filled ? icon.filled : icon.empty}</span>`;
    }
    html += "</span>";
    return new Handlebars.SafeString(html);
  },

  // Format a date to a readable string
  formatDate(date) {
    if (!date) return "";
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  },

  // Strict equality check for use in {{#if (eq a b)}}
  eq(a, b) {
    return a === b;
  },

  // Pluralize: {{pluralize count "review"}} → "review" or "reviews"
  pluralize(count, word) {
    return parseInt(count) === 1 ? word : `${word}s`;
  },

  // Debug: dump value as JSON
  json(context) {
    return JSON.stringify(context, null, 2);
  },
};
