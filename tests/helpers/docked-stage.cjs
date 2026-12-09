/* By default a docked Playground shows only its tools; readers who keep the
   character docked set localStorage "site-companion-stage" = "open". These
   checks exercise that docked character, so every page the browser opens
   starts with the preference set. */
module.exports = function keepCharacterDocked(browser) {
  const preference = () => {
    try {
      localStorage.setItem("site-companion-stage", "open");
    } catch (error) {}
  };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...args) => {
    const page = await newPage(...args);
    await page.addInitScript(preference);
    return page;
  };
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const context = await newContext(...args);
    await context.addInitScript(preference);
    return context;
  };
  return browser;
};
