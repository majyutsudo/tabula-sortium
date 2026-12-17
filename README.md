# TABULA SORTIUM

A browser-based virtual divination table by MAJYUTSUDO for practicing, designing, and recording divination with cards, dice, and lots.

## Website

Public site: https://tabula-sortium.pages.dev/ (Cloudflare Pages). Development branch: `cleanup/schema-v1`. Changes to `main` require explicit owner approval.

## Local use and privacy

Reading data and settings are stored in each user's own browser (`localStorage`), not in this GitHub repository. They may be lost when the browser's site data is cleared or when using a different device/browser. Use the full JSON backup feature regularly to preserve important readings, custom instruments, spreads, and settings.

## Version

Application version: v1.0. See the version displayed in `table.html`. Package and storage schema versions are independent of the application display version.

## Public documentation

The Japanese manual is generated from `content/manual.html`. After editing the source, run `node scripts/sync-public-manual.mjs` and commit the resulting `manual/index.html`. Run the same command with `--check` to detect drift. Review the English summary separately.
