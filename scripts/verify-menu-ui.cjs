// Exercise the normal page, with deterministic local inputs. Never forward a Slurm connection.
const assert = require('node:assert/strict');
const {existsSync} = require('node:fs');
const {chromium} = require('playwright-core');
const {scenario} = require('../fixtures/scenarios/index.ts');
const {fixtureSnapshot} = require('../apps/slurm/fixture.ts');

const url = process.argv.includes('--preview') ? 'http://127.0.0.1:4173/' : 'http://127.0.0.1:5173/';
const button = (page, name) => page.getByRole('button', {name, exact: true});
const focused = (page, selector) => page.locator(selector + ':focus').waitFor();
const press = (page, key) => page.keyboard.press(key);

async function checkLayout(page) {
  const issues = await page.evaluate(() => {
    const selectors = [
      'html', '.source-header', '.scene-title', '.map-toolbar', '#details-panel', '.panel-switch',
      '.partition-capacity', '.capacity-row', '.map-drawer', '#map-settings', '.user-jobs', '#job-follow-card', '.slurm-panel', '.slurm-table', '.slurm-table tbody tr',
    ];
    const overflow = [...document.querySelectorAll(selectors.join(','))]
      .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map(el => [el.id || el.className || el.tagName,el.parentElement?.tagName,el.clientWidth,el.scrollWidth,el.innerText?.slice(0,40)]);
    const canvas = document.querySelector('.canvas-interaction')?.getBoundingClientRect();
    if (canvas) {
      for (const el of document.querySelectorAll('.scene-title, aside, [role=tooltip], .map-drawer, .stale-note')) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height && r.right > canvas.left && r.left < canvas.right &&
            r.top < canvas.bottom - 1 && r.bottom > canvas.top + 1) overflow.push('Superposition ' + el.className);
      }
    }
    return overflow;
  });
  assert.deepEqual(issues, []);
}

async function start(browser, width, height, touch) {
  const page = await browser.newPage({viewport: {width,height}, reducedMotion:'reduce', hasTouch:touch, isMobile:touch});
  page.setDefaultTimeout(15_000);
  const errors = [];
  const sockets = {sent:[], errors};
  page.on('pageerror', e => errors.push(e.message));
  await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:8787\//, ws => {
    sockets.sim = ws;
    const profile = new URL(ws.url()).searchParams.get('scenario');
    if (profile !== 'lively') ws.send(JSON.stringify(scenario(profile, 19, 'menu-test')));
  });
  await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:8788\//, ws => {
    sockets.slurm = ws;
    ws.onMessage(message => sockets.sent.push(message));
  });
  await page.goto(url);
  await page.locator('#job-demo').waitFor();
  return {page, sockets};
}

