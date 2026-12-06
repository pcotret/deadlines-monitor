#!/usr/bin/env python3
"""Refresh deadlines from the open-source ccfddl database (github.com/ccfddl/ccf-deadlines).

Only entries in data/conferences.yml that have a `ccfddl:` key (e.g. `ccfddl: DS/fpga`)
are touched. Their `confs:` list is replaced by the latest editions from ccfddl.
Entries without that key (RAW, FPL, DASIP, ...) are never overwritten.

Usage:  pip install pyyaml requests && python scripts/sync_from_ccfddl.py [--keep 3]
"""
import argparse, pathlib, sys
import requests, yaml

RAW = "https://raw.githubusercontent.com/ccfddl/ccf-deadlines/main/conference/{}.yml"
DATA = pathlib.Path(__file__).resolve().parent.parent / "data" / "conferences.yml"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--keep", type=int, default=3, help="editions to keep per conference")
    keep = ap.parse_args().keep
    text = DATA.read_text(encoding="utf-8")
    header = "".join(l for l in text.splitlines(True) if l.startswith("#"))
    items = yaml.safe_load(text)
    for it in items:
        key = it.get("ccfddl")
        if not key:
            continue
        r = requests.get(RAW.format(key), timeout=30)
        if r.status_code != 200:
            print(f"! {it['title']}: cannot fetch {key} ({r.status_code})", file=sys.stderr)
            continue
        remote = yaml.safe_load(r.text)[0]
        it["confs"] = remote["confs"][-keep:]
        it["rank"] = remote.get("rank", it.get("rank"))
        print(f"ok {it['title']}: {[c['year'] for c in it['confs']]}")
    out = yaml.dump(items, sort_keys=False, allow_unicode=True, width=100)
    DATA.write_text(header + out, encoding="utf-8")

if __name__ == "__main__":
    main()
