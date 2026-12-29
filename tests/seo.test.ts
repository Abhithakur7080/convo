import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { SEO_KEYWORDS, SITE_NAME, buildJsonLd } from "@/lib/seo";

describe("SEO metadata & discovery files", () => {
  it("provides rich unique keywords", () => {
    expect(SEO_KEYWORDS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(SEO_KEYWORDS).size).toBe(SEO_KEYWORDS.length);
  });

  it("generates robots.txt disallowing API & private routes", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    expect(rules?.disallow).toContain("/api/");
    expect(rules?.disallow).toContain("/settings");
    expect(config.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it("generates sitemap containing public indexable routes", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/privacy"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/terms"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/about-us"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/login"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/register"))).toBe(true);
    expect(urls.some((u) => u.includes("/settings"))).toBe(false);
  });

  it("generates valid Web App Manifest and JSON-LD schema", () => {
    const m = manifest();
    expect(m.short_name).toBe(SITE_NAME);
    expect(m.theme_color).toBe("#00a884");
    expect(m.icons?.length).toBeGreaterThanOrEqual(2);

    const ld = buildJsonLd();
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@graph"].length).toBe(2);
  });
});
