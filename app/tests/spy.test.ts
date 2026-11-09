import { test } from "node:test";
import assert from "node:assert/strict";
import { daysRunning, keywordUrl, normalizeAdUrl, pageUrl, parsePageId } from "../src/lib/spy.ts";

test("busca por palavra-chave: Brasil, ativos, todos os formatos por padrão", () => {
  const u = new URL(keywordUrl("  secar barriga "));
  assert.equal(u.origin + u.pathname, "https://www.facebook.com/ads/library/");
  assert.equal(u.searchParams.get("q"), "secar barriga");
  assert.equal(u.searchParams.get("country"), "BR");
  assert.equal(u.searchParams.get("active_status"), "active");
  assert.equal(u.searchParams.get("media_type"), "all");
  assert.equal(u.searchParams.get("search_type"), "keyword_unordered");
});

test("país e formato escolhidos; país desconhecido volta para Brasil", () => {
  const u = new URL(keywordUrl("x", { country: "US", media: "video", activeOnly: false }));
  assert.equal(u.searchParams.get("country"), "US");
  assert.equal(u.searchParams.get("media_type"), "video");
  assert.equal(u.searchParams.get("active_status"), "all");
  assert.equal(new URL(keywordUrl("x", { country: "ZZ" })).searchParams.get("country"), "BR");
});

test("página do concorrente pelo ID ou pelo link da biblioteca", () => {
  assert.equal(parsePageId("104550138055689"), "104550138055689");
  assert.equal(parsePageId("https://www.facebook.com/ads/library/?active_status=all&view_all_page_id=104550138055689&country=BR"), "104550138055689");
  assert.equal(parsePageId("nike"), null);
  assert.equal(new URL(pageUrl("123456")).searchParams.get("view_all_page_id"), "123456");
});

test("link de anúncio: só do Meta e com id numérico", () => {
  assert.equal(normalizeAdUrl("https://www.facebook.com/ads/library/?id=1234567890123"), "https://www.facebook.com/ads/library/?id=1234567890123");
  assert.equal(normalizeAdUrl("1234567890123"), "https://www.facebook.com/ads/library/?id=1234567890123");
  assert.equal(normalizeAdUrl("https://evil.com/ads/library/?id=1234567890123"), null);
  assert.equal(normalizeAdUrl("javascript:alert(1)"), null);
  assert.equal(normalizeAdUrl("https://www.facebook.com/ads/library/?id=abc"), null);
});

test("dias no ar", () => {
  assert.equal(daysRunning("2026-09-09", "2026-11-08"), 60);
  assert.equal(daysRunning(null, "2026-11-08"), null);
  assert.equal(daysRunning("2026-12-01", "2026-11-08"), null);
});
