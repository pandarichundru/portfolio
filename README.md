# Pandari-Chundru-Portfolio

Pandari Chundru’s personal portfolio covers data analysis, enterprise application support and AI model evaluation. The Work section features EAM Academy, with links to the live project and source code. Visitors can filter the work, open case studies, explore the toolkit and download the résumé.

## Open the portfolio

Open [the portfolio on GitHub Pages](https://pandarichundru.github.io/portfolio/) or download [Pandari-Chundru-Portfolio.html](./Pandari-Chundru-Portfolio.html) and open it locally. The standalone file embeds the styles, scripts, fonts and résumé PDF.

## Run locally

From the repository root, run the following command and open **http://localhost:8000**.

```sh
python3 -m http.server 8000
```

The site runs as static HTML, CSS and JavaScript. Its System, Light and Dark settings share the same content. The moving-letter hero respects reduced-motion preferences, and project details open in keyboard-accessible dialogs.

## Edit and build

| File or folder | Purpose |
| --- | --- |
| `index.html` | Page content, project cards, case-study templates and contact links |
| `css/` | Self-hosted font declarations, theme tokens and layout styles |
| `js/` | Navigation, theme switching, filters, dialogs and motion |
| `assets/` | Fonts, icons, sharing image and downloadable CV |
| `manifest.webmanifest` and `sw.js` | App metadata and offline caching |
| `build.mjs` | Generates the standalone HTML from the modular site |

After editing the source, run `npm run build` and commit the regenerated standalone file. GitHub Pages can serve the repository root directly.

## Run the tests

With Node.js, npm and Python 3 installed, run the following commands from the repository root.

```sh
npm install
npx playwright install chromium
npm test
```

The smoke tests cover navigation, project filters, theme persistence, case-study dialogs, keyboard interaction, mobile touch targets, flashcard placement and the résumé link.
