/*
 * Bolo Khata - voice command parser.
 * Pure functions, no DOM. Works in the browser (window.BK) and in Node (tests).
 *
 * Everything is first "canonicalised": Devanagari -> Roman letters, lowercase,
 * long vowels collapsed (aa->a, ee->i, oo->u). That lets one set of rules cope
 * with "baaki", "बाकी" and "baki", and with Hindi, English and mixed speech.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BK = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Devanagari -> Roman ---------- */
  const IND_V = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o' };
  const MATRA = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ृ': 'ri' };
  const CONS = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l' };
  const DEV_RANGE = /[ऀ-ॿ]/;

  function translit(s) {
    s = s.normalize('NFD').replace(/\u093C/g, ''); // drop nukta
    const ch = [...s];
    const VIRAMA = '\u094D';
    let out = '';
    let prevV = false; // previous syllable ended in a vowel (enables mid-word schwa deletion)
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i];
      if (CONS[c] !== undefined) {
        out += CONS[c];
        const n = ch[i + 1];
        if (n === VIRAMA) { i++; prevV = false; continue; }              // virama: no vowel
        if (n && MATRA[n] !== undefined) { out += MATRA[n]; i++; prevV = true; continue; }
        // inherent a: dropped at word end, and mid-word in things like कितना -> kitna
        const schwaDeleted = prevV && CONS[n] !== undefined && MATRA[ch[i + 2]] !== undefined;
        if (n && DEV_RANGE.test(n) && !schwaDeleted) out += 'a';
        prevV = false;
      } else if (IND_V[c] !== undefined) { out += IND_V[c]; prevV = true; }
      else if (c === 'ं' || c === 'ँ') out += 'n';
      else if (c === 'ः') out += 'h';
      else if (c === '।') out += ' ';
      else { out += c; prevV = false; }
    }
    return out;
  }

  function canon(s) {
    s = String(s || '').replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
    s = translit(s).toLowerCase();
    s = s.replace(/₹/g, ' rs ').replace(/(\d),(?=\d)/g, '$1');
    s = s.replace(/[^a-z0-9\s]/g, ' ');
    s = s.replace(/aa+/g, 'a').replace(/ee+/g, 'i').replace(/oo+/g, 'u').replace(/ii+/g, 'i');
    return s.replace(/\s+/g, ' ').trim();
  }

  /* ---------- number words (Hindi + English) ---------- */
  const mk = (o) => { const r = {}; for (const k in o) r[canon(k)] = o[k]; return r; };
  const UNITS = mk({
    // Hindi 1-99
    ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chah: 6, saat: 7, aath: 8, nau: 9, das: 10,
    gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20,
    ikkis: 21, baais: 22, teis: 23, chaubis: 24, pachchis: 25, pachis: 25, chhabbis: 26, sattais: 27, atthais: 28, unatis: 29, tees: 30,
    ikatis: 31, battis: 32, taintis: 33, chauntis: 34, paintis: 35, chhattis: 36, saintis: 37, adtis: 38, untalis: 39, chalis: 40,
    iktalis: 41, bayalis: 42, taitalis: 43, chauwalis: 44, paintalis: 45, chhiyalis: 46, saintalis: 47, adtalis: 48, unchas: 49, pachas: 50,
    ikyawan: 51, baawan: 52, tirpan: 53, chauwan: 54, pachpan: 55, chhappan: 56, sattawan: 57, atthawan: 58, unsath: 59, saath: 60,
    iksath: 61, baasath: 62, tirsath: 63, chaunsath: 64, painsath: 65, chhiyasath: 66, sadsath: 67, adsath: 68, unhattar: 69, sattar: 70,
    ikhattar: 71, bahattar: 72, tihattar: 73, chauhattar: 74, pachhattar: 75, chhihattar: 76, satattar: 77, athattar: 78, unnasi: 79, assi: 80,
    ikyasi: 81, bayasi: 82, tirasi: 83, chaurasi: 84, pachasi: 85, chhiyasi: 86, sattasi: 87, athasi: 88, nawasi: 89, nabbe: 90,
    ikyanve: 91, baanve: 92, tiranve: 93, chauranve: 94, pachanve: 95, chhiyanve: 96, sattanve: 97, atthanve: 98, ninyanve: 99,
    dedh: 1.5, dhai: 2.5,
    // English
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
    thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  });
  const HUNDRED = new Set(['sau', 'hundred'].map(canon));
  const THOUSAND = new Set(['hazar', 'hajar', 'hazaar', 'thousand'].map(canon));
  const LAKH = new Set(['lakh', 'lac', 'lakhs'].map(canon));
  const NUM_FILLER = new Set(['aur', 'and']);
  const isNumWord = (t) => t in UNITS || HUNDRED.has(t) || THOUSAND.has(t) || LAKH.has(t);

  /** Amount from canonical text, or null. Digits win; otherwise spoken number words. */
  function amountFromCanon(c) {
    const m = c.match(/(\d+(?:\.\d+)?)\s*(hazar|hajar|thousand|k|sau|hundred|lakh|lac)?\b/);
    if (m) {
      let n = parseFloat(m[1]);
      const u = m[2];
      if (u) n *= /^(hazar|hajar|thousand|k)$/.test(u) ? 1000 : /^(sau|hundred)$/.test(u) ? 100 : 100000;
      return Math.round(n) || null;
    }
    // "likh do", "de do" are commands, not the number 2
    const t = c.replace(/\b(likh|de|kar|hata|dal|daal|add|dena|diji)\w*\s+(do|dijiye|diye)\b/g, ' ').split(' ');
    let total = 0, chunk = 0, started = false;
    for (const w of t) {
      if (w in UNITS) { chunk += UNITS[w]; started = true; }
      else if (HUNDRED.has(w)) { chunk = (chunk || 1) * 100; started = true; }
      else if (THOUSAND.has(w)) { total += (chunk || 1) * 1000; chunk = 0; started = true; }
      else if (LAKH.has(w)) { total += (chunk || 1) * 100000; chunk = 0; started = true; }
      else if (started && NUM_FILLER.has(w)) continue;
      else if (started) break;
    }
    const n = Math.round(total + chunk);
    return started && n > 0 ? n : null;
  }

  /* ---------- names ---------- */
  const STOP = new Set(('likh do de dena dedo diye diya die dijiye kar karo ke ki ka ko ne se nam name kitna kitne kitni baki baqi bakaya hai hain ' +
    'udhar udhari credit add adding payment paid pay received receive jama balance how much does owe owes owed ' +
    'yad dilao dila remind reminder message msg bhej bhejo to from of the for a an and aur ' +
    'rupaye rupye rupay rupiya rupya rupis rupi rs rupes inr ' +
    'pichla pichhla last previous hata delete remove undo cancel entry wapas mile liye par pe me mein ' +
    'please plz bolo khata han nahi sahi').split(' '));
  const HONORIFIC = /\b(ji|bhai|bhaiya|sahab|sahib|didi|aunty|uncle|sir|madam)\b/g;

  function cleanName(s) {
    const toks = String(s || '').split(' ').filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w) && !isNumWord(w));
    return toks.length ? toks.join(' ') : null;
  }

  function extractName(c, intent) {
    let pats;
    if (intent === 'payment') pats = [/^(.+?)\s+ne\b/, /\bfrom\s+(.+)$/];
    else if (intent === 'balance') pats = [/^(.+?)\s+(?:ka|ki|ke)\s+(?:kitna|kitne|balance|baki|bakaya)/, /\bdoes\s+(.+?)\s+owe/, /\b(?:of|for)\s+(.+)$/];
    else if (intent === 'reminder') pats = [/^(.+?)\s+ko\s+(?:yad|remind|msg|message)/, /\bremind\s+(.+)$/, /\b(?:to|for)\s+(.+)$/];
    else pats = [/^(.+?)\s+(?:ke|ki|ka)\s+nam\b/, /^(.+?)\s+ko\b/, /\bto\s+(.+)$/];
    for (const p of pats) {
      const m = c.match(p);
      if (m) { const n = cleanName(m[1]); if (n) return n; }
    }
    return cleanName(c);
  }

  function titleCase(s) {
    return String(s || '').replace(/\b\w/g, (m) => m.toUpperCase());
  }

  /** Key used for fuzzy matching: no honorifics, no spaces. */
  function normKey(name) {
    let k = canon(name).replace(HONORIFIC, ' ').replace(/\s+/g, '');
    if (k.length > 5) k = k.replace(/(ji|bhai|bhaiya)$/, '');
    return k;
  }

  function lev(a, b) {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[a.length][b.length];
  }

  /**
   * Match a heard name against known customers.
   * -> {status:'match', customer} | {status:'ambiguous', candidates:[a,b]} | {status:'new'}
   */
  function resolveCustomer(name, customers) {
    const key = normKey(name);
    if (!key) return { status: 'new' };
    const thr = Math.max(1, Math.floor(key.length * 0.34));
    const scored = customers
      .map((c) => ({ c, d: Math.min(...[c.name, ...(c.aliases || [])].map((n) => lev(key, normKey(n)))) }))
      .filter((s) => s.d <= thr)
      .sort((a, b) => a.d - b.d);
    if (!scored.length) return { status: 'new' };
    if (scored[0].d === 0) return { status: 'match', customer: scored[0].c };
    if (scored.length > 1 && scored[1].d === scored[0].d)
      return { status: 'ambiguous', candidates: [scored[0].c, scored[1].c] };
    return { status: 'match', customer: scored[0].c };
  }

  /* ---------- intent ---------- */
  function classify(c, amount) {
    if (/\b(pichh?a?la|last|previous|a?khri)\b.*\b(hata|delete|remove|cancel|undo)|\bundo\b|\b(hata|delete|remove)\w*\s+(do\s+)?(pichh?a?la|last)/.test(c)) return 'undo';
    if (/\b(yad\s*dil|yad\s*kar|remind|reminder)\w*/.test(c)) return 'reminder';
    if (/\bne\b.*\b(diye|diya|die|di|dia|jama|chukaye|chukaya|bhare|bhara)\b|\b(paid|received|payment|jama|repaid)\b/.test(c)) return 'payment';
    if (amount && /\b(likh|add|jod|daal|dal)\b/.test(c)) return 'add';
    if (/\b(kitna|kitne|kitni|balance|baki|bakaya|baqi)\b|how much/.test(c)) return 'balance';
    if (/\b(likh|udhar|udhari|credit|add|owe|owes|dena|jod|nam)\b/.test(c) || amount) return 'add';
    return 'unknown';
  }

  /** Parse a spoken command. */
  function parse(text) {
    const c = canon(text);
    const amount = amountFromCanon(c);
    const intent = classify(c, amount);
    const name = intent === 'unknown' || intent === 'undo' ? null : extractName(c, intent);
    return { intent, amount, name: name ? titleCase(name) : null, canon: c, raw: text };
  }

  const YES = /\b(han|ha|ji|jee|sahi|thik|theek|ok|okay|yes|yeah|yep|correct|right|sure|save)\b/;
  const NO = /\b(nahi|nahin|nai|na|galat|no|nope|cancel|mat|wrong|ruko)\b/;
  /** 'yes' | 'no' | null. "no" wins, so "sahi nahi" is a no. */
  function parseYesNo(text) {
    const c = canon(text);
    if (NO.test(c)) return 'no';
    if (YES.test(c)) return 'yes';
    return null;
  }

  const amountOf = (text) => amountFromCanon(canon(text));
  const nameOf = (text) => { const n = extractName(canon(text), 'add'); return n ? titleCase(n) : null; };
  const formatINR = (n) => Number(n).toLocaleString('en-IN');
  const spokenDigits = (n) => String(n).split('').join(' ');

  return { canon, parse, parseYesNo, amountOf, nameOf, resolveCustomer, titleCase, formatINR, spokenDigits, normKey, lev };
});
