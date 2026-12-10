# Drive Sweep

**Live:** https://dev270303.github.io/drive-sweep/

Finds what is filling a Google Drive (duplicates, giant files you never open, old videos, installers and archives, screenshot piles, "Copy of" files, empty documents) and sweeps the ones you pick into the Drive trash.

- Runs entirely in the browser. It reads file metadata only (names, sizes, dates, MD5 fingerprints), never file contents.
- Nothing is deleted for good: files go to the Drive trash for 30 days, and there is an Undo button.
- **Try it with sample files** works with no sign-in.
- **Connect Google Drive** needs a Google OAuth client ID (Google requires one per app). The page walks you through making one in about three minutes; it is stored only in your browser.
- **No-setup version:** `sweep.gs` is a Google Apps Script that writes a report spreadsheet with a tick box per file, then trashes the ticked ones.
