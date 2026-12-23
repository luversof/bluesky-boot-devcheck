// verify-devcheck driver, called by `verify.sh drive [feature]`: node drive.cjs <feature or ""> <base url> <evidence dir>
// Opens the dev-check pages in headless Chrome, acts as a user, and appends PASS/FAIL lines to <evidence>/result.txt.
// Exit codes: 0 all PASS, 1 any FAIL or page error, 2 bad arguments or setup.
const fs = require("fs");
const os = require("os");
const path = require("path");

const [feature, base, out] = process.argv.slice(2);
const root = base && new URL(base).origin;
const prefix = base && new URL(base).pathname;
let failed = false;

function log(line) {
  console.log(line);
  fs.appendFileSync(path.join(out, "result.txt"), line + "\n");
}
function fail(line) {
  failed = true;
  log("FAIL " + line);
}
// what a feature gets besides its page; every line and file carries the feature name, since features run side by side
const tools = (name, page) => ({
  expect(label, actual, want) {
    const ok = want instanceof RegExp ? want.test(actual) : actual === want;
    const line = `${name}: ${label}: ${JSON.stringify(actual)}`;
    if (ok) log("PASS " + line);
    else fail(`${line} want ${want}`);
  },
  // screenshot + visible text of the state just checked
  async shot(step) {
    const file = path.join(out, `${name}-${step}`);
    await page.screenshot({ path: file + ".png" });
    fs.writeFileSync(file + ".txt", page.url() + "\n\n" + (await page.innerText("body")));
  },
});
const visible = (page, css) => page.locator(css).filter({ visible: true });
const loaded = (page) => page.waitForFunction(() => /Controller|Util/.test(document.getElementById("devCheckSummary").textContent));

