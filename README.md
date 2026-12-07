# Who holds the keys? (test prototype)

A small prototype that tests one belief before anyone builds an admin-access dashboard: an IT admin who sees unneeded admin access, plus a preview of what removing it would break, will remove it.

## Try it

- **Participant app:** https://mrudulahg01.github.io/who-holds-the-keys/ (or double-click `index.html` in a downloaded copy). Pick any participant code to start.
- **Results across sessions, for the researcher:** https://mrudulahg01.github.io/who-holds-the-keys/aggregate.html. To see it work before running real sessions, load the 8 sample files in `tests/fixtures/sessions/exactly-five/`.

Everything here is made up: the company (Bramblewood Logistics), its people, and all of its data. Nothing leaves your browser; progress stays in the browser until you export it.

**Status:** all screens are built. The full README (session-flow diagram, manual test checklist) and the test plan come next.

## Run the tests

You need Node.js 20 or later. There's nothing to install. Open a terminal in the folder that contains `who-holds-the-keys`, then run:

```
cd who-holds-the-keys
npm test
```

`npm test` runs `node --test`, which finds every file in `tests/` that ends in `.test.mjs`. Don't pass it a folder (`node --test tests/`): Node 21 and later read that as a file name and fail with "Cannot find module".

To rebuild `data/` after changing the generator, run `node scripts/generate.mjs` from the same folder.

---

Personal learning project. Not affiliated with my employer. [MIT license](LICENSE).
