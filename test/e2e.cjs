/*
 * End-to-end test: drives the real page in Chromium with a fake microphone
 * (scripted transcripts) and a fake speech synthesiser.
 *   npm i -D playwright && npx playwright install chromium
 *   python3 -m http.server 8080 &   then   node test/e2e.cjs
 */
const { chromium } = require('playwright');
const assert = require('node:assert');
const URL = process.env.URL || 'http://localhost:8080/';

const fakeSpeech = () => {
  window.__heard = []; window.__said = [];
  class FakeSR {
    start() {
      setTimeout(() => {
        const t = window.__heard.shift();
        if (t === undefined) return this.onend && this.onend();     // silence
        if (t === null) return this.onend && this.onend();          // noise: nothing recognised
        const alt = [{ transcript: t.text ?? t, confidence: t.confidence ?? 0.9 }];
        alt.isFinal = true;
        this.onresult && this.onresult({ resultIndex: 0, results: [alt] });
      }, 30);
    }
    stop() {}
  }
  window.SpeechRecognition = FakeSR;
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 5); } },
  });
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.addInitScript(fakeSpeech);
  await page.goto(URL);
  const said = () => page.evaluate(() => window.__said.slice());
  const hear = (...t) => page.evaluate((x) => window.__heard.push(...x), t);
  const run = async () => { await page.click('#mic'); await page.waitForFunction(() => document.getElementById('mic').dataset.state === 'idle' && !document.querySelector('#state').textContent.includes('…')); await page.waitForTimeout(150); };
  const total = () => page.textContent('#total');

  // 0. seeded data
  assert.match(await total(), /₹8,190/); // 3400+840+1250+600+2100

  // 1. core flow: add credit, read back, confirm, saved
  await hear('Soni ke naam 400 rupaye likh do', 'haan');
  await run();
  let s = await said();
  assert.ok(s.some((x) => x.includes('Soni, 400 रुपये उधार')), 'reads back: ' + s);
  assert.ok(s.includes('लिख लिया।'));
  assert.match(await total(), /₹8,590/);

  // 2. balance by voice -> 3,800
  await hear('Soni ka kitna baaki hai?');
  await run();
  s = await said();
  assert.ok(s.some((x) => x.includes('Soni का 3800 रुपये बाकी')), s.slice(-2).join('|'));

  // 3. payment, spoken number words
  await hear('Sharmaji ne paanch sau diye', 'ji');
  await run();
  assert.match(await total(), /₹8,090/);

  // 4. noise: nothing heard twice, then a clear command
  await hear(null, null, 'Mehta ke naam 100 rupaye likh do', 'haan');
  await run();
  s = await said();
  assert.ok(s.filter((x) => x.includes('आवाज़ साफ़ नहीं आई')).length >= 2, 'asked to repeat');
  assert.match(await total(), /₹8,190/);

  // 5. missing amount -> asks, mishearing "Sonee" (fuzzy) -> Soni
  await hear('Sonee ke naam likh do', 'dedh sau', 'haan');
  await run();
  s = await said();
  assert.ok(s.includes('कितने रुपये?'));
  assert.match(await total(), /₹8,340/);

  // 6. "no" -> restate -> corrected entry
  await hear('Verma ke naam 900 rupaye likh do', 'nahi', 'Verma ke naam 90 rupaye likh do', 'haan');
  await run();
  assert.match(await total(), /₹8,430/);

  // 7. large amount is read digit by digit
  await hear('Patel ke naam 7000 rupaye likh do', 'nahi');
  await run();
  s = await said();
  assert.ok(s.some((x) => x.includes('7 0 0 0')), 'digit by digit');
  assert.match(await total(), /₹8,430/); // not saved

  // 8. undo last
  await hear('pichla hata do', 'haan');
  await run();
  assert.match(await total(), /₹8,340/);

  // 9. unknown command gets help
  await hear('mausam kaisa hai');
  await run();
  s = await said();
  assert.ok(s.some((x) => x.includes('समझ नहीं आया')));

  // 10. state survives reload
  await page.reload();
  assert.match(await total(), /₹8,340/);

  await page.screenshot({ path: process.env.SHOT || 'screenshot.png' });
  await browser.close();
  console.log('e2e: all flows passed');
})().catch((e) => { console.error(e); process.exit(1); });