const features = {
  async list(page, { expect, shot }) {
    await page.goto(base);
    await loaded(page);
    expect("the bare prefix opens the list", new URL(page.url()).pathname, prefix + "/index");
    expect("summary counts", await page.innerText("#devCheckSummary"), /^\d+개 Controller \/ \d+개 Method \/ \d+개 URL$/);
    expect("displayable=false is not listed", await page.locator("#devCheckInfoList", { hasText: "/verify/hidden" }).count(), 0);

    await page.click("#devCheckSearchInput");
    await page.keyboard.type("verify fruit");
    expect("search finds the description", await page.innerText("#devCheckSummary"), "검색 결과: 1개 Controller / 1개 Method / 1개 URL");
    expect("search is in the address", new URL(page.url()).hash, "#verify%20fruit");
    await shot("search");

    await page.fill("#devCheckSearchInput", "");
    await page.keyboard.type("zzz-none");
    expect("no match shows the empty text", await page.locator("#noResults").isVisible(), true);

    await page.goto("about:blank");
    await page.goto(base + "/index#50%");
    await loaded(page);
    expect("broken #50% is searched as written", await page.inputValue("#devCheckSearchInput"), "50%");

    await page.goto("about:blank");
    await page.goto(base + "/index");
    await loaded(page);
    await page.click("#goToUtilBtn");
    await loaded(page);
    await page.click("#expandAllBtn");
    const util = await page.innerText("#devCheckUtilInfoList");
    expect("util page lists greet with its description", /greet[\s\S]*verify greeting/.test(util), true);
    expect("util page hides displayable=false", util.includes("hiddenGreet"), false);
    await shot("util");
  },

  async favorites(page, { expect, shot }) {
    await page.goto(base + "/index#verify fruit");
    await loaded(page);
    await visible(page, ".fav-btn").click();
    expect("star shows it in the bar", await page.innerText("#favoritesBar"), /fruit/);
    await page.goto(base + "/index");
    await page.reload();
    await loaded(page);
    expect("favorite survives a reload", await page.innerText("#favoritesBar"), /fruit/);
    await page.click("#favoritesBar .fav-label");
    expect("clicking it searches", await page.innerText("#devCheckSummary"), /^검색 결과: 1개 Controller/);
    await shot("bar");

    page.once("dialog", (d) => d.accept());
    await page.click("#editFavBtn");
    await page.click("#favoritesBar .fav-delete");
    expect("delete empties the bar", await page.locator("#favoritesBar").isVisible(), false);
  },

  async "json-view"(page, { expect, shot }) {
    await page.goto(base + "/index#verify fruit");
    await loaded(page);
    await visible(page, ".url-item a:not(.url-raw)").click();
    await page.waitForFunction(() => document.getElementById("jvRows").textContent);
    expect("URL link opens the tree", await page.innerText("#jvRows"), /name[\s\S]*apple|apple[\s\S]*name/);
    await page.fill("#jvSearch", "");
    await page.click("#jvSearch");
    await page.keyboard.type("price:1200");
    await page.waitForFunction(() => /검색 결과/.test(document.getElementById("jvSummary").textContent));
    expect("key:value search hides the other key", (await page.innerText("#jvRows")).includes("apple"), false);
    await shot("tree");
    await page.click("#tabRaw");
    expect("raw tab shows the JSON", JSON.parse(await page.innerText("#jvRaw")).price, 1200);

    await page.fill("#jvUrl", prefix + "/verify/fruit/{id}");
    await page.keyboard.press("Enter");
    expect("{id} URL asks for a value", await page.innerText("#jvMessage"), /파라미터/);
    await page.fill("#jvUrl", "https://example.com/x");
    await page.keyboard.press("Enter");
    expect("other origin is refused", await page.innerText("#jvMessage"), /동일 출처/);
    expect("refused URL is not a link", await page.getAttribute("#jvRawOpen", "href"), "#");

    await page.goto(`${base}/jsonView?url=${encodeURIComponent(prefix + "/blueskyBoot/core/blueskyModulePropertiesMap")}`);
    await page.click("#tabTable"); // hidden until the payload has a modules map
    expect("table tab lists the modules", await page.innerText("#jvTblWrap"), /alpha[\s\S]*beta/);
    await shot("table");
  },

  async "properties-view"(page, { expect, shot }) {
    const suggestions = () => page.locator("#pvAc .pv-ac-item .k").allInnerTexts();
    const type = async (text) => {
      await page.fill("#pvEditor", "");
      await page.click("#pvEditor");
      await page.keyboard.type(text);
    };
    await page.goto(base + "/index");
    await loaded(page);
    await page.click("#goToPropsBtn");
    await page.waitForFunction(() => document.getElementById("pvEditor").placeholder.startsWith("예)"));

    await type("bluesky-boot.locale.modules.");
    expect("module names are suggested", (await suggestions()).join(), "bluesky-boot.locale.modules.alpha.,bluesky-boot.locale.modules.beta.");
    await type("bluesky-boot.locale.modules.alpha.");
    expect("module level offers the parent's keys", (await suggestions()).includes("bluesky-boot.locale.modules.alpha.enabled-locales"), true);
    await shot("completion");
    await type("bluesky-boot.locale.");
    expect("parent is not suggested", (await suggestions()).filter((k) => /\.parent(\.|$)/.test(k)).length, 0);

    await page.keyboard.press("Escape");
    await page.click("#pvLoadBtn");
    const text = await page.inputValue("#pvEditor");
    expect("project settings load", /^bluesky-boot\.locale\.modules\.beta\.enabled-locales=en_US$/m.test(text), true);
    const row = (module) => page.locator("#pvResult tr", { hasText: `modules.${module}.enabled-locales` }).innerText();
    expect("alpha inherits the parent value", await row("alpha"), /ko_KR\s+parent/);
    expect("beta overrides it", await row("beta"), /en_US[\s\S]*module:beta/);
    await shot("loaded");
  },

  // needs: launch --bluesky-boot.dev-check.enabled=false
  async disabled(page, { expect }) {
    for (const p of ["/index", "/util", "/jsonView", "/propertiesView", "/favorites.js", "/json.js", "/devCheckInfoList",
      "/devCheckUtilInfoList", "/devcheck/core/activeProfiles", "/devcheck/metadata/applicationProperties?prefix=bluesky-boot",
      "/devcheck/logging/logback/logView", "/verify/fruit"]) {
      expect(p, (await page.request.get(base + p)).status(), 404);
    }
    expect("own controller without the prefix", (await page.request.get(root + "/verify/fruit")).status(), 404);
  },
};

// without a name: every feature the baseline launch supports
const names = feature ? [feature] : Object.keys(features).filter((n) => n !== "disabled");

async function run(browser, name) {
  // a new page has its own empty localStorage, so favorites never leak between runs
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const { expect, shot } = tools(name, page);
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => fail(`${name}: page error: ${e.message}`));
  page.on("console", (m) => {
    // Chrome asks for /favicon.ico by itself; the dev-check pages never do
    if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) fail(`${name}: console: ${m.text()} ${m.location().url}`);
  });
  try {
    await features[name](page, { expect, shot });
  } catch (e) {
    fail(`${name}: ${e.message}`);
    await shot("error");
  }
}

(async () => {
  if (!out || !features[names[0]]) {
    console.error("usage: verify.sh drive [" + Object.keys(features).join("|") + "]");
    process.exit(2);
  }
  let chromium;
  for (const dir of ["playwright", path.join(os.homedir(), ".bluesky-qa", "node_modules", "playwright")]) {
    try { chromium = require(dir).chromium; break; } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; }
  }
  if (!chromium) {
    console.error("playwright not found. Install once: cd ~/.bluesky-qa && npm i playwright (it drives the installed Chrome)");
    process.exit(2);
  }
  log(`== drive ${names.join(" ")} ${base}`);
  const browser = await chromium.launch({ channel: "chrome" });
  await Promise.all(names.map((name) => run(browser, name)));
  await browser.close();
  console.log("evidence: " + out);
  process.exit(failed ? 1 : 0);
})();
