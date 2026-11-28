// The help in tabs and its pictures from the test bench: every tab has its rubrics, short and
// titled, each with its anchor; every « ? » bubble and every link of the help lead to a rubric
// that exists; every picture has its caption, and the tutorial steps their title and text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setDictionary } from '../src/core/i18n.js';
import { HELP_LINK, HELP_TABS, helpParagraph, helpRubrics } from '../src/ui/dialogs.js';
import { HELP_TOPICS, helpLink } from '../src/ui/helpTopics.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)));
const fr = read('data/i18n/fr.json');
const images = read('data/help/images.json');
setDictionary(fr);

/** The tabs of the help written as rubrics (« Ce scénario » is a numbered list). */
const RUBRIC_TABS = HELP_TABS.filter((id) => id !== 'scenario');
const anchorsOf = (tab) => helpRubrics(tab).map((r) => r.id);

test('every help tab has a name, and its rubrics: a title, an anchor of its own, short paragraphs', () => {
  for (const id of HELP_TABS) assert.equal(typeof fr.help.tabs[id], 'string', `tab ${id}`);
  for (const id of RUBRIC_TABS) {
    const list = helpRubrics(id);
    assert.ok(list.length > 0, `help.rubrics.${id}`);
    assert.equal(new Set(list.map((r) => r.id)).size, list.length, `${id}: an anchor is used twice`);
    for (const r of list) {
      assert.match(r.id, /^[a-z][a-z-]*$/, `${id}: anchor « ${r.id} »`);
      assert.ok(typeof r.title === 'string' && r.title.length > 3 && r.title.length <= 48, `${id}.${r.id}: title`);
      assert.ok(Array.isArray(r.text) && r.text.length > 0 && r.text.length <= 6, `${id}.${r.id}: paragraphs`);
      for (const p of r.text) {
        assert.ok(typeof p === 'string' && p.length > 20, `${id}.${r.id}: ${p}`);
        // (The longest paragraph of the help of 2.10 had 1 332 signs.)
        assert.ok(p.length <= 560, `${id}.${r.id}: a paragraph of ${p.length} signs`);
      }
      if (r.image) assert.ok(images[r.image], `${id}.${r.id}: picture « ${r.image} »`);
    }
  }
  for (const [id, lines] of Object.entries(fr.help.scenario)) assert.ok(Array.isArray(lines) && lines.length, id);
  assert.ok(fr.help.steps.length && fr.help.stepsTraining.length);
  // The old shape is gone: one place for each text.
  for (const id of ['sheet', 'air', 'sea', 'time', 'games', 'keys']) assert.equal(fr.help[id], undefined, `help.${id}`);
});

test('the help has its rubrics on the gestures of the map and on reading a sheet', () => {
  const sheet = helpRubrics('sheet');
  const traces = sheet.find((r) => r.id === 'traces');
  const all = traces.text.join(' ');
  for (const word of ['Glissez', '« + »', 'anneau', 'Double-cliquez', 'Suppr', '↑ ↓', 'Échap']) assert.ok(all.includes(word), `« Tracés » says nothing of ${word}`);
  const map = sheet.find((r) => r.id === 'carte').text.join(' ');
  for (const word of ['déplacer', 'molette', 'pincement', 'double-clic', '+ et −', 'Maj + glisser']) assert.ok(map.includes(word), `« La carte » says nothing of ${word}`);
  const read = sheet.find((r) => r.id === 'lire').text.join(' ');
  for (const word of ['état', '« ? »', 'bulle', 'Aides des fiches']) assert.ok(read.includes(word), `« Lire une fiche » says nothing of ${word}`);
  // The keys: the report of the watch has its own (2.10.4), and the zoom.
  const keys = helpRubrics('keys').flatMap((r) => r.text).join(' ');
  for (const word of ['Q, rapport de quart', '+ et −, zoom', 'Espace, pause', 'Suppr']) assert.ok(keys.includes(word), `the keys: ${word}`);
});

