# My Conference Deadlines

A static, build-free deadline tracker (ccfddl-style): countdowns, filters, dark mode, calendar export.

## Publish on GitHub Pages
1. Create a repo and push these files to the root of `main`.
2. Settings → Pages → *Deploy from a branch* → `main` / `(root)`.
3. Your site is live at `https://<user>.github.io/<repo>/`.

## Update deadlines
Edit **`data/conferences.yml`** (the format is documented at the top of the file), commit, done.
- New edition: add an item under `confs:`. Old ones are kept and shown as history.
- Call for papers not out yet: `deadline: 'TBD'`.
- Several cycles: several items in `timeline:`.
- Conferences with a `ccfddl:` key can be refreshed automatically:
  `pip install pyyaml requests && python scripts/sync_from_ccfddl.py`
  (the included GitHub Action `.github/workflows/sync.yml` does this weekly. Delete it if you don't want that).

## Preview locally
`python3 -m http.server` then open http://localhost:8000

## Notes
- Timezones: `AoE` = UTC-12. Countdowns use the exact instant; your local time is shown in brackets.
- "Show passed" is on by default, so conferences whose deadline just passed stay visible.
- RAW, FPL 2027, FPT 2027 and DASIP are set to TBD. Fill them in when their CFPs appear.
