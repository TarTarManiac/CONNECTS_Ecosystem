# CONNECTS demo kiosk

This folder is a **separate copy** of the CONNECTS platform, made for demonstrations (an exhibition screen, a poster session, a stand). The original in `connects-platform/` is untouched. Run it exactly like the original (section 1 below): `php -S localhost:8000` in this folder, then open <http://localhost:8000>. Put the browser in full screen (F11) for the kiosk.

## What a visitor sees

1. **Attract screen.** While nobody touches the mouse, a full-screen animation loops (about 69 s) in the platform's own visual language. It tells the story of the Minimal Viable Argument in eight scenes: scattered knowledge → course coordinators with motivation but little time (COM-B) → sensemaking as finding a structure (Russell et al., 1993) → one ecosystem of connected roles (knowledge visualization, Burkhard, 2005) → rings that open one by one (overview first, details on demand, Shneiderman, 1996) → your own route without hiding the rest (Brusilovsky, 2001) → a living, community-grown map → the CONNECTS title.
2. **Move the mouse** (or touch, click, scroll, press a key): the animation fades smoothly into the real platform and a card asks *"Shall I show you around?"*.
3. **Guided tour (1:51).** 13 steps, each with what the element is, why it was designed that way and the theory behind it (an amber *Why* box). Steps advance by themselves; a segmented progress bar and a countdown show how long is left. Visitors can use Next, Back, Pause and Skip at any time.
4. **Free exploration.** After the tour (or *Explore on my own*) the whole platform works as normal.
5. **Idle.** After **30 s** without activity the screen blurs and asks *"Are you still there?"* with a countdown. Any movement continues. At **45 s** it fades back to the attract animation and reloads the page, so the next visitor starts fresh (no open panels, rings, journeys or filters; a visitor who made a profile is signed out).

## Changing the timings

All settings are at the top of `kiosk/kiosk.js`, in `CONFIG`:

| Setting | Default | Meaning |
|---|---|---|
| `IDLE_PROMPT_SECONDS` | 30 | idle time before "Are you still there?" |
| `IDLE_RESET_SECONDS` | 45 | idle time before the reset to the attract screen |
| `WAKE_DISTANCE_PX` | 14 | how far the mouse must move to leave the attract screen |
| `FADE_MS` | 1100 | length of the cross-fades |
| `TOUR_MAX_SECONDS` | 120 | the tour is scaled down if its steps add up to more |
| `TOUR_AUTOPLAY` | true | steps advance by themselves |
| `OFFER_TIMEOUT_SECONDS` | 0 | > 0 starts the tour by itself if the offer is ignored |
| `SIGN_OUT_ON_RESET` | true | sign out a visitor's profile on reset |

For a quick test you can shorten the idle timers in the address: `http://localhost:8000/?idle=5&reset=10`. Add `?kiosk=0` to use the platform without any demo behaviour (for example to edit content as an administrator).

The tour text lives in `STEPS` in `kiosk/kiosk.js`; the attract captions live in `SCENES` in `kiosk/attract.js`.

## Choices made (defaults)

- Touch, clicks, scrolling and key presses count as activity, not only mouse movement.
- While the tour is playing, idle time is not counted (the visitor is reading). If the tour is paused, it is.
- The platform's own welcome pages are skipped in the demo, because the attract screen and the tour replace them. The **?** button still offers the original tour.
- Every reset clears the browser's CONNECTS settings and reloads the page. Votes or contributions a visitor made are kept on the server, as on the live site.

## Files added or changed (compared with `connects-platform/`)

```
kiosk/attract.js   the attract animation (canvas) and its captions
kiosk/kiosk.js     the states, the guided tour, the idle prompt and the reset; CONFIG at the top
kiosk/kiosk.css    styles for the three, using only the platform's variables and components
index.html         the attract screen, the idle prompt and the three kiosk files are added
app.js             one line before boot(): window.CONNECTS_KIOSK, so the tour can drive the map
screenshots/       the attract scenes, every tour step and the idle prompt
```

