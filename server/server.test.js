import assert from "node:assert/strict";
import test from "node:test";
import { extractJsonArray, normalizeUrl, validateUrlList } from "./server.js";

test("normalizeUrl accepts only http and https HTML page URLs", () => {
  assert.equal(normalizeUrl("https://example.com/report"), "https://example.com/report");
  assert.equal(normalizeUrl("http://example.com/article"), "http://example.com/article");
  assert.equal(normalizeUrl("ftp://example.com/file"), null);
  assert.equal(normalizeUrl("not a url"), null);
  assert.equal(normalizeUrl("https://example.com/report.pdf"), null);
});

test("validateUrlList deduplicates valid URLs and reports invalid URLs", () => {
  const result = validateUrlList([
    "https://example.com/report",
    "https://example.com/report",
    "bad-url",
  ]);

  assert.deepEqual(result.validUrls, ["https://example.com/report"]);
  assert.deepEqual(result.invalidUrls, ["bad-url"]);
});

test("extractJsonArray parses JSON arrays and falls back to line lists", () => {
  assert.deepEqual(
    extractJsonArray('["https://example.com/a","https://example.com/b"]'),
    ["https://example.com/a", "https://example.com/b"],
  );

  assert.deepEqual(
    extractJsonArray("1. https://example.com/a\n- https://example.com/b"),
    ["https://example.com/a", "https://example.com/b"],
  );
});
