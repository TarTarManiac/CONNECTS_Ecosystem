# CONNECTS knowledge platform

Open `index.html` in a browser. No build step, no dependencies. Keep the four files in the same folder.

| File | What it is |
|---|---|
| `index.html` | Page structure (opening question, corner, map, guide, pop-ups) |
| `style.css` | Look and feel. Brand colours are the variables at the top (`:root`) |
| `content.js` | **All content**: roles, categories/quick links, the mind maps and the chatbot questions |
| `script.js` | Behaviour (map, zoom, chatbot logic). No need to edit for content changes |

## Editing content (content.js)

- **Add a node:** copy an existing `{ title: ..., category: ..., ... }` block into a `children: [ ... ]` list. Fields: `title`, `category` (`resource`, `snippet`, `material`, `checklist`, `workbook`, or leave out for a theme), `summary`, `body` (blank line = new paragraph), `link`, `linkLabel`, `topic`, `children`.
- **Add a role:** add it to `ACTORS` and add a map with the same id under `MAPS`.
- **Quick links:** each category with `quickLink: true` appears in the corner. Its `url` is the "See all" link.
- **Chatbot:** edit `BOT.steps`. An option uses `next` (go to another question), `topic` (highlight the node with that `topic` in the current role's map) or `category` (open that quick-link list). If a role has no node with the topic, the step's `fallbackTopic` is used.
- All links currently point at placeholder paths on connects-research.nl; replace them with real URLs.

## Using the map
Click a dot to unfold it. Click the small **i**, double-click, or press **I** for details; end nodes open details directly. Drag to pan, scroll or pinch to zoom, drag a dot to move it. Keyboard: Tab between dots, Enter to unfold/open, Left/Right arrows to fold/unfold.