---

# CONNECTS ecosystem

One shared, zoomable map of everyone and everything involved in challenge-based education with partners. The stakeholder roles are planets in five pie slices (higher education teaching, higher education governance, external stakeholders, students and support staff) around the CONNECTS centre, and each planet shows its WHO, WHAT, WHEN, WHY and HOW as a round Gantt chart. Visitors can explore everything; people who make a profile can pin, vote and contribute; administrators edit the map directly, without a separate admin screen.

---

## 1. Run it on your own computer (step by step)

You need **PHP 7.4 or newer**. The only PHP extension it needs is **SQLite** (`pdo_sqlite`). It does **not** need `mbstring` or `fileinfo`.

### Windows

1. **Get PHP** (skip if you already have it): go to <https://windows.php.net/download>, download the **VS16 x64 Non Thread Safe** zip of the newest version, and unzip it to `C:\php`.
2. **Switch on SQLite** (one time only):
   1. In `C:\php`, copy the file `php.ini-development` and rename the copy to `php.ini`.
   2. Open `php.ini` with Notepad. Use Ctrl+F to find each of these three lines and delete the `;` at the start of each:
      ```
      ;extension_dir = "ext"
      ;extension=pdo_sqlite
      ;extension=sqlite3
      ```
      (On some versions the first line reads `; extension_dir = "ext"` with a space; remove the `;` there too.)
   3. Save and close Notepad.
3. **Unzip** `connects-platform.zip` somewhere easy, for example `C:\connects-platform`.
4. **Start the site**: open the folder in File Explorer, click in the address bar, type `cmd` and press Enter. A black window opens in that folder. Type:
   ```
   C:\php\php.exe -S localhost:8000
   ```
   and press Enter. Leave this window open while you use the site.
5. **Open** <http://localhost:8000> in your browser.

To stop the site, click the black window and press Ctrl+C.

### Mac

1. **Get PHP** (skip if `php -v` already works in Terminal): install Homebrew from <https://brew.sh>, then run `brew install php`. SQLite is already switched on.
2. **Unzip** `connects-platform.zip`, for example into your Documents folder.
3. **Start the site**: open Terminal, type `cd ` (with a space), drag the `connects-platform` folder onto the Terminal window, press Enter, then run:
   ```
   php -S localhost:8000
   ```
4. **Open** <http://localhost:8000> in your browser. Stop with Ctrl+C.

### Check it works

- You see the CONNECTS home page. **Show me the whole map** shows the planets in five coloured pie slices with the CONNECTS ecosystem in the middle.
- If the page says *"PHP is missing the pdo_sqlite extension"*, step 2 for Windows was not saved; check `php.ini` again and restart the command. Running `php -m` lists the switched-on extensions; `pdo_sqlite` must be in the list.

### Become the first administrator

