// Run only against a disposable GitHub-hosted emulator. Inspect bounds without disabling FLAG_SECURE.
import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";
if (!process.env.GITHUB_ACTIONS)
  throw Error("Requires a disposable CI emulator");
const shell = (...args: string[]) =>
  execFileSync("adb", ["-e", "shell", ...args], {
    encoding: "utf8",
    timeout: 30000,
  });
const pause = (ms: number) =>
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const pkg = "in.dayos.personal.biometricqa";
let width = 390;
function launch(dp: number, scale: number, night: boolean) {
  width = dp;
  shell("am", "force-stop", pkg);
  shell("wm", "density", "320");
  shell("wm", "size", dp * 2 + "x1760");
  shell("settings", "put", "system", "font_scale", String(scale));
  shell("cmd", "uimode", "night", night ? "yes" : "no");
  shell("input", "keyevent", "82");
  shell("am", "start", "-W", "-n", pkg + "/in.dayos.personal.MainActivity");
  pause(2800);
}
function nodes() {
  const xml = shell(
    "uiautomator",
    "dump",
    "/sdcard/layout.xml",
    "&&",
    "cat",
    "/sdcard/layout.xml",
  );
  return [...xml.matchAll(/<node [^>]+/g)].flatMap(([tag]) => {
    const attr = (k: string) =>
      tag.match(new RegExp(" " + k + '="([^"]*)"'))?.[1] ?? "";
    const [l, t, r, b] = attr("bounds").match(/\d+/g)?.map(Number) ?? [];
    if (
      l == null ||
      t == null ||
      r == null ||
      b == null ||
      b - t < 16 ||
      r <= l
    )
      return [];
    return [
      {
        l,
        t,
        r,
        b,
        name: attr("content-desc") || attr("text"),
        field: attr("class") === "android.widget.EditText",
        selected: attr("selected") === "true",
      },
    ];
  });
}
function find(label: string, scroll = true) {
  for (let n = 0; n < 8; n++) {
    const list = nodes(),
      item = list.find((v) =>
        label === "field" ? v.field : v.name.startsWith(label),
      );
    if (item) return item;
    if (n === 7)
      throw Error(
        "Missing " +
          label +
          " on " +
          width +
          "dp. Visible controls: " +
          list
            .map((x) => x.name)
            .filter(Boolean)
            .slice(-22)
            .join(", "),
      );
    if (n > 0 && scroll)
      shell(
        "input",
        "swipe",
        String(width),
        "1340",
        String(width),
        "650",
        "470",
      );
    pause(650);
  }
  throw Error(label);
}
function tap(label: string, scroll = true) {
  const { l, t, r, b } = find(label, scroll);
  shell(
    "input",
    "tap",
    String(Math.floor((l + r) / 2)),
    String(Math.floor((t + b) / 2)),
  );
  pause(600);
}
function enter(text: string) {
  tap("field");
  shell("input", "text", text);
  pause(500);
  if (shell("dumpsys", "input_method").includes("mInputShown=true"))
    shell("input", "keyevent", "4");
}
launch(390, 1, false);
tap("Set up DayOS");
enter("Layout");
tap("Continue");
tap("Continue");
tap("Continue");
enter("Wallet");
tap("Save account");
find("Quick add", false);
for (const dp of [320, 360, 390, 430]) {
  launch(dp, 1.3, dp === 360 || dp === 430);
  find("Quick add", false);
  const dock = nodes()
    .filter(
      (x) =>
        ["Today", "Finance", "Planner", "Notes", "More", "Quick add"].includes(
          x.name,
        ) && x.t > 1400,
    )
    .sort((a, b) => a.l - b.l);
  assert.equal(dock.length, 6, JSON.stringify(dock));
  for (const [i, item] of dock.entries()) {
    assert(
      item.l >= (dock[i - 1]?.r ?? 0) &&
        item.r <= dp * 2 &&
        item.r - item.l >= 87 &&
        item.b - item.t >= 87,
      JSON.stringify(item),
    );
  }
  const tab = dock[1]!;
  shell(
    "input",
    "tap",
    String(Math.floor((tab.l + tab.r) / 2)),
    String(Math.floor((tab.t + tab.b) / 2)),
  );
  find("Overview", false);
  tap("Accounts");
  find("Forest card");
  tap("Forest card");
  tap("Overview");
  tap("2D");
  assert(find("2D", false).selected, "2D toggle not selected");
  tap("3D", false);
  assert(find("3D", false).selected, "3D toggle not selected");
  tap("Previous day");
  console.log(
    "PASS",
    dp,
    "dp at 1.3x font, dock bounds, wallet and calendar modes",
  );
}
