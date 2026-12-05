# Who holds the keys? (test prototype)

A small prototype that tests one belief before anyone builds an admin-access dashboard: an IT admin who sees unneeded admin access, plus a preview of what removing it would break, will remove it.

**Status: work in progress.** The made-up company, the answer key, and the tests are done. The participant screens come next.

Everything here is made up: the company (Bramblewood Logistics), its people, and all of its data.

## Run the tests

You need Node.js 20 or later. There's nothing to install.

```
node scripts/generate.mjs   # rebuild data/ from the default seed
node --test                 # run all tests
```

---

Personal learning project. Not affiliated with my employer. [MIT license](LICENSE).
