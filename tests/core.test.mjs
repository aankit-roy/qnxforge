import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const rootDir = process.cwd();

test("repository includes MIT LICENSE and bundled QNX samples", () => {
  assert.equal(fs.existsSync(path.join(rootDir, "LICENSE")), true);
  assert.equal(
    fs.existsSync(path.join(rootDir, "samples", "hello-qnx", "Makefile")),
    true
  );
  assert.equal(
    fs.existsSync(path.join(rootDir, "samples", "hello-qnx", "src", "main.c")),
    true
  );
  assert.equal(
    fs.existsSync(
      path.join(rootDir, "samples", "qnx-realtime-info", "Makefile")
    ),
    true
  );
  assert.equal(
    fs.existsSync(
      path.join(rootDir, "samples", "qnx-realtime-info", "src", "main.c")
    ),
    true
  );
});

test("starter sample Makefile uses QNX qcc and TARGET_VARIANT", () => {
  const mk = fs.readFileSync(
    path.join(rootDir, "samples", "hello-qnx", "Makefile"),
    "utf-8"
  );
  assert.match(mk, /CC\s*:=\s*qcc/);
  assert.match(mk, /TARGET_VARIANT/);
});

test("qnx-realtime-info sample uses verified QNX Neutrino headers", () => {
  const src = fs.readFileSync(
    path.join(rootDir, "samples", "qnx-realtime-info", "src", "main.c"),
    "utf-8"
  );
  assert.match(src, /<sys\/neutrino\.h>/);
  assert.match(src, /<sys\/syspage\.h>/);
  assert.match(src, /ClockCycles\(\)/);
});

test("agent security and build-manager files use spawn without shell interpolation", () => {
  const detectSrc = fs.readFileSync(
    path.join(rootDir, "agent", "src", "qnx", "detect.ts"),
    "utf-8"
  );
  const buildMgrSrc = fs.readFileSync(
    path.join(rootDir, "agent", "src", "process", "build-manager.ts"),
    "utf-8"
  );
  assert.match(detectSrc, /shell:\s*false/);
  assert.match(buildMgrSrc, /shell:\s*false/);
  assert.equal(detectSrc.includes("exec("), false);
  assert.equal(buildMgrSrc.includes("exec("), false);
});