test('the help says what the « abords » of a port are: its circle on the map, by the figure of the rules', () => {
  // (2.12.1.) Two words live side by side: the « abords » of a port, the dashed circle a route
  // that ends inside enters the port from, and the « approches » of the ports, the tracked
  // waters of the radio silence. The help gives each its distance, read here from the rules.
  const rules = read('data/rules.json');
  const km = rules.navigation.portBubbleKm;
  const traces = helpRubrics('sheet').find((r) => r.id === 'traces').text.join(' ');
  const said = traces.match(/Les abords d'un port sont [^.]*\./);
  assert.ok(said, '« Tracés et ordres sur la carte » does not say what the abords are');
  assert.ok(said[0].includes(`cercle en tirets de ${km} km de rayon`), said[0]);
  // The name the map writes under that circle.
  assert.ok(said[0].includes(`« ${fr.map.portBubble} »`), said[0]);
  // Seen from too far the circle is not drawn (the Atlantic view): the sentence says so.
  assert.ok(/de trop loin, la carte ne le dessine pas/.test(said[0]), said[0]);
  // « Chasse aux U-Boote », the bubble « Convois » of an escort group and « Fin de route d'un
  // convoi » (2.12.2) use the word too: they point to the circle, without a figure (the first
  // two have another « 15 km » of their own).
  const hunt = helpRubrics('sea').find((r) => r.id === 'chasse').text.join(' ');
  const where = "aux abords d'un port (son cercle en tirets sur la carte)";
  assert.ok(hunt.includes(where), 'sea:chasse');
  assert.ok(fr.sheetHelp.convoys.includes(where), 'sheetHelp.convoys');
  // No text shown to the player uses the word for a port without one or the other: outside
  // the paragraph that defines it, every « abords d'un port » points to the circle.
  const defining = helpRubrics('sheet').find((r) => r.id === 'traces').text.find((p) => p.includes(said[0]));
  const elsewhere = JSON.stringify(fr).split(JSON.stringify(defining).slice(1, -1)).join('');
  const uses = elsewhere.match(/abords d'un port/g) || [];
  const pointed = elsewhere.split(where).length - 1;
  assert.equal(uses.length, 3, 'the hunt rubric, the bubble, the end of a convoy\'s route');
  assert.equal(pointed, uses.length, 'a new « abords d\'un port »: say what they are, or point to the circle');
  // The approaches keep their own distance, where the help gives one.
  const alerts = helpRubrics('time').flatMap((r) => r.text).join(' ');
  assert.ok(alerts.includes(`approches des ports à moins de ${rules.seaComms.portKm} km`), 'time: the approaches');
  assert.notEqual(km, rules.seaComms.portKm);
});

test('« Fin de route d\'un convoi » says what a line ending in the circle of a port does, with or without an end order', () => {
  // (2.12.2, then Florian's rule of 2.12.3.) What the simulation does, and
  // tests/convoyend.test.js and tests/portend.test.js hold it to:
  // - a line that ends in the circle goes into port, and an end order given before it is
  //   dropped;
  // - an end order given after that line takes its place: the way in goes;
  // - by radio as with direct orders, the one given last counts.
  const where = "aux abords d'un port (son cercle en tirets sur la carte)";
  const said = helpRubrics('sea').find((r) => r.id === 'fin-de-route').text.find((p) => p.includes(where));
  assert.ok(said, 'sea:fin-de-route does not speak of the circle of a port');
  assert.ok(said.startsWith(`Un tracé qui finit ${where} y entre : la fin de route devient l'entrée dans ce port, et un ordre de fin donné avant est abandonné.`), said);
  assert.ok(said.includes('Un autre ordre de fin, donné ensuite, prend sa place : le convoi suit son tracé sans le chenal, comme ci-dessus, puis exécute cet ordre.'), said);
  // (2.12.3.) The same by radio as with direct orders: tests/portend.test.js.
  assert.ok(said.includes('En direct comme par radio, c\'est le dernier donné qui compte.'), said);
  // And for an escort group, in « Chasse aux U-Boote »: its end list then shows « Entrer au port ».
  const hunt = helpRubrics('sea').find((r) => r.id === 'chasse').text.join(' ');
  assert.ok(hunt.includes(`Un tracé qui finit ${where} y entre : pour ce tracé, la liste montre « ${fr.orders.shipEnd.port.split(' :')[0]} », puis elle revient à votre choix d'avant.`), 'sea:chasse');
  // (The waters of the harbour: the figure is the rule's.)
  const harbourKm = read('data/rules.json').navigation.harbourKm;
  assert.ok(hunt.includes(`Un autre choix, fait pendant ce tracé, prend sa place : le groupe suit son tracé jusqu'aux eaux du port, à ${harbourKm} km, sans y entrer, puis fait ce que vous avez choisi.`), 'sea:chasse');
  assert.ok(hunt.includes('Une fois le groupe dans ces eaux, il est trop tard.'), 'sea:chasse');
  assert.ok(fr.orders.errors.shipEnd.includes('dans les eaux du port'), 'the message of the sheet uses the same words');
  // (The list is spoken of before the sentence that says what it shows.)
  assert.ok(hunt.indexOf('Section « Route et étapes »') < hunt.indexOf('la liste montre'), 'sea:chasse');
});

test('the help says what the « abords » of an aerodrome are: its circle on the map, by the figure of the rules', () => {
  // (2.12.2.) The same word for an aerodrome: the dashed circle a squadron's route can end in
  // with a landing. The word stays « abords », the one of the French aeronautical texts for
  // what surrounds an aerodrome; the « circuit d'aérodrome » is the path flown there to land,
  // and the game draws none.
  const rules = read('data/rules.json');
  const km = rules.squadron.landBubbleKm;
  const paragraph = helpRubrics('sheet').find((r) => r.id === 'traces').text.find((p) => p.includes("Les abords d'un aérodrome sont"));
  assert.ok(paragraph, '« Tracés et ordres sur la carte » does not say what the abords of an aerodrome are');
  const said = paragraph.match(/Les abords d'un aérodrome sont [^.]*\./)[0];
  assert.ok(said.includes(`cercle en tirets de ${km} km de rayon`), said);
  // Seen from too far it is not drawn either.
  assert.ok(/de trop loin, la carte ne le dessine pas/.test(said), said);
  // The landing it allows is told in the same paragraph, and the word is used nowhere else,
  // in any of its forms (d'un aérodrome, de l'aérodrome, des aérodromes).
  assert.ok(paragraph.includes("se poser si le tracé finit aux abords d'un aérodrome"), paragraph);
  const elsewhere = JSON.stringify(fr).split(JSON.stringify(paragraph).slice(1, -1)).join('');
  assert.ok(!/abords (d'un|de l'|des|d'|du) ?(aérodrome|terrain)/i.test(elsewhere), 'a new « abords » of an aerodrome: say what they are');
});

test('every « ? » bubble links to a rubric that exists, by its title', () => {
  for (const key of Object.keys(HELP_TOPICS)) {
    const link = helpLink(key);
    assert.ok(anchorsOf(link.tab).includes(link.anchor), `« ${key} » → ${link.tab}:${link.anchor}`);
    assert.equal(link.name, helpRubrics(link.tab).find((r) => r.id === link.anchor).title, key);
  }
});

test('every link written in the help leads to a rubric that exists', () => {
  const texts = [...RUBRIC_TABS.flatMap((id) => helpRubrics(id).flatMap((r) => r.text)), ...fr.help.steps, ...fr.help.stepsTraining, ...Object.values(fr.help.scenario).flat()];
  let links = 0;
  for (const text of texts) {
    for (const m of text.matchAll(HELP_LINK)) {
      links++;
      assert.ok(anchorsOf(m[1]).includes(m[2]), `[[${m[1]}:${m[2]}]] in « ${text.slice(0, 60)}… »`);
      assert.equal(m[3], helpRubrics(m[1]).find((r) => r.id === m[2]).title, `the words of a link are the title of its rubric: ${m[0]}`);
    }
    // Nothing left of a link badly written.
    assert.ok(!/\[\[|\]\]/.test(text.replace(HELP_LINK, '')), text);
  }
  assert.ok(links >= 8, `links found: ${links}`);
  assert.equal(helpParagraph('Voir [[sea:silence|Silence radio]] & <b>.'), 'Voir <button type="button" class="link" data-hlink="sea:silence">Silence radio</button> &amp; &lt;b&gt;.');
});

test('a lesson has its own « Ce scénario », not the text of the battle its map comes from', () => {
  const tutorial = read('data/tutorial.json');
  for (const lesson of tutorial.lessons) {
    const own = fr.help.scenario[lesson.scenario];
    assert.ok(Array.isArray(own) && own.length >= 2, `help.scenario.${lesson.scenario}`);
    assert.ok(own[0].startsWith('Leçon « '), `${lesson.scenario}: ${own[0]}`);
  }
});

test('the help pictures are small images with a caption', () => {
  for (const [name, src] of Object.entries(images)) {
    assert.match(src, /^data:image\/webp;base64,/, name);
    assert.ok(src.length < 60000, `${name}: ${src.length} characters`);
    assert.equal(typeof fr.help.images[name], 'string', `caption of ${name}`);
  }
});

test('the help speaks of the sheet as it is now (no old tabs)', () => {
  const all = JSON.stringify(fr.help) + JSON.stringify(fr.tutorial);
  for (const old of ['onglet Navigation', 'onglet Ordres', 'onglet Route', 'menu « Scénario »']) {
    assert.ok(!all.includes(old), old);
  }
});

test('every step of every lesson has a title and a text, and every lesson its name and summary', () => {
  const tutorial = JSON.parse(readFileSync(new URL('../data/tutorial.json', import.meta.url), 'utf8'));
  // Four lessons since 2.10 (I10): intercept, supply, escort, alert states and fatigue; a
  // fifth, short, since 2.11.0, right after the first: draw a route and correct it.
  assert.deepEqual(tutorial.lessons.map((l) => l.id), ['intercept', 'route', 'supply', 'escort', 'alert']);
  // Their names are numbered in that order, and the scenarios they are played on too.
  tutorial.lessons.forEach((l, i) => {
    assert.ok(fr.tutorial.lessons[l.id].name.startsWith(`Leçon ${i + 1} · `), fr.tutorial.lessons[l.id].name);
    assert.ok(fr.scenarios[l.scenario].title.startsWith(`Leçon ${i + 1} : `), fr.scenarios[l.scenario].title);
    assert.ok(read(`data/scenarios/${l.scenario}.json`).title.startsWith(`Leçon ${i + 1} : `), l.scenario);
  });
  // No text counts four lessons any more.
  for (const key of ['trainingText', 'trainingFirst', 'trainingIntro']) assert.ok(/cinq leçons/i.test(fr.menu[key]), fr.menu[key]);
  assert.ok(!/quatre (leçons|gestes)/i.test(JSON.stringify(fr)), 'a text still counts four');
  for (const lesson of tutorial.lessons) {
    const texts = fr.tutorial.lessons[lesson.id];
    assert.ok(texts && texts.name.length > 5 && texts.summary.length > 20, lesson.id);
    for (const step of lesson.steps) {
      assert.equal(typeof texts.steps[step.id].title, 'string', `${lesson.id}.${step.id}`);
      assert.ok(texts.steps[step.id].text.length > 20, `${lesson.id}.${step.id}`);
    }
    // No text left over from a step that is gone.
    assert.deepEqual(Object.keys(texts.steps).sort(), lesson.steps.map((s) => s.id).sort(), lesson.id);
  }
});
