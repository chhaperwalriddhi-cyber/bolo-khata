/*
 * Bolo Khata - voice-first udhaar ledger.
 * Core flow: speak -> parse -> read back -> "haan" -> saved -> ask balance by voice.
 * Browser APIs only: Web Speech (recognition + synthesis) and localStorage.
 */
(() => {
  'use strict';
  const BK = window.BK;
  const $ = (id) => document.getElementById(id);

  /* ---------------- spoken strings ---------------- */
  const STRINGS = {
    hi: {
      rec: 'hi-IN', tts: 'hi-IN',
      idle: 'माइक दबाइए और बोलिए', listening: 'सुन रहा हूँ…', speaking: 'बोल रहा हूँ…', retry: 'फिर से कोशिश: माइक दबाइए',
      heardNothing: 'आवाज़ साफ़ नहीं आई, फिर से बोलिए।',
      askAmount: 'कितने रुपये?', askName: 'किसके नाम?',
      confirmAdd: (n, a) => `${n}, ${a} रुपये उधार। सही है?`,
      confirmPay: (n, a) => `${n} ने ${a} रुपये दिए। सही है?`,
      confirmBig: (n, a, d) => `${n}, ${d} रुपये, यानी ${a} रुपये। पक्का सही है? हाँ बोलिए।`,
      newCust: (n) => `नया ग्राहक ${n}।`,
      yesno: 'हाँ या नहीं बोलिए।',
      saved: 'लिख लिया।', again: 'फिर से बोलिए।', cancelled: 'ठीक है, रद्द किया।',
      which: (a, b) => `${a} या ${b}?`,
      balance: (n, a) => (a > 0 ? `${n} का ${a} रुपये बाकी है।` : `${n} का कुछ बाकी नहीं है।`),
      noCust: (n) => `${n} नाम का कोई ग्राहक नहीं मिला।`,
      nothingDue: (n) => `${n} का कुछ बाकी नहीं है, रिमाइंडर की ज़रूरत नहीं।`,
      remindConfirm: (n, a) => `${n} को ${a} रुपये का रिमाइंडर भेजूँ? सही है?`,
      remindMsg: (n, a, shop) => `नमस्ते ${n}, ${shop} में आपका ${a} रुपये बाकी है। कृपया जल्दी दे दें। धन्यवाद।`,
      reminderOpened: 'WhatsApp खोल रहा हूँ।',
      undoConfirm: (n, a) => `आख़िरी एंट्री: ${n}, ${a} रुपये। हटा दूँ?`,
      undone: 'हटा दिया।', nothingUndo: 'हटाने के लिए कुछ नहीं है।',
      unknown: 'समझ नहीं आया। ऐसे बोलिए: सोनी के नाम 400 रुपये लिख दो।',
      noMic: 'इस ब्राउज़र में माइक नहीं चलता। Chrome (Android) इस्तेमाल करें, या नीचे टाइप करें।',
      chips: ['Soni ke naam 400 rupaye likh do', 'Soni ka kitna baaki hai?', 'Sharmaji ne 500 diye', 'Sharmaji ko yaad dilao', 'Mehta ke naam do sau chalis rupaye likh do', 'pichla hata do'],
    },
    en: {
      rec: 'en-IN', tts: 'en-IN',
      idle: 'Tap the mic and speak', listening: 'Listening…', speaking: 'Speaking…', retry: 'Tap the mic to try again',
      heardNothing: "I couldn't hear that clearly. Please say it again.",
      askAmount: 'How many rupees?', askName: 'Whose name?',
      confirmAdd: (n, a) => `${n}, ${a} rupees credit. Is that right?`,
      confirmPay: (n, a) => `${n} paid ${a} rupees. Is that right?`,
      confirmBig: (n, a, d) => `${n}, ${d} rupees, that is ${a} rupees. Are you sure? Say yes.`,
      newCust: (n) => `New customer ${n}.`,
      yesno: 'Please say yes or no.',
      saved: 'Saved.', again: 'Please say it again.', cancelled: 'Okay, cancelled.',
      which: (a, b) => `${a} or ${b}?`,
      balance: (n, a) => (a > 0 ? `${n} owes ${a} rupees.` : `${n} owes nothing.`),
      noCust: (n) => `I could not find a customer called ${n}.`,
      nothingDue: (n) => `${n} owes nothing, so no reminder is needed.`,
      remindConfirm: (n, a) => `Send ${n} a reminder for ${a} rupees? Is that right?`,
      remindMsg: (n, a, shop) => `Hello ${n}, you have ${a} rupees pending at ${shop}. Please pay soon. Thank you.`,
      reminderOpened: 'Opening WhatsApp.',
      undoConfirm: (n, a) => `Last entry: ${n}, ${a} rupees. Remove it?`,
      undone: 'Removed.', nothingUndo: 'Nothing to remove.',
      unknown: "I didn't understand. Try: add 400 rupees to Soni.",
      noMic: 'This browser has no speech recognition. Use Chrome on Android, or type below.',
      chips: ['add 400 rupees to Soni', 'how much does Soni owe', 'received 500 from Sharmaji', 'remind Sharmaji', 'undo last'],
    },
  };

  /* ---------------- storage ---------------- */
  const KEY = 'bolo-khata-v1';
  const uid = () => Math.random().toString(36).slice(2, 10);

  function seed() {
    const now = Date.now(), day = 864e5;
    const E = (c, type, amount, d) => ({ id: uid(), customerId: c, type, amount, ts: now - d * day });
    return {
      shop: 'Pooja Dryfruits and Spices',
      lang: 'hi',
      customers: [
        { id: 'c1', name: 'Soni', aliases: [] },
        { id: 'c2', name: 'Sharmaji', aliases: ['Sharma'] },
        { id: 'c3', name: 'Mehta', aliases: [] },
        { id: 'c4', name: 'Verma', aliases: [] },
        { id: 'c5', name: 'Patel', aliases: [] },
      ],
      entries: [
        E('c1', 'credit', 1500, 6), E('c1', 'credit', 1200, 3), E('c1', 'credit', 700, 1), // Soni owes 3,400
        E('c2', 'credit', 1340, 5), E('c2', 'payment', 500, 2),                            // Sharmaji owes 840
        E('c3', 'credit', 1250, 4), E('c4', 'credit', 600, 2), E('c5', 'credit', 2100, 7),
      ],
    };
  }

  let store;
  try { store = JSON.parse(localStorage.getItem(KEY)); } catch (e) { store = null; }
  if (!store || !store.customers) store = seed();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode */ } };

  const balanceOf = (id) => store.entries.filter((e) => e.customerId === id).reduce((s, e) => s + (e.type === 'credit' ? e.amount : -e.amount), 0);
  const S = () => STRINGS[store.lang] || STRINGS.hi;

  /* ---------------- UI ---------------- */
  const mic = $('mic');
  let highlight = null;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function render() {
    $('shop').textContent = store.shop;
    $('lang').value = store.lang;
    document.documentElement.lang = store.lang === 'en' ? 'en' : 'hi';
    const total = store.customers.reduce((s, c) => s + Math.max(0, balanceOf(c.id)), 0);
    $('total').textContent = '₹' + BK.formatINR(total);

    const list = $('customers'); list.replaceChildren();
    [...store.customers].sort((a, b) => balanceOf(b.id) - balanceOf(a.id)).forEach((c) => {
      const bal = balanceOf(c.id);
      const li = el('li', c.id === highlight ? 'hl' : '');
      li.append(el('span', 'name', c.name), el('span', 'bal' + (bal <= 0 ? ' zero' : ''), '₹' + BK.formatINR(bal)));
      list.append(li);
    });

    const ents = $('entries'); ents.replaceChildren();
    [...store.entries].sort((a, b) => b.ts - a.ts).slice(0, 8).forEach((e) => {
      const c = store.customers.find((x) => x.id === e.customerId);
      const li = el('li');
      const left = el('span');
      left.append(el('div', '', (c ? c.name : '?') + (e.type === 'payment' ? ' · paid' : ' · udhaar')),
        el('div', 'when', new Date(e.ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })));
      li.append(left, el('span', e.type === 'credit' ? 'plus' : 'minus', (e.type === 'credit' ? '+' : '−') + '₹' + BK.formatINR(e.amount)));
      ents.append(li);
    });

    const chips = $('chips'); chips.replaceChildren();
    S().chips.forEach((t) => {
      const b = el('button', '', '“' + t + '”'); b.type = 'button';
      b.addEventListener('click', () => submitText(t));
      chips.append(b);
    });
    setMic(mic.dataset.state);
  }

  function setMic(state, labelKey) {
    mic.dataset.state = state;
    $('state').textContent = S()[labelKey || (state === 'idle' ? 'idle' : state)];
  }
  const heard = (t) => { $('heard').textContent = t ? '“' + t + '”' : ''; };
  function logLine(who, text) {
    const log = $('log');
    log.append(el('li', who, text));
    while (log.children.length > 6) log.firstChild.remove();
  }

  /* ---------------- speech in / out ---------------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let cancelled = false;
  let retryShown = false;
  let activeFinish = null;

  function say(text) {
    logLine('bolo', text);
    if (!('speechSynthesis' in window)) return Promise.resolve();
    return new Promise((resolve) => {
      setMic('speaking');
      const u = new SpeechSynthesisUtterance(text);
      u.lang = S().tts; u.rate = 0.95;
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      u.onend = finish; u.onerror = finish;
      setTimeout(finish, 12000);
      try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { finish(); }
    });
  }

  /** Listen once. Resolves {text, confidence, alts} or null on silence/error. */
  function listen(ms = 7000) {
    return new Promise((resolve) => {
      let final = null, done = false, timer = null, rec = null;
      const finish = (v) => {
        if (done) return; done = true; clearTimeout(timer); activeFinish = null;
        try { rec && rec.stop(); } catch (e) { /* already stopped */ }
        setMic('idle'); resolve(v);
      };
      activeFinish = finish;
      setMic('listening');
      timer = setTimeout(() => finish(final), ms);

      if (!SR) { // typed fallback: submitText() resolves this
        window.__typedResolve = (t) => { window.__typedResolve = null; finish({ text: t, confidence: 1, alts: [t] }); };
        return;
      }
      window.__typedResolve = (t) => { window.__typedResolve = null; finish({ text: t, confidence: 1, alts: [t] }); };
      rec = new SR();
      rec.lang = S().rec; rec.interimResults = true; rec.maxAlternatives = 3; rec.continuous = false;
      rec.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) final = { text: r[0].transcript, confidence: r[0].confidence, alts: [...r].map((a) => a.transcript) };
          else interim += r[0].transcript;
        }
        heard(final ? final.text : interim);
        if (final) finish(final);
      };
      rec.onerror = () => finish(final);
      rec.onend = () => finish(final);
      try { rec.start(); } catch (e) { finish(null); }
    });
  }

  /** Noise handling: silence or low confidence -> "please say again", max 2 retries, then a tap-to-retry button. */
  async function listenWithRetry() {
    for (let i = 0; i < 3; i++) {
      if (cancelled) return null;
      const r = await listen();
      if (cancelled) return null;
      if (r && r.text && !(r.confidence > 0 && r.confidence < 0.4)) { logLine('you', r.text); return r; }
      if (i < 2) await say(S().heardNothing);
    }
    retryShown = true; setMic('idle', 'retry');
    return null;
  }

  /* ---------------- parsing helpers (use every recognition alternative) ---------------- */
  function bestParse(r) {
    const parses = r.alts.map((a) => BK.parse(a));
    const score = (p) => (p.intent !== 'unknown' ? 2 : 0) + (p.amount ? 1 : 0) + (p.name ? 1 : 0);
    return parses.reduce((b, p) => (score(p) > score(b) ? p : b), parses[0]);
  }
  const firstOf = (r, fn) => { for (const a of r.alts) { const v = fn(a); if (v) return v; } return null; };
  const firstYesNo = (r) => firstOf(r, BK.parseYesNo);

  async function confirmYes(text) {
    for (let i = 0; i < 2; i++) {
      await say(i ? S().yesno : text);
      const r = await listenWithRetry();
      if (!r) return null;
      const yn = firstYesNo(r);
      if (yn) return yn === 'yes';
    }
    return false;
  }

  /* ---------------- customer lookup ---------------- */
  async function pickCustomer(name, allowNew) {
    const r = BK.resolveCustomer(name, store.customers);
    if (r.status === 'match') return r.customer;
    if (r.status === 'ambiguous') {
      await say(S().which(r.candidates[0].name, r.candidates[1].name));
      const a = await listenWithRetry();
      if (!a) return null;
      for (const alt of a.alts) {
        const n = BK.nameOf(alt);
        if (!n) continue;
        const rr = BK.resolveCustomer(n, r.candidates);
        if (rr.status === 'match') return rr.customer;
      }
      await say(S().again);
      return null;
    }
    if (allowNew) return { id: null, name: BK.titleCase(name), isNew: true };
    await say(S().noCust(name));
    return null;
  }

  function addEntry(cust, type, amount) {
    let id = cust.id;
    if (!id) { id = uid(); store.customers.push({ id, name: cust.name, aliases: [] }); }
    store.entries.push({ id: uid(), customerId: id, type, amount, ts: Date.now() });
    highlight = id; persist(); render();
  }

  /* ---------------- the flows ---------------- */
  // Each returns 'retry' when the user said "no" and should restate the command.
  async function doEntry(p) {
    const type = p.intent === 'payment' ? 'payment' : 'credit';
    let { amount, name } = p;
    if (!amount) {
      await say(S().askAmount);
      const r = await listenWithRetry(); if (!r) return;
      amount = firstOf(r, BK.amountOf);
      if (!amount) { await say(S().again); return; }
    }
    if (!name) {
      await say(S().askName);
      const r = await listenWithRetry(); if (!r) return;
      name = firstOf(r, BK.nameOf);
      if (!name) { await say(S().again); return; }
    }
    const cust = await pickCustomer(name, true);
    if (!cust) return;

    const big = amount > 5000; // large amounts are read digit by digit
    let q = big ? S().confirmBig(cust.name, amount, BK.spokenDigits(amount))
      : type === 'credit' ? S().confirmAdd(cust.name, amount) : S().confirmPay(cust.name, amount);
    if (cust.isNew) q = S().newCust(cust.name) + ' ' + q;
    const ok = await confirmYes(q);
    if (ok === null) return;
    if (!ok) return 'retry';
    addEntry(cust, type, amount);
    await say(S().saved);
  }

  async function doBalance(p) {
    let name = p.name;
    if (!name) {
      await say(S().askName);
      const r = await listenWithRetry(); if (!r) return;
      name = firstOf(r, BK.nameOf); if (!name) { await say(S().again); return; }
    }
    const cust = await pickCustomer(name, false);
    if (!cust) return;
    highlight = cust.id; render();
    await say(S().balance(cust.name, balanceOf(cust.id)));
  }

  async function doRemind(p) {
    let name = p.name;
    if (!name) {
      await say(S().askName);
      const r = await listenWithRetry(); if (!r) return;
      name = firstOf(r, BK.nameOf); if (!name) { await say(S().again); return; }
    }
    const cust = await pickCustomer(name, false);
    if (!cust) return;
    const bal = balanceOf(cust.id);
    highlight = cust.id; render();
    if (bal <= 0) { await say(S().nothingDue(cust.name)); return; }
    const ok = await confirmYes(S().remindConfirm(cust.name, bal));
    if (!ok) { if (ok === false) await say(S().cancelled); return; }
    const msg = S().remindMsg(cust.name, BK.formatINR(bal), store.shop);
    const base = cust.phone ? 'https://wa.me/' + cust.phone.replace(/\D/g, '') : 'https://wa.me/';
    window.open(base + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    await say(S().reminderOpened);
  }

  async function doUndo() {
    const last = [...store.entries].sort((a, b) => b.ts - a.ts)[0];
    if (!last) { await say(S().nothingUndo); return; }
    const c = store.customers.find((x) => x.id === last.customerId);
    const ok = await confirmYes(S().undoConfirm(c ? c.name : '?', last.amount));
    if (!ok) { if (ok === false) await say(S().cancelled); return; }
    store.entries = store.entries.filter((e) => e.id !== last.id);
    persist(); render();
    await say(S().undone);
  }

  let busy = false;
  async function session(initialText) {
    if (busy) { cancelled = true; if (activeFinish) activeFinish(null); try { speechSynthesis.cancel(); } catch (e) {} return; }
    busy = true; cancelled = false; retryShown = false;
    try {
      if (!SR && !initialText) await say(S().noMic);
      let r = initialText ? { text: initialText, confidence: 1, alts: [initialText] } : await listenWithRetry();
      if (initialText) logLine('you', initialText);
      for (let attempt = 0; r && attempt < 3 && !cancelled; attempt++) {
        const p = bestParse(r);
        let out;
        if (p.intent === 'add' || p.intent === 'payment') out = await doEntry(p);
        else if (p.intent === 'balance') out = await doBalance(p);
        else if (p.intent === 'reminder') out = await doRemind(p);
        else if (p.intent === 'undo') out = await doUndo();
        else { await say(S().unknown); return; }
        if (out !== 'retry') break;
        await say(S().again);
        r = await listenWithRetry();
      }
    } finally {
      busy = false; cancelled = false; setMic('idle', retryShown ? 'retry' : undefined);
    }
  }

  /** Typed input (testing without a mic): answers a pending question, or starts a new command. */
  function submitText(t) {
    t = (t || '').trim(); if (!t) return;
    if (window.__typedResolve) window.__typedResolve(t);
    else session(t);
  }

  /* ---------------- wire up ---------------- */
  mic.addEventListener('click', () => session());
  $('lang').addEventListener('change', (e) => { store.lang = e.target.value; persist(); render(); });
  $('typed').addEventListener('submit', (e) => { e.preventDefault(); submitText($('typedText').value); $('typedText').value = ''; });
  $('reset').addEventListener('click', () => { if (confirm('Reset demo data?')) { const l = store.lang; store = seed(); store.lang = l; highlight = null; persist(); render(); } });

  render();
})();
