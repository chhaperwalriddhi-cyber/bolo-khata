# Bolo Khata · बोलो खाता

A voice-first udhaar (credit) ledger for Indian kirana shopkeepers.
The shopkeeper speaks, the app reads the entry back, they say **"haan"**, it is saved.
No typing, no menus, no backend. Everything runs in the browser.

![Bolo Khata on a phone](docs/screenshot.png)

## The core flow (works end to end)

1. Tap the mic and say: **"Soni ke naam 400 rupaye likh do"**
2. Bolo Khata picks out the customer and the amount, and says back: *"Soni, 400 रुपये उधार। सही है?"*
3. Say **"haan"**. It saves the entry and says *"लिख लिया"*.
4. Later: **"Soni ka kitna baaki hai?"** and it says the total out loud.

The demo shop is *Pooja Dryfruits and Spices*. Soni starts with ₹3,400 of udhaar, so after step 3 her balance is ₹3,800.

Also supported: payments (**"Sharmaji ne 500 diye"**), a WhatsApp reminder (**"Sharmaji ko yaad dilao"**) and undo (**"pichla hata do"**).

## Run it

Speech recognition needs **Chrome on Android or desktop**, on `localhost` or `https`.

```bash
git clone https://github.com/<you>/bolo-khata.git
cd bolo-khata
npm start            # or: python3 -m http.server 8080
# open http://localhost:8080
```

### Run it with Docker (one command)

```bash
docker compose up --build
# open http://localhost:8080  (use Chrome; the mic works on localhost)
```
Or without compose: `docker build -t bolo-khata . && docker run -p 8080:80 bolo-khata`.
No API keys or environment variables are needed.

No microphone? Tap an example chip, or use "Type instead". It goes through the same parser and the same confirm loop.

### Put it on your phone (GitHub Pages)
Repo **Settings → Pages → Deploy from a branch → `main` / root**. Open the `https://<you>.github.io/bolo-khata/` link in Chrome on your phone.

## How it handles things going wrong

| Situation | What it does |
|---|---|
| Noise, silence, or low recognition confidence | Says "awaaz saaf nahi aayi, phir se boliye". Retries twice, then shows "tap the mic to try again". |
| Accents and mishearing ("Sonee", "Mehata") | Names are matched by sound-alike fuzzy matching against known customers. The read-back is the safety net. |
| Two close names (Sonu / Soni) | Asks "Sonu ya Soni?" and takes the spoken answer. |
| Hindi, English and Devanagari in one sentence | Everything is transliterated to one form first. `₹`, `rupaye`, `rupees`, `rs` are the same. Numbers work as digits (`240`, `३,४००`) or words (`do sau chalis`, `dedh sau`, `3 hazaar`). |
| Missing amount or name | Asks "kitne rupaye?" / "kiske naam?". |
| Amount over ₹5,000 | Read back digit by digit and needs an explicit yes. |
| Said "nahi" at the read-back | "Phir se boliye", and the new attempt replaces the old one. |
| Browser has no speech support | Falls back to typed input, same logic. |

The app also tries every alternative transcript the recogniser returns, not just the first.

## Project layout

```
index.html        one screen: mic, conversation, customers, entries
style.css         high-contrast, 20px base font, 150px mic button
src/parser.js     intent, amount, name, yes/no, fuzzy customer match (pure functions)
src/app.js        voice session, read-back and confirm loop, storage, UI
Dockerfile, docker-compose.yml   one-command start
test/parser.test.js   unit tests:   npm test
test/e2e.cjs          browser test with a scripted fake mic:   npm run test:e2e
```

To add a new voice command, add a pattern in `classify()` in `src/parser.js` and a `do…` function in `src/app.js`.

## Honest limits

- Recognition quality is the browser's. Chrome's Hindi (`hi-IN`) is good, other Indian languages vary. Marathi, Tamil and other languages need a new entry in `STRINGS` plus keyword lists in `parser.js`. The language selector currently offers Hindi/Hinglish and English.
- Spoken number words cover common Hindi and English forms. Unusual phrasings fall back to asking "kitne rupaye?".
- Data lives in the browser's `localStorage` on that one phone. There is no sync or login.
- The mic is tap-to-talk. There is no always-on wake word, to protect battery and privacy.
- The WhatsApp reminder opens a pre-filled message for the shopkeeper to send. It does not send anything by itself.

## License
MIT
