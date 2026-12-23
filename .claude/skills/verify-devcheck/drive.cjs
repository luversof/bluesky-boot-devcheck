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

    const fruit = page.locator('[data-method-id$="::fruit"]');
    expect("groups start closed", await fruit.isVisible(), false);
    await page.click(".devcheck-group-header >> text=VerifyDevCheckController");
    expect("a click on the controller opens it", await fruit.isVisible(), true);
    await page.click("#expandAllBtn");
    expect("expand all turns into collapse all", await page.innerText("#expandAllBtn"), "▼ 모두 접기");
    await page.click("#expandAllBtn");
    expect("collapse all closes the groups", await fruit.isVisible(), false);
    await page.keyboard.press("Control+f");
    expect("Ctrl+F goes to the search box", await page.evaluate(() => document.activeElement.id), "devCheckSearchInput");

    await page.click("#expandAllBtn");
    await page.click("#devCheckSearchInput");
    await page.keyboard.press("Shift");
    expect("a key that types nothing keeps the groups open", await fruit.isVisible(), true);
    await page.keyboard.type("verify fruit");
    expect("search finds the description", await page.innerText("#devCheckSummary"), "검색 결과: 1개 Controller / 1개 Method / 1개 URL");
    expect("search is in the address", new URL(page.url()).hash, "#verify%20fruit");
    await shot("search");
    const [raw] = await Promise.all([page.waitForEvent("popup"), visible(page, ".url-raw").click()]);
    await raw.waitForLoadState();
    expect("원본 opens the plain JSON in a new tab", JSON.parse(await raw.innerText("body")).name, "apple");
    await raw.close();

    await page.fill("#devCheckSearchInput", "");
    await page.keyboard.type("logView");
    const [logs] = await Promise.all([page.waitForEvent("popup"), visible(page, ".url-raw").click()]);
    await logs.waitForLoadState();
    expect("the log view holds recent log lines", JSON.parse(await logs.innerText("body")).some((l) => l.includes(" INFO ")), true);
    await logs.close();

    await page.fill("#devCheckSearchInput", "");
    await page.keyboard.type("three urls");
    const urls = visible(page, ".url-item");
    expect("only two URLs show at first", await urls.count(), 2);
    await page.click("text=+1개 더보기");
    expect("더보기 shows the third", await urls.count(), 3);

    await page.fill("#devCheckSearchInput", "");
    await page.keyboard.type("zzz-none");
    expect("no match shows the empty text", await page.locator("#noResults").isVisible(), true);

    await page.fill("#devCheckSearchInput", "verify fruit"); // like a paste with the mouse: no key press
    expect("pasted text filters", await page.innerText("#devCheckSummary"), /^검색 결과: 1개 Controller/);
    await page.goto(base + "/index#");
    await page.waitForFunction(() => !document.getElementById("devCheckSearchInput").value);
    expect("clearing the address clears the filter", await page.innerText("#devCheckSummary"), /^\d+개 Controller/);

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
    expect("util page hides instance methods", util.includes("instanceGreet"), false);
    await shot("util");
  },

  async favorites(page, { expect, shot }) {
    const star = (method) => page.click(`[data-method-id$="::${method}"] .fav-btn`);
    const bar = async () => (await page.locator("#favoritesBar .fav-text").allInnerTexts()).join();
    const open = async (address) => {
      await page.goto("about:blank");
      await page.goto(base + address);
      await loaded(page);
    };
    const dialogs = [];
    page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });

    await open("/index#fruit");
    await star("fruit");
    await star("fruitById");
    expect("stars show in the bar", await bar(), "fruit,fruitById");
    await open("/index");
    expect("favorites survive a reload", await bar(), "fruit,fruitById");
    await page.click("#favoritesBar .fav-label >> text=fruitById");
    expect("clicking one searches", await page.innerText("#devCheckSummary"), /^검색 결과: 1개 Controller \/ 1개 Method/);
    await shot("bar");

    await page.click("#editFavBtn");
    const second = page.locator(".fav-item").nth(1);
    const { width } = await second.boundingBox();
    await page.locator(".fav-handle").first().dragTo(second, { targetPosition: { x: width - 3, y: 5 } });
    await open("/index");
    expect("dragging changes the order for good", await bar(), "fruitById,fruit");

    await open("/util#greet");
    expect("the util page has its own bar", await bar(), "");
    await star("greet");
    expect("util star shows in the bar", await bar(), "greet");
    await page.click("#copyFavBtn");
    await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes("greet"));
    await page.evaluate(() => localStorage.clear()); // stands for another browser that receives the copied text
    await open("/util");
    await page.click("#pasteFavBtn");
    await page.waitForSelector("#favoritesBar .fav-text");
    expect("paste brings the util favorite back", await bar(), "greet");
    await open("/index");
    expect("paste brings the controller favorites back", await bar(), "fruitById,fruit");
    expect("copy and paste report the count", dialogs.splice(0).join(" | "), "Favorites copied to clipboard (3) | Imported 3 items. Total now: 3");

    await page.click("#editFavBtn");
    await page.locator("#favoritesBar .fav-delete").first().click();
    expect("delete asks first", dialogs.join(), "정말로 즐겨찾기를 삭제하시겠습니까?");
    await open("/index#fruit");
    await star("fruit");
    expect("a second click on the star removes it and hides the empty bar", await page.locator("#favoritesBar").isVisible(), false);
  },

  async "json-view"(page, { expect, shot, allowed }) {
    const treeReady = () => page.waitForFunction(() => document.getElementById("jvRows").textContent);
    const openFruit = async () => {
      await visible(page, ".url-item a:not(.url-raw)").first().click(); // several prefixes list several URLs
      await treeReady();
    };
    const load = async (address) => {
      await page.fill("#jvUrl", address);
      await page.keyboard.press("Enter");
    };
    const search = async (text) => {
      await page.fill("#jvSearch", "");
      await page.click("#jvSearch");
      await page.keyboard.type(text);
      await page.keyboard.press("Enter");
      return page.innerText("#jvSummary");
    };
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    await page.goto(base + "/index#verify fruit");
    await loaded(page);
    await openFruit();
    expect("URL link opens the tree", /name[\s\S]*apple/.test(await page.innerText("#jvRows")), true);
    await page.click("text=⬅ Controller List");
    await loaded(page);
    expect("back keeps the list filtered", new URL(page.url()).hash, "#verify%20fruit");
    await openFruit();
    expect("a number above 2^53 is exact", (await page.innerText("#jvRows")).includes("9007199254740993"), true);
    await page.click("#jvRows >> text=price");
    await page.click("text=경로 복사");
    await page.waitForSelector("#jvToast.show");
    expect("a clicked node gives its path", await clipboard(), "price");
    await search("price:1200");
    expect("key:value search hides the other keys", (await page.innerText("#jvRows")).includes("apple"), false);
    await shot("tree");
    await page.click("#tabRaw");
    expect("raw tab shows the JSON", JSON.parse(await page.innerText("#jvRaw")).price, 1200);

    await load(prefix + "/verify/fruit/{id}");
    expect("{id} URL asks for a value", await page.innerText("#jvMessage"), /파라미터/);
    await load("https://example.com/x");
    expect("other origin is refused", await page.innerText("#jvMessage"), /동일 출처/);
    expect("refused URL is not a link", await page.getAttribute("#jvRawOpen", "href"), "#");
    allowed.push("/verify/none");
    await load(prefix + "/verify/none");
    await page.waitForSelector("text=요청 실패 (HTTP 404)");
    await load(prefix + "/blueskyBoot/core/property?key=spring.application.name");
    await page.waitForSelector("text=응답이 JSON 형식이 아닙니다.");

    await page.goto(`${base}/jsonView?url=${encodeURIComponent(prefix + "/blueskyBoot/core/blueskyModulePropertiesMap")}`);
    await treeReady();
    expect("A > B looks at every depth", await search("blueskyCoreModuleProperties > alpha"), /^검색 결과: [1-9]/);
    expect("A >> B looks only at direct children", await search("blueskyCoreModuleProperties >> alpha"), /^검색 결과: 0 /);
    // blueskyCoreModuleProperties also contains "module", and must not use it up
    expect("A >> B finds B under an inner A", await search("module >> alpha"), /^검색 결과: [1-9]/);
    await page.fill("#jvSearch", "modules >> beta"); // like a paste with the mouse
    await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "modules >> beta");
    await search("modules >> alpha");
    await page.reload();
    await treeReady();
    expect("the address keeps the search", await page.innerText("#jvSummary"), /^검색 결과: [1-9]/);
    await page.click("#tabTable"); // hidden until the payload has a modules map
    expect("table tab lists parent and modules", await page.innerText("#jvTblWrap"), /parent[\s\S]*alpha[\s\S]*beta/);
    await shot("table");
    await page.click("#jvTblFilter");
    await page.keyboard.type("beta");
    expect("table filter keeps one module", await page.innerText("#jvTblSummary"), /^1 \/ 2 modules/);
    await page.click("text=TSV 복사");
    await page.waitForSelector("text=TSV 복사됨 (3행)");
    expect("TSV has header, parent and beta", (await clipboard()).split("\n").map((l) => l.split("\t")[0]).join(), "module,parent,beta");
  },

  async "properties-view"(page, { expect, shot }) {
    const suggestions = () => page.locator("#pvAc .pv-ac-item .k").allInnerTexts();
    const editor = () => page.inputValue("#pvEditor");
    const type = async (text) => {
      await page.fill("#pvEditor", "");
      await page.click("#pvEditor");
      await page.keyboard.type(text);
    };
    const row = (module) => page.locator("#pvResult tr", { hasText: `modules.${module}.enabled-locales` }).innerText();
    await page.goto(base + "/index");
    await loaded(page);
    await page.click("#goToPropsBtn");
    await page.waitForFunction(() => document.getElementById("pvEditor").placeholder.startsWith("예)"));
    expect("status line counts the modules", await page.innerText("#pvStatus"), /2 modules \/ 0 groups$/);

    await type("bluesky-boot.locale.modules.");
    expect("module names are suggested", (await suggestions()).join(), "bluesky-boot.locale.modules.alpha.,bluesky-boot.locale.modules.beta.");
    await type("bluesky-boot.locale.modules.alpha.");
    expect("module level offers the parent's keys", (await suggestions()).includes("bluesky-boot.locale.modules.alpha.enabled-locales"), true);
    await shot("completion");
    await type("bluesky-boot.locale.");
    expect("parent is not suggested", (await suggestions()).filter((k) => /\.parent(\.|$)/.test(k)).length, 0);
    await type("bluesky-boot.locale.modules.b");
    await page.keyboard.press("Enter");
    await page.keyboard.type("en");
    await page.keyboard.press("Enter");
    expect("Enter completes the key with its configured value", await editor(), "bluesky-boot.locale.modules.beta.enabled-locales=en_US");

    await page.click("#pvLoadBtn");
    expect("project settings load", /^bluesky-boot\.locale\.modules\.beta\.enabled-locales=en_US$/m.test(await editor()), true);
    expect("a secret-named value loads masked", /^bluesky-boot\.core\.modules\.beta\.properties\.api-key=(.*)$/m.exec(await editor())[1], "****");
    expect("a file line that a system property overrides still loads", (await editor()).split("\n").filter((l) => l === "bluesky-boot.locale.enabled-locales=ko_KR").length, 1);
    expect("alpha inherits the parent value", await row("alpha"), /ko_KR\s+parent/);
    expect("beta overrides it", await row("beta"), /en_US[\s\S]*module:beta/);
    await shot("loaded");
    await page.click("#pvConfigOnly");
    await page.click("#pvLoadBtn");
    await page.waitForFunction(() => document.getElementById("pvEditor").value.includes("systemProperties"));
    expect("with system values a key loads once", (await editor()).split("\n").filter((l) => l === "bluesky-boot.locale.enabled-locales=ko_KR").length, 1);
    await page.click("#pvConfigOnly");
    await page.click("#pvLoadBtn");
    await page.waitForFunction(() => !document.getElementById("pvEditor").value.includes("systemProperties"));
    await page.click("#pvEditorFind");
    await page.keyboard.type("enabled-locales");
    await page.keyboard.press("Enter");
    expect("find steps through the matches", await page.innerText("#pvFindCount"), "2 / 2");

    await page.selectOption("#pvCopySource", "beta");
    await page.fill("#pvCopyTarget", "gamma");
    await page.click("#pvCopyBtn");
    await page.waitForSelector("#pvToast.show");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect("module copy renames the module", /^bluesky-boot\.locale\.modules\.gamma\.enabled-locales=en_US$/m.test(copied), true);

    await page.fill("#pvEditor", "bluesky-boot.locale.parent.enabled-locales=fr_FR");
    expect("parent.x counts as x", await row("alpha"), /modules\.alpha\.enabled-locales[\s\S]*fr_FR\s+parent L1/);
    await page.fill("#pvEditor", [
      "bluesky-boot.core.module-groups.g1=alpha,beta",
      "bluesky-boot.locale.enabled-locales=ko_KR",
      "bluesky-boot.locale.groups.g1.enabled-locales=ja_JP",
      "bluesky-boot.locale.modules.beta.enabled-locales=en_US",
      "bluesky-boot.locale.modules.gamma.enabled-locales=fr_FR",
    ].join("\n"));
    expect("valid lines give no problem", await page.innerText("#pvProblems"), /문제 없음/);
    expect("a group value beats the parent", await row("alpha"), /ja_JP[\s\S]*group:g1/);
    expect("a module value beats the group", await row("beta"), /en_US[\s\S]*group:g1[\s\S]*module:beta/);
    expect("a typed module is declared", await row("gamma"), /fr_FR[\s\S]*module:gamma/);
    await shot("groups");
    await page.click("#pvEditor");
    await page.keyboard.press("Control+End");
    await page.keyboard.type("\nfoo");
    expect("a line without a separator is a problem", await page.innerText("#pvProblems"), /L6\s+'=' 또는 ':'/);
    await page.click("text=비우기");
    expect("비우기 empties the editor", await editor(), "");
  },

  // needs: launch --bluesky-boot.dev-check.enabled=false
  async disabled(page, { expect }) {
    for (const p of ["", "/index", "/util", "/jsonView", "/propertiesView", "/favorites.js", "/json.js", "/devCheckInfoList",
      "/devCheckUtilInfoList", "/devcheck/core/activeProfiles", "/devcheck/core/locale", "/devcheck/core/localDateTimeNow",
      "/devcheck/core/zonedDateTimeNow", "/devcheck/metadata/configurationMetadata",
      "/devcheck/metadata/applicationProperties?prefix=bluesky-boot", "/devcheck/logging/logback/logView", "/verify/fruit"]) {
      expect(prefix + p, (await page.request.get(base + p)).status(), 404);
    }
    expect("own controller without the prefix", (await page.request.get(root + "/verify/fruit")).status(), 404);
  },
};

// without a name: every feature the baseline launch supports
const names = feature ? [feature] : Object.keys(features).filter((n) => n !== "disabled");

async function run(chromium, name) {
  // one browser per feature: its own empty localStorage, and its own clipboard while features run side by side
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const { expect, shot } = tools(name, page);
  page.setDefaultTimeout(10000);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: root });
  page.on("pageerror", (e) => fail(`${name}: page error: ${e.message}`));
  // Chrome asks for /favicon.ico by itself; the dev-check pages never do. A feature adds the URLs it breaks on purpose.
  const allowed = ["/favicon.ico"];
  page.on("console", (m) => {
    if (m.type() === "error" && !allowed.some((url) => m.location().url.endsWith(url))) fail(`${name}: console: ${m.text()} ${m.location().url}`);
  });
  try {
    await features[name](page, { expect, shot, allowed });
  } catch (e) {
    fail(`${name}: ${e.message.split("\n")[0]}`);
    await shot("error");
  }
  await browser.close();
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
  await Promise.all(names.map((name) => run(chromium, name)));
  console.log("evidence: " + out);
  process.exit(failed ? 1 : 0);
})();
