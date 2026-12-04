import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = new URL("..", import.meta.url).pathname;
const html = readFileSync(join(root, "index.html"), "utf8");
const firmware = readFileSync(join(root, "firmware", "blare_clock.ino"), "utf8");
const scriptMatch = html.match(/<script>([\s\S]*)<\/script>\s*<\/body>/);

// Social preview meta tags name absolute URLs for link unfurlers. The browser
// never requests them, so they are left out of the external URL check.
const socialMeta = /<meta (?:property="og:(?:url|image)"|name="twitter:image") content="[^"]*" \/>/g;

test("simulator page is self-contained static HTML", () => {
  assert.match(html, /<html lang="en">/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html.replace(socialMeta, ""), /https?:\/\//);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i);
  assert.doesNotMatch(html, /<link\b/i);
});

test("inline simulator script is present and parses", () => {
  assert.ok(scriptMatch, "expected one inline script before the closing body tag");
  new Function(scriptMatch[1]);
});

test("simulator state machine mirrors firmware states", () => {
  for (const state of ["STATE_CLOCK_NORMAL", "STATE_EDIT_ALARM_HOUR", "STATE_EDIT_ALARM_MIN", "STATE_ALARM_RINGING", "STATE_SNOOZING"]) {
    assert.ok(firmware.includes(state), state);
    assert.ok(scriptMatch[1].includes(state), state);
  }
});

test("melody notes match firmware", () => {
  for (const note of ["1047", "1319", "1568", "2093"]) {
    assert.ok(firmware.includes(note), note);
    assert.ok(scriptMatch[1].includes(note), note);
  }
});

test("alarm controls are represented in firmware and simulator", () => {
  for (const token of ["alarmHour", "alarmMinute", "alarmArmed", "snooze"]) {
    assert.ok(firmware.toLowerCase().includes(token.toLowerCase()), token);
    assert.ok(scriptMatch[1].toLowerCase().includes(token.toLowerCase()), token);
  }
});

test("hardware source and generated-reference files exist", () => {
  for (const file of [
    "cad/blare_enclosure.scad",
    "cad/button_bar.stl",
    "cad/front_bezel.stl",
    "cad/rear_housing.stl",
    "pcb/blare_clock.kicad_pcb",
    "pcb/blare_clock.kicad_pro",
    "pcb/blare_clock.kicad_sch",
    "pcb/bom.csv",
    "screenshot.png",
  ]) {
    assert.equal(existsSync(join(root, file)), true, file);
  }
});

test("firmware uses bounded display formatting", () => {
  assert.match(firmware, /snprintf\(buf, sizeof\(buf\)/);
  assert.match(firmware, /snprintf\(timeStr, sizeof\(timeStr\)/);
});

test("security policy uses the private advisory form without an email address", () => {
  const text = readFileSync(join(root, "SECURITY.md"), "utf8");
  assert.match(text, /security\/advisories\/new/);
  assert.doesNotMatch(text, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
});
