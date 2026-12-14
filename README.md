# Pandari Chundru — Portfolio (Liquid Glass)

Modular static portfolio for **Pandari Chundru — Data, Application Support & AI**.

## Folder Structure

```text
pandari-portfolio-liquid-glass/
├── index.html                        # Semantic HTML entry point, SVG defs, content & script mounts
├── 404.html                          # Themed 404 fallback page for static hosting
├── README.md                         # Project documentation
├── assets/
│   ├── favicon.svg                   # Light/dark adaptive PC monogram favicon
│   ├── og.png                        # 1200x630 Open Graph social share preview card
│   ├── Pandari_Chundru_CV.pdf        # Downloadable PDF résumé
│   └── fonts/                        # Self-hosted WOFF2 fonts (offline-ready)
│       ├── inter-400.woff2
│       ├── inter-500.woff2
│       ├── inter-600.woff2
│       ├── inter-700.woff2
│       ├── instrument-serif-400.woff2
│       ├── instrument-serif-400-italic.woff2
│       └── jetbrains-mono-500.woff2
├── css/
│   ├── fonts.css                     # @font-face declarations pointing to assets/fonts/
│   ├── tokens.css                    # Color, glass, rocker, typography & spring tokens
│   ├── styles.css                    # Layout, glass materials, sections, modals & responsive rules
│   └── liquid-glass.css              # Liquid Glass UI utility classes & portfolio slot styling
└── js/
    ├── motion.js                     # Damped Spring physics, reduced-motion state & burst particles
    ├── glass.js                      # Snell's Law optical refraction & specular rim lighting
    ├── navigation.js                 # Gooey Gravity Nav capsule, scroll-spy & fullscreen mobile sheet
    ├── cursor.js                     # Stretching colour-inverting magnetic cursor
    ├── cursor-lens.js                # SVG displacement filter for the optical pointer lens
    ├── letterfall.js                 # WebGL2 instanced glyph terrain engine + Canvas 2D fallback
    ├── projects.js                   # Segmented sliders, FLIP grid filtering, dock & case modal
    ├── app.js                        # Coordinator: theme switcher, shortcuts, contact & scroll reveals
    └── liquid-glass-ui.js            # Liquid Glass UI component runtime & slot mounts
```

## Local Preview

Serve with any static file server (zero build step required):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser. Deploy the directory directly to GitHub Pages, Vercel, Netlify, or Cloudflare Pages.
