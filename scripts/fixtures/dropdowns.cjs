async function openDropdown(locator) {
  const page = locator.page();
  const trigger = locator.and(page.getByRole('combobox'));
  if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
  const handle = await trigger.elementHandle();
  const id = await page.waitForFunction(element => element.getAttribute('aria-controls'), handle).then(result => result.jsonValue());
  await handle.dispose();
  return page.locator(`[id=${JSON.stringify(id)}]`);
}
async function chooseDropdown(trigger, value) {
  const list = await openDropdown(trigger);
  await list.locator(`[role="option"][data-value=${JSON.stringify(value)}]`).click();
}
async function dropdownLabels(trigger) {
  const list = await openDropdown(trigger);
  const labels = await list.getByRole('option').allTextContents();
  await trigger.page().keyboard.press('Escape');
  return labels;
}
module.exports = { openDropdown, chooseDropdown, dropdownLabels };