async function desktop(browser) {
  const {page, sockets} = await start(browser, 1366, 820, false);
  const status = page.locator('.source-header .connection strong');
  await page.locator('.loading-message').waitFor();
  assert.doesNotMatch(await status.innerText(), /En direct/);
  assert.match(await page.locator('.telemetry').innerText(), /—/);
  await press(page, 'Tab');
  await focused(page, '.source-nav button');
  await press(page, 'Tab');
  await focused(page, '#simulation-profile');
  await press(page, 'Tab');
  await focused(page, '#open-jobs');
  await press(page, 'Enter');
  await focused(page, '#job-search');
  assert.doesNotMatch(await page.locator('.job-explorer').innerText(), /Tous les jobs \(0\)/);
  sockets.sim.send('{}');
  await page.getByText('Message invalide rejeté', {exact:true}).waitFor();
  sockets.sim.send(JSON.stringify(scenario('lively', 2, 'menu-test')));
  await page.getByText('En direct',{exact:true}).waitFor();
  await page.getByLabel('Configuration').selectOption('slurm30');
  await page.locator('canvas').waitFor();
  await page.locator('#freeze:enabled').click();
  assert.match(await status.innerText(), /Relecture en pause/);
  await page.locator('#map-partition').selectOption('short');
  const scope = page.locator('#map-partition');
  const cpu = button(page, 'Périmètre · CPU alloués');
  const tip = page.getByRole('tooltip');
  await cpu.hover();
  assert.match(await tip.innerText(), /toutes partitions confondues/);
  await checkLayout(page);
  await page.mouse.move(0,0);
  await tip.waitFor({state:'hidden'});
  await scope.focus();
  await press(page, 'Shift+Tab');
  await focused(page, '.telemetry button:last-of-type');
  assert.equal(await cpu.getAttribute('aria-describedby'), await tip.getAttribute('id'));
  await press(page, 'Escape');
  await tip.waitFor({state:'hidden'});
  assert.equal(await scope.inputValue(), 'short');
  for (let i=0; i<5; i++) await press(page, 'Tab');
  await focused(page, '#display-toggle');
  const canvasTop = (await page.locator('.canvas-interaction').boundingBox()).y;
  await press(page, 'Space');
  await focused(page, '#display-heading');
  await checkLayout(page);
  assert.equal((await page.locator('.canvas-interaction').boundingBox()).y, canvasTop);
  const totals = await page.locator('.telemetry').innerText();
  await page.locator('#map-account').selectOption('chercheur-6');
  await page.locator('#resource-highlight').selectOption('cpu');
  await page.locator('#drone-mode').selectOption('off');
  await press(page, 'Escape');
  await focused(page, '#display-toggle');
  assert.equal(await page.locator('#display-toggle').getAttribute('aria-expanded'), 'false');
  assert.equal(await scope.inputValue(),'short');
  assert.equal(await page.locator('.telemetry').innerText(), totals);
  assert.match(await page.locator('.active-context').innerText(), /chercheur-6/);
  const history = page.locator('#session-history');
  await history.locator('summary').first().click();
  await history.locator('#session-position').waitFor();
  await checkLayout(page);
  await press(page,'Escape');
  await focused(page,'#session-history > summary');
  assert.equal(await history.evaluate(el => el.open), false);
  assert.equal(await scope.inputValue(), 'short');
  await button(page, 'Mes jobs').click();
  await focused(page, '#user-jobs-filter');
  assert.equal(await page.locator('#user-jobs-filter').inputValue(), 'chercheur-6');
  await page.locator('#job-search').fill('t10');
  await page.locator('.job-results button').first().click();
  await focused(page, '#job-follow-card');
  await page.locator('#user-jobs-filter').selectOption('chercheur-2');
  assert.equal(await scope.inputValue(), 'short');
  assert.match(await page.locator('#job-follow-card').innerText(),/Nœud cible en maintenance/);
  await button(page, 'Inspection').click();
  await page.locator('#inspect-node').selectOption('node3');
  assert.match(await page.locator('#node-inspection').innerText(), /Maintenance simulée/);
  await button(page,'Jobs').click();
  assert.equal(await page.locator('#job-search').inputValue(), 't10');
  await button(page,'Observatoire Slurm').click();
  await slurm(page, sockets, false);
  await button(page,'Simulation 3D').click();
  await focused(page, '.source-nav [aria-current]');
  await page.locator('canvas').waitFor();
  assert.match(await status.innerText(), /Relecture en pause/);
  assert.equal(await scope.inputValue(), 'short');
  assert.equal(await page.locator('#job-search').inputValue(), 't10');
  assert.match(await page.locator('#job-follow-card').innerText(), /Nœud cible en maintenance/);
  await button(page, 'Effacer la recherche').click();
  await focused(page, '#job-search');
  assert.equal(await page.locator('#job-search').inputValue(),'');
  assert.match(await page.locator('#job-follow-card').innerText(), /Nœud cible en maintenance/);
  assert.deepEqual(sockets.errors, []);
  await page.close();
  console.log('Menus au clavier et à la souris, périmètres, inspection et retour à la relecture vérifiés');
}

async function slurm(page, sockets, touch) {
  const activate = locator => touch ? locator.tap() : locator.click();
  await focused(page,'.source-nav [aria-current]');
  await page.getByText('Lecture seule',{exact:true}).waitFor();
  await page.locator('.slurm-panel code').waitFor();
  assert.equal(await page.locator('canvas, #freeze:visible, #job-demo:visible, .slurm-table').count(),0);
  const old = {...fixtureSnapshot(0), observedAt: new Date(Date.now()-40_000).toISOString()};
  sockets.slurm.send(JSON.stringify(old));
  await page.locator('.slurm-panel h1').getByText('Jeu de test').waitFor();
  await page.getByText(/Données non actualisées/).waitFor();
  await checkLayout(page);
  sockets.slurm.send(JSON.stringify(fixtureSnapshot(1)));
  await page.getByText('Flux reçu', {exact:true}).waitFor();
  const search = page.locator('#slurm-filter');
  await search.fill('resources');
  await page.getByRole('rowheader', {name:/1043/}).waitFor();
  assert.equal(await page.locator('.slurm-table tbody tr').count(),1);
  assert.match(await page.locator('.slurm-table').innerText(),/Ressources demandées/);
  assert.match(await page.locator('#slurm-jobs').innerText(),/1 sur 5/);
  await page.getByText('Aucun nœud ne correspond au filtre.').waitFor();
  await activate(button(page, 'Effacer'));
  await focused(page,'#slurm-filter');
  await activate(button(page, 'Nœuds · 3'));
  await focused(page, '#slurm-nodes');
  sockets.slurm.send(JSON.stringify(fixtureSnapshot(2)));
  await page.locator('#slurm-jobs').getByText('4 sur 4').waitFor();
  assert.doesNotMatch(await page.locator('.slurm-panel').innerText(), /1042/);
  await checkLayout(page);
  assert.deepEqual(sockets.sent, []);
}

