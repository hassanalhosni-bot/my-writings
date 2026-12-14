import { feedPlugin } from "@11ty/eleventy-plugin-rss";
import fs from "node:fs";

const site = JSON.parse(fs.readFileSync("src/_data/site.json", "utf8"));
const sections = site.sections;

export default function (cfg) {
  cfg.addPassthroughCopy("src/css");
  cfg.addPassthroughCopy({ "src/favicon.svg": "favicon.svg" });

  // مجموعة لكل قسم + مجموعة لكل الكتابات
  const pick = (api, dir) =>
    api.getFilteredByGlob(`src/${dir}/*.md`).filter((p) => !p.data.draft).sort((a, b) => b.date - a.date);
  for (const s of sections) cfg.addCollection(s.key, (api) => pick(api, s.key));
  cfg.addCollection("all", (api) =>
    sections.flatMap((s) => pick(api, s.key)).sort((a, b) => b.date - a.date)
  );

  cfg.addFilter("arDate", (d) =>
    new Intl.DateTimeFormat("ar", { day: "numeric", month: "long", year: "numeric", numberingSystem: "latn" }).format(d)
  );
  cfg.addFilter("head", (arr = [], n) => arr.slice(0, n));
  cfg.addFilter("section", (key) => sections.find((s) => s.key === key) || {});
  cfg.addFilter("excerpt", (html = "", n = 160) => {
    const t = html.replace(/<[^>]+>/g, " ").replace(/\s\|\s/g, " ... ").replace(/\s+/g, " ").trim();
    return t.length > n ? t.slice(0, n).replace(/\s\S*$/, "") + "…" : t;
  });
  // الشعر: كل سطر بيت؛ وإن احتوى السطر على " | " قُسم إلى صدر وعجز
  cfg.addFilter("verses", (html = "") =>
    html.replace(/<p>([\s\S]*?)<\/p>/g, (_, inner) => {
      const lines = inner.split(/\n|<br\s*\/?>/).map((l) => l.trim()).filter(Boolean);
      const out = lines.map((l) => {
        const [a, b] = l.split(/\s\|\s/);
        return b !== undefined
          ? `<span class="bayt"><span>${a}</span><span>${b}</span></span>`
          : `<span class="line">${l}</span>`;
      });
      return `<p class="stanza">${out.join("")}</p>`;
    })
  );
  cfg.addFilter("readMin", (html = "") =>
    Math.max(1, Math.round(html.replace(/<[^>]+>/g, " ").split(/\s+/).length / 180))
  );

  cfg.addPlugin(feedPlugin, {
    type: "rss",
    outputPath: "/feed.xml",
    collection: { name: "all", limit: 20 },
    metadata: { language: "ar", title: site.title, subtitle: site.tagline, base: site.url, author: { name: site.author } },
  });

  return {
    dir: { input: "src", output: "_site" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    pathPrefix: process.env.PATH_PREFIX || "/",
  };
}