1. Click **Make CONNECTS yours** (top right) and fill in the 5 steps (name, email, role, experience, interests).
2. The profile panel on the right now says **No administrator yet**. On your own computer the setup code is filled in for you; click **Become admin**. (On a live site, the code is in the file `storage/setup-code.txt`; open it with your host's file manager.)
3. Switch on **Edit mode** in the top bar.

On your own computer no emails are sent: when you sign in again later with **Sign in**, the sign-in link is shown on screen instead.

---

## 2. What is in the folder

```
index.html, style.css, app.js   the website: the map, panels, search, profile and editing
learn.html, learn.js, learn.css  the learning environment that opens in a new tab (snippets, checklists, materials, workbooks)
learn-content.js                 the lessons, games, quizzes, checklist steps, full materials and the list of sources
storage/seed-journeys.json       the starting content for the planets, journeys and goal paths
api.php                          the server part: accounts, the map data, votes, uploads, history
admin/index.html                 only a note that editing has moved onto the map
storage/                         the database, uploaded documents and the starting content (never public)
.htaccess                        Apache rules that keep storage/ private and set security headers
```

The first time it runs, `api.php` creates `storage/connects.sqlite` and fills it from your old content: the last version published in the old admin area if `storage/connects.sqlite` already existed, otherwise `storage/seed-content.json`. Old admin accounts keep working: sign in with the old username and tick **I have a password**.

**Upgrading from the previous version.** Copy the new files over the old ones and keep `storage/`. On first load `api.php` upgrades the database: it adds the planet structure and loads the new journeys from `storage/seed-journeys.json`. If nobody had edited, voted or contributed yet, the old starting content is replaced by the new one. If people had, everything they made is kept, each item is put on the planet of its first audience role, and the new content is added next to it.

From the version before the learning environment (schema 4), the upgrade fills every planet's rings, adds the simulated community items with their votes, and points the collections and the old *connects-research.nl/learning-snippets/...* style links (those pages did not exist) to `learn.html`. It only rewrites starting items that nobody has edited; anything an administrator or member changed is kept.

From the version before the round Gantt charts, the upgrade also adds the five stakeholder slices, the short map labels and the swim lanes from `storage/seed-journeys.json`. Short labels are only filled in where an item has none, so nothing anyone wrote is changed.

---

## 3. How the map works

**A planetary system in five slices.** The CONNECTS ecosystem is the sun in the middle. Every stakeholder role is a planet, placed in the pie slice of its stakeholder group:

| Slice | Planets |
|---|---|
| Higher education: teaching | Course coordinator, Teacher, Curriculum designer |
| Higher education: governance | Program director, Management, Quality assurance officer |
| External stakeholders | External stakeholder, Company stakeholder, NGO |
| Students | Student |
| Support staff | Educational support staff, Educational researcher |

The slices and their planets are stored in the `groups` setting. Administrators move a planet to another slice in edit mode: select the planet and choose **Stakeholder group (pie slice)**. A new planet that is in no group yet appears in an extra slice called *Other roles*.

**Every planet is a round Gantt chart.** Time runs clockwise from the top. Each kind of information has its own shape:

| Layer | Shape |
|---|---|
| WHO | A person icon at the head of a swim lane (the column at the top of the planet). Every version of the role (for example *Research university* or *First-timer*) gets its own lane. |
| WHAT | The steps, as bars with a pointed end in the swim lanes. A step is drawn in every lane it belongs to; a step that is only for some versions (for example *Join a network* for experienced coordinators) appears only in their lanes. Small arrows point to the next step. |
| WHEN | A diamond marks when a step should start. Its dotted line runs into the WHAT lanes, at the start of that step. |
| WHY | A question mark, tied to its steps with curved lines. |
| HOW | Bars in lanes of their own, just outside, as long as the step they support, with a point in the middle. |

Which lanes a step belongs to comes from the relationship type *takes the step (swim lane)*, drawn from a WHO item to a WHAT step. A step without such a relationship belongs to every lane. Layers an administrator adds beyond the five Ws keep the round orbit with bubbles. Anything an administrator places by hand is drawn as a bubble where it was placed.

**Short labels.** Every item has a short label of a few words for the map (field *Short label on the map* in the editor). The full title, summary and description stay in the details panel.

**Detail gauge and clean view.** The gauge at the top right of the map has three steps: **Shapes** (only the shapes and the names of the stakeholders), **Labels** (a name on every shape, and the relationships inside one stakeholder) and **Links** (also the relationships between stakeholders). New visitors start on Shapes; the browser remembers the choice. **Clean view** closes everything, flies back to the whole map and sets the gauge back to Shapes. Relationships start faint and grow clear over a moment when you click one of their ends.

**Home page.** The first page explains CONNECTS, its mission, how to read the map and why it is a map (the benefits of concept mapping and visual thinking), with buttons to pick your role or see the whole map. The CONNECTS logo at the top left and *CONNECTS home page* under the **?** button bring it back.

**A gentle first visit.** New visitors see the home page, then pick their role from large cards (or skip to the whole map). The map flies to their planet, dims the others and walks them through it in four short steps with Next and Back: the planet, ring 1 (WHO), ring 2 (WHAT), and an invitation to discover the rest. The browser remembers that the welcome was seen and which planet they picked; the **?** button replays the welcome, the walkthrough or the feature tour.

**Rings open one by one.** Every planet starts with only its first ring. Clicking the planet, or the **+ Open …** button on the next (still closed) ring, opens the next ring: its bubbles fly out from the planet. The bar at the bottom shows how many rings are open, with **−** to close one again and **Start the journey**. Once all rings are open, clicking the planet shows the stakeholder with their pass. Search, goal paths and the journey open the rings they need by themselves. People who prefer to see everything at once switch on **Show all rings** (the rings button bottom right); edit mode always shows all rings. The browser remembers which rings each visitor opened.

**Finding your way.** The line at the top left always says where you are (Whole map › planet › journey), with a **Back** button. Bottom right: zoom in, zoom out, **Home** (the whole map), **Show all rings** and **Browse as a page**: all content planet by planet and ring by ring as a normal web page.

**Zooming in.** Zoomed out you see the whole system. Zoom towards a planet and its chart opens up. On the Links level, lines to the other planets it works with appear, with a signpost per planet that you can click to fly there.

**Clicking an item** opens that item: its details appear on the right and its relationships grow clear on the map. Click it again (or Escape) to let go. Clicking the planet itself opens its next ring, and once all rings are open it shows the stakeholder with their pass.

**The journey.** Tap a planet with all its rings open and the map zooms into that planet and shows only the planet, with a pass icon on its face. Tap the pass (or **Start the journey**) and you go through the layers in order: WHO → WHAT (choose a step; steps marked **Meets** connect to other stakeholders) → WHEN → WHY → HOW. Choose **Immersive** to be guided one screen at a time with a progress bar, or **Self-explore** to keep the layers beside the map and jump around. Escape or the × brings you back.

**Goal paths.** **Goal paths** (top bar, and in the left panel) are ready-made routes for a goal, such as *Redesign my course to be transdisciplinary (TDE)*. They play like a slideshow: the map flies from stop to stop, a progress bar shows where you are, and arrow keys move back and forth. Administrators edit or add paths under **Goal paths** in the admin tools.

**The tour.** The **?** button offers the welcome again and a short tour of every way to find information: the planets, the journey, goal paths, search, Guide me, the filters, the list view and your profile.

**Adding.** In edit mode a new node is placed exactly where you clicked (or next to its parent) and stays there; the map does not move.

**Reading the map**

| You see | It means |
|---|---|
| Shape and colour | The item's layer (see the table above) |
| Size and brightness | Relevance from votes; on the charts brightness only (35% to 100% opacity), on bubbles also size; admins can override |
| Soft glow | High value, or (with **For you**) matches your role and interests |
| Solid outline | Official |
| Lime green, dashed outline | Community contribution (see the **Core · Community · Relevance** legend bottom right; the Community chip turns them on and off) |
| Dotted amber outline | Community contribution awaiting review |
| Small sparkle | New (first 30 days) |
| Grey and faint | Archived (hidden unless **Archived** is switched on, bottom right) |

**Moving around.** Scroll or pinch to zoom, drag to move, click to open, right-click for more options. The layer names stand in the column at the top of each planet (with counts on the Labels level). **Home**, **Back** and the list of recently visited items (top left) always bring you back. **Browse as a page** (bottom right) shows the same content as a plain page, which also works well with keyboards and screen readers. On the map itself, Tab moves between items by relevance, arrow keys follow relationships and Enter opens.

**Search.** Press `/` or click the search bar. It forgives typos ("assesment" finds "assessment"), groups results (roles, processes, concepts, documents, resources, relationships, community), previews each result on the map with the arrow keys, and flies to it with Enter. **Show all on the map** lights up every match. The filter icon narrows by layer, type, source, lifecycle and "only my role and interests". **Guide me** opens the question-and-answer guide.

**Official and Community.** The switch at the top shows only the official map, or the official map plus community contributions. Community content never changes official content: suggestions are stored next to it until an administrator decides.

**Every planet is filled.** Each of the 12 planets has its WHO lanes, about seven WHAT steps, WHEN moments, research-based WHY reasons and HOW items (learning snippets, checklists, a full learning material, a workbook and a real outside resource). Core items start at the default relevance (50) until people vote.

**Simulated community items.** 27 community contributions (lime green) show how members add tips next to the core content. They are written by clearly marked simulated accounts (*... (simulated)*, usernames `simulated-...`, no email or password, so nobody can sign in as them; they do show in the People list) and carry simulated votes, so their relevance ranges from about 15 to 96. The vote list says *Simulated vote*. Delete these accounts and items before going live if you do not want them.

---

## 4. The learning environment

Every learning item has an **Open the ... ↗** button (details panel, journey cards and the lists in the left panel). It opens `learn.html` in a new tab; **Back to the map** returns to the map tab.

- **Learning snippets**: a small learning-experience page: a few short cards (Learn), a mini-game (Play: sort into buckets, put in order, match pairs or choose in a scenario), a quiz with feedback, a reflection question and a badge with XP and the next snippet.
- **Checklists**: the steps with checkboxes (remembered in the browser), and for each step the WHY and HOW behind it, linked to their items on the map. Print and clear buttons.
- **Full learning materials**: a full page with contents, sections, a *Research on this* part with the sources and what they found, and related items on the map.
- **Workbooks**: made automatically from the planet's steps, with a notes field and a done box per step.
- **Catalogues**: the tabs at the top list all items of each kind; community tips for an item are shown below it.

Progress, XP, ticked boxes and notes are kept in the visitor's own browser only (nothing is sent to the server).

**Sources.** The content leans on the CONNECTS website (connects-research.nl: the essay, results and cases), papers by consortium members (for example Gulikers and colleagues on boundary-crossing assessment, Van den Beemt and colleagues, Visscher, Zeidan, Bertolini, Van der Sluijs, Zhu) and wider research (Akkerman & Bakker on boundary crossing, Lang and colleagues and Polk on transdisciplinary research, Hmelo-Silver on problem-based learning, Biggs, Hattie & Timperley, Rittel & Webber, Ryan & Deci, Arnstein, McKenney & Reeves, Carayannis & Campbell, Utrecht University's interdisciplinary teaching guides). Every source has a link in `learn-content.js` and on the pages. Not fully checked: the DOIs of the older classic papers (doi.org could not be opened while building), the Mers et al. 2025 paper (title only), the Visscher 2024 inaugural lecture (not read) and the year of the Fortuin et al. SEFI paper (taken from its file name). Content in the snippets, checklists and materials is written in our own words, not quoted.

---

## 5. What each kind of person can do

| | Visitor | Member (has a profile) | Administrator |
|---|---|---|---|
| Explore, search, open documents, guide | ✓ | ✓ | ✓ |
| Official / Community switch | ✓ | ✓ | ✓ |
| "For you" highlighting, pins, collections, saved views | | ✓ | ✓ |
| Vote "Still relevant" / "Outdated" (once per item) | | ✓ | ✓ plus relevance override |
| Add items, relationships and links to the Community layer | | ✓ | ✓ |
| Suggest an improvement, flag as outdated | | ✓ | ✓ |
| Edit, move or delete own contributions until reviewed | | ✓ | ✓ |
| Edit, move, archive, merge, delete official content | | | ✓ |
| Review queue, people and admins, documents, history, recycle bin, labels, guide questions | | | ✓ |

All of this is checked by the server, not only hidden in the browser.

**Members** use **Contribute** in the top bar to move and edit their own items. **Administrators** use **Edit mode**: the map gets an amber frame, you can drag items to place them, drag from the small **+** next to an item to draw a relationship, double-click empty space to add an item, and right-click for Add child, Add relationship, Move to layer, Duplicate, Copy/Paste, Merge into…, Archive and Delete. Every field saves when you leave it; **Undo** (or Ctrl+Z, and Ctrl+Shift+Z to redo) takes changes back. Deleted items stay in the **Recycle bin** for 30 days. When two admins open the same item, the second one sees it read-only until the first one leaves.

**Administration** lives in your profile panel (click your initials, top right): Review queue, People and admins, Documents, History, Recycle bin, Layers and labels (layers, node types, relationship types, interest tags, default collections, texts), Guide questions and Download backup.

**Relevance.** Every item starts at 50. Votes move it, recent votes count more (a vote loses half its weight after a year), fewer than 10 votes are pulled towards 50, and visits add a small boost. Lifecycle follows automatically (New for 30 days, High value above 75 with 10+ votes, Declining below 30 or with no visits for a year), unless an admin sets it.

---

## 6. Putting it online

1. Upload the whole folder (including `.htaccess` and `storage/`) with FTP or your host's file manager. Any host with **PHP 7.4+ and SQLite** works; there is no database server to set up.
2. Make sure the web server can write to `storage/` and `storage/uploads/` (permissions 755 or 775 if needed).
3. Use **HTTPS** (most hosts offer a free certificate).
4. Change `MAIL_FROM` at the top of `api.php` to an address on your own domain. Sign-in links are sent with PHP's built-in mail function; many cheap hosts deliver such mail to spam, so test it, and ask your host about proper mail delivery (or a service such as Postmark or Brevo) before inviting many people.
5. Open the site, make your profile and become the administrator with the code from `storage/setup-code.txt` (see section 1).

**Apache** (most shared hosts): the included `.htaccess` files keep `storage/` private.

**nginx**: add this to the site configuration:

```nginx
location ^~ /storage/ { deny all; return 404; }
location ~ /\.  { deny all; }
location ~ \.(md|sqlite|json)$ { deny all; }
client_max_body_size 30m;
```

**Upload size**: documents can be up to 25 MB. If large uploads fail, ask the host for `upload_max_filesize = 25M` and `post_max_size = 30M`.

The built-in `php -S` server ignores `.htaccess`, so only use it on your own computer.

---

## 7. Privacy and security in short

- Name, email, role and interests are personal data. Sign-up asks for consent, emails are never shown to other people, and everyone can **Download my data** and **Delete my profile** from their profile panel. Decide which organisation is the data controller and publish a privacy notice before going live.
- Sign-in is by emailed link (no password needed). Optional passwords are stored as one-way hashes. Sessions use HttpOnly cookies; every change needs a CSRF token; sign-in attempts are limited per IP address; votes (200 a day) and contributions (150 a day) are limited per person.
- New members must confirm their email before contributing on a live site (on your own computer this is skipped).
- Uploads are limited to an allow-list of document types, checked against the file's real contents, renamed, stored outside public reach and served only through `api.php`. Only admins upload files; members add web links.
- All text from members is shown as plain text, never as HTML. Links must start with `https://`, `http://` or `mailto:`.

## 8. Backups

Copy the `storage/` folder: it holds the database (map, people, votes, history) and all uploaded documents. Administrators can also click **Download backup** in their profile panel for a readable copy of the map.

## 9. Not built yet (planned in the proposal)

- **Renaming, recolouring or adding pie slices from the app.** Moving a planet to another slice works in edit mode; the slices themselves come from `storage/seed-journeys.json` when the database is first made.
- **GPU (WebGL) drawing and automatic clustering** for 5,000+ items. The map is drawn on a regular HTML canvas, which is smooth at today's ~100 items and fine up to a few thousand. Zoomed out it shows orbit counts and only the most relevant names.
- **Sign-in through the institution (SURFconext / Microsoft)**: only email links and passwords for now.
- **Curator role** (approve one layer only), **"What's new" email digests**, usage analytics, live co-editing with multiple cursors.
- Restoring the whole site to an older version in one click: each change can be undone from History, and the recycle bin keeps deleted items for 30 days.
