// Optional local browser check. See docs/parcours-job.md for prerequisites.
const assert = require('node:assert/strict');
const {existsSync} = require('node:fs');
const {chromium} = require('playwright-core');
const {scenario} = require('../fixtures/scenarios/index.ts');

async function demo(page, width) {
  await page.setViewportSize({width, height: width < 500 ? 740 : 900});
  const press = key => page.keyboard.press(key);
  const card = page.locator('#job-follow-card');
  const journal = page.locator('#session-journal');
  const mode = page.locator('#journal-mode');
  const focused = selector => page.locator(selector + ':focus').waitFor();
  const checkWidth = async () => {
    const overflow = await page.locator('html, #details-panel, #job-follow-card, #session-journal, .journal-rows')
      .evaluateAll(els => els.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.tagName));
    assert.deepEqual(overflow, []);
  };

  await page.goto(process.argv.includes('--preview') ? 'http://127.0.0.1:4173/' : 'http://127.0.0.1:5173/');
  await page.locator('#job-demo').waitFor();
  for (let i = 0; i < 5 && !await page.locator('#job-demo:focus').count(); i++) await press('Tab');
  await focused('#job-demo');
  await press('Enter');
  await focused('#job-follow-card');
  assert.match(await card.innerText(), /Nœud cible en maintenance/);
  assert.match(await card.innerText(), /Aucun nœud alloué/);
  assert.doesNotMatch(await card.innerText(), /node3/);
  assert.equal(await page.locator('#map-partition').inputValue(), 'short');
  await checkWidth();
  for (let i = 0; i < 3; i++) await press('Tab');
  await focused('.job-steps button:last-child');
  await press('Space');
  await card.getByRole('button', {name: 'Inspecter le nœud node3'}).waitFor();
  assert.match(await page.locator('.map-job-journey').innerText(), /node3/);
  assert.equal(await page.locator('#session-position').inputValue(), '1');
  await checkWidth();

  await card.getByRole('button', {name: 'Historique de t10'}).click();
  await focused('#journal-heading');
  await mode.waitFor();
  assert.equal(await mode.inputValue(), 'job');
  assert.equal(await journal.locator('.journal-entry').count(), 1);
  await press('Tab');
  await focused('#journal-mode');
  await press('c'); // Changements, via the native select's type-ahead.
  await journal.getByText('Maintenance → Prêt').waitFor();
  await checkWidth();
  await press('Tab');
  await press('Tab');
  await press('Enter');
  await focused('#node-inspection');
  assert.match(await page.locator('#node-inspection').innerText(), /12:00:40 UTC simulées/);
  await press('Tab');
  await press('Enter');
  await focused('#journal-heading');
  await journal.getByRole('button', {name: /Voir le job t10/}).click();
  await focused('#job-follow-card');
  await card.getByRole('button', {name: /Avant/}).click();
  await card.locator('.waiting-explanation').waitFor();
  assert.equal(await journal.locator('.journal-entry').count(), 0);
  await card.getByRole('button', {name: 'Quitter la démo'}).click();
  await focused('#job-demo');
  assert.equal(await page.getByLabel('Configuration').inputValue(), 'lively');
  console.log('Démo, clavier et journal vérifiés à ' + width + ' px');
}

async function recording(page) {
  // Feed actual scenario snapshots through the UI's connector. Omit the first t10 start.
  let connected;
  const ready = new Promise(resolve => {connected = resolve;});
  await page.routeWebSocket(/:8787\/\?scenario=slurm30$/, ws => connected(ws));
  await page.reload();
  await page.getByLabel('Configuration').selectOption('slurm30');
  const socket = await Promise.race([ready, new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Connexion au scénario simple absente')), 12_000).unref();
  })]);
  const slider = page.locator('#session-position');
  for (const [i, sequence] of [13, 14, 19, 21, 27, 28, 49, 50].entries()) {
    socket.send(JSON.stringify(scenario('slurm30', sequence, 'browser-test')));
    await page.waitForFunction(count =>
      document.querySelector('#session-position').getAttribute('aria-valuetext')?.startsWith(count + ' sur ' + count),
    i + 1);
  }
  await page.locator('#map-partition').selectOption('short');
  await page.locator('#session-history > summary').click();
  await page.locator('#journal-heading').click();
  const mode = page.locator('#journal-mode');
  await mode.selectOption('starts');
  const entries = page.locator('.journal-entry');
  assert.equal(await entries.count(), 1);
  assert.match(await entries.first().innerText(), /12:01:40/);
  assert.equal(await page.locator('li.journal-gap').count(), 4);
  await entries.first().click();
  await page.locator('#job-follow-card:focus').waitFor();
  const card = page.locator('#job-follow-card');
  await card.getByRole('button', {name: /Historique de t10/}).click();
  await page.locator('#journal-heading:focus').waitFor();
  assert.equal(await entries.count(), 1);
  assert.equal(await page.locator('li.journal-gap').count(), 1);
  await slider.press('ArrowLeft');
  await page.locator('.session-replay > .journal-gap').waitFor();
  assert.match(await slider.getAttribute('aria-valuetext'), /20 relevés manquants/);
  await slider.press('ArrowLeft');
  assert.match(await card.innerText(), /Suivi figé/);
  assert.doesNotMatch(await card.innerText(), /node3|Allocation observée/);
  assert.equal(await page.locator('.map-job-journey').count(), 0);
  await slider.press('End');
  await card.getByRole('button', {name: 'Inspecter le nœud node3'}).waitFor();
  await page.locator('#job-demo').click();
  await card.getByRole('button', {name: 'Quitter la démo'}).click();
  assert.equal(await slider.inputValue(), '7');
  assert.match(await card.innerText(), /12:01:40/);
  console.log('Relevés manquants, nouvelle soumission et retour en relecture vérifiés');
}

async function main() {
  const executablePath = process.env.CLUSTERSCAPE_BROWSER || [
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);
  const browser = await chromium.launch({executablePath});
  try {
    const page = await browser.newPage({reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(12_000);
    for (const width of [1366, 320]) await demo(page, width);
    await recording(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
