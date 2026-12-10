# CONNECTS knowledge platform

A public knowledge map (role question, Obsidian-style mind map, quick links, chatbot) plus an **admin area** where non-coders edit everything with forms and drag and drop.

```
index.html, style.css, script.js   the public platform
content.js                         offline fallback copy of the starting content (used only when there is no server)
api.php                            the server part: admin accounts, saving content, document uploads
admin/                             the admin area (open /admin/ in the browser)
storage/                           database, uploaded documents, starting content (never publicly reachable)
.htaccess                          Apache rules that protect storage/ and set security headers
```

## Hosting assumption

The admin area needs a host that runs **PHP 7.4 or newer** with the `pdo_sqlite` and `fileinfo` extensions. Nearly every shared web host has these switched on by default, including hosts that run WordPress. There is **no database server to set up**: everything is stored in one SQLite file in `storage/`.

If the main connects-research.nl site is a WordPress site, the easiest setup is a separate folder or subdomain, for example `connects-research.nl/platform/` or `platform.connects-research.nl`.

## Putting it online

1. Upload the whole folder (all files above, including `.htaccess` and `storage/`) with FTP or your host's file manager.
2. Make sure the web server can write to `storage/` and `storage/uploads/`. On most hosts this works as is. If not, set the folder permissions to 755 or 775 in the file manager.
3. Use **HTTPS** (most hosts offer a free certificate). Admin logins are only secure over HTTPS.
4. Open `https://your-site/admin/`. You will see **Create the first admin**.
5. Open the file `storage/setup-code.txt` in the file manager, and type that code into the form. Choose a username and a password of at least 10 characters. The code file is deleted automatically afterwards.
6. Add other admins under **Admins** in the admin area.

**Apache** (most shared hosts): the included `.htaccess` files block `storage/` automatically.

**nginx**: add this to the site configuration:

```nginx
location ^~ /storage/ { deny all; return 404; }
location ~ /\.  { deny all; }
location ~ \.(md|sqlite|json)$ { deny all; }
client_max_body_size 30m;
```

**Upload size**: documents can be up to 25 MB. If uploads of large files fail, ask the host to set `upload_max_filesize = 25M` and `post_max_size = 30M` in PHP.

## Trying it on your own computer

With PHP installed, run this in the folder and open http://localhost:8000/admin/:

```
php -S localhost:8000
```

(The built-in PHP server ignores `.htaccess`, so only use it for testing.)

Opening `index.html` by double-clicking still works. It then shows the starting content from `content.js`, without the admin changes.

## Using the admin area

- **Mind maps**: pick a role, then drag topics in the tree. Drop *on* a topic to put it inside, or just *above/below* to reorder. Click a topic to edit its title, type (colour and quick-link list), summary, text and link. A link can be a **website** or an uploaded **document** (PDF, Word, Excel, PowerPoint, OpenDocument, text, CSV, images). "Move or copy without dragging" offers buttons for the same moves, and copies a topic to another role.
- **Opening question & roles**: change the question text, and add, rename, reorder (drag) or delete roles. Each new role gets an empty mind map.
- **Chatbot**: each question has answers. An answer leads to another question, shows a topic on the map (through the topic's *chatbot tag*), or opens a quick-link list. Questions no answer leads to are marked.
- **Quick links & colours**: the types of topics, their colours, whether they show as a quick link, and the "See all" link.
- **Documents**: drag files in to upload them, see where each is used, and delete them.
- **Preview** shows your unsaved changes on the platform in your own browser. **Publish changes** makes them live for everyone (Ctrl/Cmd+S works too).
- **History** keeps the last 50 published versions; **Restore** brings an old one back.

## Security in short

- Passwords are stored as one-way hashes (`password_hash`, bcrypt), never in plain text.
- Login sessions use HttpOnly, SameSite=Strict cookies (Secure on HTTPS) and expire after 8 hours of inactivity. Every change needs a CSRF token.
- Failed logins are limited to 8 per 15 minutes per IP address.
- Uploads are limited to an allow-list of document types, checked against the file's real contents, renamed to random names, stored outside public reach and served only through `api.php`.
- Links must start with `https://`, `http://` or `mailto:`. The server refuses anything else, such as `javascript:` links.

## Backups

Copy the `storage/` folder. It holds the database (content, versions and admins) and all uploaded documents.