async function mobile(browser) {
  const {page, sockets} = await start(browser, 320, 740, true);
  await page.locator('#job-demo').tap(); // The first demo works even without a simulator frame.
  await focused(page, '#job-follow-card');
  await page.locator('.job-steps button:last-child').tap();
  await page.locator('.inspect-job-node').waitFor();
  await button(page, 'Observatoire Slurm').tap();
  await slurm(page, sockets, true);
  await button(page, 'Simulation 3D').tap();
  await page.locator('#job-follow-card .inspect-job-node').waitFor();
  assert.equal(await page.locator('#session-position').inputValue(), '1');
  await page.locator('#job-follow-card').getByRole('button', {name:'Quitter la démo'}).tap();
  await focused(page, '#job-demo');
  await page.locator('#simulation-profile').selectOption('atlas');
  await page.locator('canvas').waitFor();
  await page.locator('#freeze:enabled').tap();
  for (const [width, height] of [[320,740],[390,844],[740,360],[850,640],[900,740]]) {
    await page.setViewportSize({width,height});
    await checkLayout(page);
    const help = button(page, 'Périmètre · comptes en calcul');
    await help.tap();
    await page.getByRole('tooltip').filter({hasText:/une seule fois/}).waitFor();
    await checkLayout(page);
    await help.tap();
    await page.getByRole('tooltip').waitFor({state:'hidden'});
    await button(page,'Affichage').tap();
    await focused(page,'#display-heading');
    await checkLayout(page);
    await page.getByLabel('Décor paysager').tap();
    await button(page,'Retour à la carte').tap();
    await focused(page,'#display-toggle');
    await scopeAndPanels(page);
    if (width === 320) await drawers(page);
  }
  assert.deepEqual(sockets.errors, []);
  await page.close();
  console.log('Tactile émulé, aides et panneaux vérifiés de 320 à 900 px, Slurm sur fixture uniquement');
}

async function scopeAndPanels(page) {
  await page.locator('#map-partition').selectOption('mem');
  await button(page,'Mes jobs').tap();
  await focused(page, '#user-jobs-filter');
  await page.locator('#user-jobs-filter').selectOption('chercheur-1');
  assert.equal(await page.locator('#map-partition').inputValue(), 'mem');
  await checkLayout(page);
  await button(page, 'Partitions').tap();
  await checkLayout(page);
  if (page.viewportSize().width<=850) {
    await button(page, 'Voir la carte').tap();
    await focused(page, '#map-partition');
  }
  await button(page, 'Global').tap();
  assert.equal(await page.locator('#map-partition').inputValue(), 'all');
}

async function drawers(page) {
  for (const name of ['Tendance de la file', 'Ressources du périmètre', 'File et réservations',
    'Lire le paysage', 'Historique et réservations', 'Capacités par partition']) {
    const toggle = page.locator('summary').filter({hasText: name}).first();
    await toggle.tap();
    assert.equal(await toggle.evaluate(el => el.parentElement.open), true);
    await checkLayout(page);
  }
  const widths = await page.locator('.capacity-bar').evaluateAll(rows => rows.map(row => row.clientWidth));
  assert.ok(widths.length > 1 && widths.every(width => width > 0 && width === widths[0]));
  assert.match(await page.locator('.partition-capacity').innerText(),/Libre|Alloué|Partiellement alloué/);
  await page.locator('#partition').selectOption('mem');
  assert.equal(await page.locator('#map-partition').inputValue(), 'mem');
  await page.locator('.capacity-row .waiting-open').tap();
  await focused(page, '#waiting-panel');
  await button(page, 'Fermer la zone').tap();
  await focused(page, '#inspect-node');
  await checkLayout(page);
  await button(page,'Partitions').tap();
}

async function main() {
  const executablePath = process.env.CLUSTERSCAPE_BROWSER || [
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);
  const browser = await chromium.launch({executablePath});
  try {
    await desktop(browser);
    await mobile(browser);
  } finally {
    await browser.close();
  }
}

main().catch(error => {console.error(error);process.exitCode=1;});
