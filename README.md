# TABULA SORTIUM

A browser-based virtual divination table by MAJYUTSUDO for practicing, designing, and recording divination with cards, dice, and lots.

## Website

Public site: https://tabula-sortium.pages.dev/ (Cloudflare Pages). Development branch: `cleanup/schema-v1`. Changes to `main` require explicit owner approval.

## Local use and privacy

Reading data and settings are stored in each user's own browser (`localStorage`), not in this GitHub repository. They may be lost when the browser's site data is cleared or when using a different device/browser. Use the full JSON backup feature regularly to preserve important readings, custom instruments, spreads, and settings.

## Version

Application version: v1.1.1 (release version 1.1.1). See the version displayed in `table.html`. The package version tracks the release; storage schema versions are independent.

## Public documentation

The Japanese and English public manuals use `content/manual.html` and `content/manual-en.html` respectively. Review both sources when functionality changes. Run `node scripts/sync-public-manual.mjs` and commit the generated HTML and Markdown in `manual/`. The static test suite checks synchronization. The English translation must be reviewed separately.
