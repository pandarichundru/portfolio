# Pandari Chundru — Portfolio

A static portfolio covering data, application support and AI. The homepage features an interactive letter terrain, six searchable case studies, a skills index, contact options and a downloadable résumé.

## Run locally

Serve the repository root with `python3 -m http.server 8000` and open http://localhost:8000. There is no dependency install or compilation step. Vercel uses the static copy command in `vercel.json`.

## Eclipse UI

The portfolio self-hosts the [Eclipse UI kit](https://eclipse-ui.oaken-prawn-5698.chatgpt.site/) in `assets/eclipse/`, including its Inter and Lucide notices. The stylesheet, component runtime, icons, animated sun/moon switch and graphite/pearl textures are the distributed kit files. Portfolio-specific layout and responsive styling live in `css/portfolio.css`.

- Edit the profile, project previews, case-study templates, toolkit and contact links in `index.html`.
- `js/theme.js` bridges Eclipse with the system preference and migrates earlier portfolio theme settings.
- `js/projects.js` handles project filtering, sorting and case studies. `js/app.js` handles search, keyboard shortcuts, contact actions and the local conversation draft.
- `js/navigation.js`, `js/motion.js`, `js/letterfall.js` and the cursor scripts power the original navigation and terrain interactions.

Press **/** or **Ctrl/⌘ K** to search projects, skills and sections, **T** to cycle the theme, and **F** to cycle project categories. Escape closes a dialog or the mobile menu. Conversation drafts stay in the browser until the visitor chooses to copy or open one in email.
