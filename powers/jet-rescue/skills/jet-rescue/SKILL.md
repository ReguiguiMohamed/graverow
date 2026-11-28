---
name: jet-rescue
description: Read rows from an old Access 97 (Jet 3) .mdb file, including deleted rows, and check the result in a browser.
---

# Rescue an old .mdb

## Step 1: Check the file

- Confirm the file is a Jet 3 database (Access 97). Jet 4 files (Access 2000 and later) store deleted rows differently.
- Work on a copy. Never write to the original .mdb.

## Step 2: Read the rows

- Use `mdb-reader` for tables and live rows.
- Jet 3 text is bytes in a Windows code page. Keep the bytes and decode them with the code page the user picks.

## Step 3: Recover deleted rows

Read `references/jet-data-pages.md` before touching code that walks data pages, slots or deleted rows.

## Step 4: Look at the result

The Playwright server in `mcp.json` opens the built page in Edge. Build first, then preview. Use it to read the page. Do not change files from the browser session.
