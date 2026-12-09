/* Opens the 弾幕遊戯 float window (site/float-window.js) on a page via
   ?open=arcade and waits for the arcade lobby. ?open is stripped from the URL
   on arrival, so a reload does not reopen the window: call this again. */
const ARCADE_VIEW = "#site-arcade .vn-danmaku-view:not([hidden])";

async function openArcade(page, base, pagePath = "") {
  const url = new URL(pagePath, base);
  url.searchParams.set("open", "arcade");
  await page.goto(url.href);
  await page.locator(ARCADE_VIEW).waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(
    () => document.querySelector("#site-arcade")?.dataset.danmakuState === "lobby"
  );
}

module.exports = { openArcade, ARCADE_VIEW };
