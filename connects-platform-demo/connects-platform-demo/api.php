<?php
/* =====================================================================
   CONNECTS ecosystem: API
   ---------------------------------------------------------------------
   One PHP file, one SQLite file, no other dependencies.
   Needs PHP 7.4 or newer with pdo_sqlite. Nothing else is required:
   mbstring and fileinfo are used only when they happen to be installed.

   Everyone may read the map. Signed-in people may vote, pin, save
   collections and contribute to the Community layer. Admins edit the
   Official layer directly on the map.
   ===================================================================== */

declare(strict_types=1);

/* ---------------- Settings you may want to change ---------------- */
const SITE_NAME      = 'CONNECTS';
const MAIL_FROM      = 'no-reply@connects-research.nl';  // sender of sign-in emails on a live site

/* ---------------- Fixed settings ---------------- */
const STORAGE_DIR    = __DIR__ . '/storage';
const DB_FILE        = STORAGE_DIR . '/connects.sqlite';
const UPLOAD_DIR     = STORAGE_DIR . '/uploads';
const SEED_FILE      = STORAGE_DIR . '/seed-content.json';
const JOURNEY_FILE   = STORAGE_DIR . '/seed-journeys.json';   // planets, 5W journeys and goal paths
const SETUP_FILE     = STORAGE_DIR . '/setup-code.txt';  // one-time code that makes the first admin
const MAX_BODY       = 2 * 1024 * 1024;
const MAX_UPLOAD     = 25 * 1024 * 1024;
const LOGIN_WINDOW   = 900;
const LOGIN_MAX      = 8;
const VOTES_PER_DAY  = 200;
const CONTRIB_PER_DAY = 150;
const REMEMBER_DAYS  = 180;
const BIN_DAYS       = 30;
const LOCK_SECONDS   = 90;

const FILE_TYPES = [
  'pdf'  => ['application/pdf', ['application/pdf']],
  'doc'  => ['application/msword', ['application/msword', 'application/x-ole-storage', 'application/CDFV2', 'application/vnd.ms-office', 'application/octet-stream']],
  'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream']],
  'xls'  => ['application/vnd.ms-excel', ['application/vnd.ms-excel', 'application/x-ole-storage', 'application/CDFV2', 'application/vnd.ms-office', 'application/octet-stream']],
  'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream']],
  'ppt'  => ['application/vnd.ms-powerpoint', ['application/vnd.ms-powerpoint', 'application/x-ole-storage', 'application/CDFV2', 'application/vnd.ms-office', 'application/octet-stream']],
  'pptx' => ['application/vnd.openxmlformats-officedocument.presentationml.presentation', ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/zip', 'application/octet-stream']],
  'odt'  => ['application/vnd.oasis.opendocument.text', ['application/vnd.oasis.opendocument.text', 'application/zip', 'application/octet-stream']],
  'ods'  => ['application/vnd.oasis.opendocument.spreadsheet', ['application/vnd.oasis.opendocument.spreadsheet', 'application/zip', 'application/octet-stream']],
  'odp'  => ['application/vnd.oasis.opendocument.presentation', ['application/vnd.oasis.opendocument.presentation', 'application/zip', 'application/octet-stream']],
  'txt'  => ['text/plain', ['text/plain']],
  'csv'  => ['text/csv', ['text/plain', 'text/csv', 'application/csv']],
  'png'  => ['image/png', ['image/png']],
  'jpg'  => ['image/jpeg', ['image/jpeg']],
  'jpeg' => ['image/jpeg', ['image/jpeg']],
  'webp' => ['image/webp', ['image/webp']],
];
const INLINE_TYPES = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt'];

/* =================================================================== */

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function respond($data, int $status = 200): void {
  http_response_code($status);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function fail(string $message, int $status = 400): void { respond(['error' => $message], $status); }
function now(): string { return gmdate('c'); }
function jenc($v): string { return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }

function utf8_cut(string $text, int $max): string {
  if (function_exists('mb_substr')) return mb_substr($text, 0, $max, 'UTF-8');
  if (preg_match('/^.{0,' . $max . '}/us', $text, $m)) return $m[0];
  return substr($text, 0, $max);
}
function clean_text($v, int $max): string {
  $s = trim(str_replace("\0", '', (string) $v));
  return utf8_cut($s, $max);
}
function new_id(string $prefix = 'n'): string { return $prefix . bin2hex(random_bytes(5)); }
function is_local(): bool {
  $ip = $_SERVER['REMOTE_ADDR'] ?? '';
  return in_array($ip, ['127.0.0.1', '::1'], true) && empty($_SERVER['HTTP_X_FORWARDED_FOR']);
}
function is_https(): bool {
  return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}
function base_url(): string {
  $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
  $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api.php')), '/');
  return (is_https() ? 'https://' : 'http://') . $host . $dir . '/';
}

/* ---------------- Database ---------------- */
function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;
  if (!extension_loaded('pdo_sqlite')) fail('PHP is missing the pdo_sqlite extension. Switch it on in php.ini (see the README) and restart PHP.', 500);
  if (!is_dir(UPLOAD_DIR) && !@mkdir(UPLOAD_DIR, 0750, true)) fail('The storage folder is not writable by the web server.', 500);
  if (!is_writable(STORAGE_DIR)) fail('The storage folder is not writable by the web server.', 500);
  $pdo = new PDO('sqlite:' . DB_FILE, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  $pdo->exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF; PRAGMA busy_timeout = 5000;');
  $pdo->exec(<<<SQL
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY, original_name TEXT NOT NULL, stored_name TEXT NOT NULL, ext TEXT NOT NULL,
      size INTEGER NOT NULL, uploaded_by TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS layers (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, ring INTEGER NOT NULL, color TEXT NOT NULL,
      sort INTEGER NOT NULL DEFAULT 0, description TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS nodes (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL, layer TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'official',
      status TEXT NOT NULL DEFAULT 'approved', review_note TEXT,
      lifecycle TEXT, lifecycle_locked INTEGER NOT NULL DEFAULT 0,
      relevance REAL NOT NULL DEFAULT 50, override REAL, votes_up INTEGER NOT NULL DEFAULT 0, votes_down INTEGER NOT NULL DEFAULT 0,
      visits INTEGER NOT NULL DEFAULT 0, last_visit_at TEXT,
      x REAL, y REAL, fixed INTEGER NOT NULL DEFAULT 0,
      collection TEXT, topic TEXT, audience TEXT NOT NULL DEFAULT '[]',
      created_by INTEGER, created_at TEXT NOT NULL, approved_at TEXT, updated_at TEXT NOT NULL,
      archived_at TEXT, deleted_at TEXT, merged_into TEXT, lock_by INTEGER, lock_at INTEGER);
    CREATE TABLE IF NOT EXISTS node_layers (node_id TEXT NOT NULL, layer_id TEXT NOT NULL, PRIMARY KEY (node_id, layer_id));
    CREATE TABLE IF NOT EXISTS node_tags (node_id TEXT NOT NULL, tag TEXT NOT NULL COLLATE NOCASE, PRIMARY KEY (node_id, tag));
    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY, from_id TEXT NOT NULL, to_id TEXT NOT NULL, type TEXT NOT NULL, label TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'official', status TEXT NOT NULL DEFAULT 'approved', review_note TEXT,
      created_by INTEGER, created_at TEXT NOT NULL, deleted_at TEXT);
    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY, node_id TEXT NOT NULL, kind TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', file_id TEXT,
      title TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'official', status TEXT NOT NULL DEFAULT 'approved',
      sort INTEGER NOT NULL DEFAULT 0, created_by INTEGER, created_at TEXT NOT NULL, deleted_at TEXT);
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE COLLATE NOCASE, username TEXT UNIQUE COLLATE NOCASE,
      password_hash TEXT, email_confirmed INTEGER NOT NULL DEFAULT 0,
      role_node_id TEXT, role_other TEXT, experience TEXT, is_admin INTEGER NOT NULL DEFAULT 0,
      prefs TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, last_seen TEXT, prev_seen TEXT);
    CREATE TABLE IF NOT EXISTS user_interests (user_id INTEGER NOT NULL, tag TEXT NOT NULL COLLATE NOCASE, PRIMARY KEY (user_id, tag));
    CREATE TABLE IF NOT EXISTS votes (
      user_id INTEGER NOT NULL, node_id TEXT NOT NULL, value INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL, PRIMARY KEY (user_id, node_id));
    CREATE TABLE IF NOT EXISTS collections (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'custom', sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS collection_items (
      id INTEGER PRIMARY KEY, collection_id INTEGER NOT NULL, kind TEXT NOT NULL, node_id TEXT, url TEXT, view TEXT,
      title TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS suggestions (
      id INTEGER PRIMARY KEY, node_id TEXT NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
      created_by INTEGER, status TEXT NOT NULL DEFAULT 'pending', review_note TEXT, created_at TEXT NOT NULL, resolved_at TEXT);
    CREATE TABLE IF NOT EXISTS change_log (
      id INTEGER PRIMARY KEY, batch TEXT NOT NULL, at TEXT NOT NULL, user_id INTEGER, user_name TEXT,
      action TEXT NOT NULL, tbl TEXT NOT NULL, row_id TEXT NOT NULL, node_id TEXT, before TEXT, after TEXT, undone INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS tokens (hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL, kind TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS links_from ON links(from_id);
    CREATE INDEX IF NOT EXISTS links_to ON links(to_id);
    CREATE INDEX IF NOT EXISTS log_node ON change_log(node_id);
    CREATE INDEX IF NOT EXISTS res_node ON resources(node_id);
SQL);
  // v2: every node belongs to a planet (a stakeholder role) or to the CONNECTS sun (planet NULL).
  $cols = array_column($pdo->query('PRAGMA table_info(nodes)')->fetchAll(), 'name');
  if (!in_array('planet', $cols, true)) $pdo->exec('ALTER TABLE nodes ADD COLUMN planet TEXT');
  // v3: a short label for the map (the full title stays in the details panel).
  if (!in_array('short', $cols, true)) $pdo->exec('ALTER TABLE nodes ADD COLUMN short TEXT');
  migrate_if_empty($pdo);
  upgrade_v2($pdo);
  upgrade_v3($pdo);
  upgrade_v4($pdo);
  return $pdo;
}

function q(string $sql, array $args = []): PDOStatement { $s = db()->prepare($sql); $s->execute($args); return $s; }
function one(string $sql, array $args = []) { return q($sql, $args)->fetch() ?: null; }
function col(string $sql, array $args = []) { return q($sql, $args)->fetchColumn(); }
function all(string $sql, array $args = []): array { return q($sql, $args)->fetchAll(); }

function setting(string $key, $default = null) {
  $j = col('SELECT json FROM settings WHERE key = ?', [$key]);
  return $j === false ? $default : json_decode($j, true);
}
function set_setting(string $key, $value): void {
  q('INSERT INTO settings (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json', [$key, jenc($value)]);
}

/* ---------------- Default labels ---------------- */
function default_types(): array {
  return [
    ['id' => 'hub',         'label' => 'Ecosystem centre',  'icon' => 'hub'],
    ['id' => 'role',        'label' => 'Role',              'icon' => 'person'],
    ['id' => 'context',     'label' => 'Who you are (context)', 'icon' => 'pass'],
    ['id' => 'topic',       'label' => 'Topic',             'icon' => 'topic'],
    ['id' => 'activity',    'label' => 'Activity / process', 'icon' => 'gear'],
    ['id' => 'deliverable', 'label' => 'Deliverable',       'icon' => 'flag'],
    ['id' => 'principle',   'label' => 'Principle / goal',  'icon' => 'star'],
    ['id' => 'method',      'label' => 'Method / framework', 'icon' => 'steps'],
    ['id' => 'resource',    'label' => 'Tool / resource',   'icon' => 'book'],
    ['id' => 'document',    'label' => 'Document',          'icon' => 'page'],
    ['id' => 'milestone',   'label' => 'Milestone / cycle', 'icon' => 'calendar'],
    ['id' => 'practice',    'label' => 'Practice example',  'icon' => 'bulb'],
  ];
}
function default_link_types(): array {
  return [
    ['id' => 'responsible', 'label' => 'is responsible for',    'directed' => true,  'style' => 'solid'],
    ['id' => 'collaborates', 'label' => 'collaborates with',    'directed' => false, 'style' => 'double'],
    ['id' => 'reports',     'label' => 'reports to',            'directed' => true,  'style' => 'arrow'],
    ['id' => 'influences',  'label' => 'influences',            'directed' => true,  'style' => 'arrow'],
    ['id' => 'uses',        'label' => 'uses / follows',        'directed' => true,  'style' => 'solid'],
    ['id' => 'during',      'label' => 'happens during',        'directed' => true,  'style' => 'solid'],
    ['id' => 'purpose',     'label' => 'serves the purpose of', 'directed' => true,  'style' => 'solid'],
    ['id' => 'part',        'label' => 'is part of',            'directed' => true,  'style' => 'thin'],
    ['id' => 'related',     'label' => 'related to',            'directed' => false, 'style' => 'thin'],
    ['id' => 'next',        'label' => 'leads to (next step)',  'directed' => true,  'style' => 'arrow'],
    ['id' => 'fits',        'label' => 'takes the step (swim lane)', 'directed' => true, 'style' => 'thin'],
  ];
}
function default_layers(): array {
  return [
    ['who',  'WHO',  1, '#4fd1c5', 0, 'Who you are: your institution, context and knowledge level'],
    ['what', 'WHAT', 2, '#f6ad55', 1, 'The pathway: tasks and activities, step by step'],
    ['when', 'WHEN', 3, '#f687b3', 2, 'When to do it, and what to keep in mind then'],
    ['why',  'WHY',  4, '#b794f4', 3, 'Why a step matters: purpose and the theory behind it'],
    ['how',  'HOW',  5, '#63b3ed', 4, 'How to do it: tools, methods, tips and detailed steps'],
  ];
}

/* ---------------- Migration of the old content ---------------- */
function migrate_if_empty(PDO $pdo): void {
  if ((int) $pdo->query('SELECT COUNT(*) FROM nodes')->fetchColumn() > 0) return;
  $pdo->exec('BEGIN IMMEDIATE');
  try {
    if ((int) $pdo->query('SELECT COUNT(*) FROM nodes')->fetchColumn() > 0) { $pdo->exec('COMMIT'); return; }
    // Content: the last published version from the old admin area, or the starting content.
    $content = null; $hasOld = false;
    $t = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='content_versions'")->fetchColumn();
    if ($t) {
      $hasOld = true;
      $j = $pdo->query('SELECT json FROM content_versions ORDER BY id DESC LIMIT 1')->fetchColumn();
      if ($j) $content = json_decode($j, true);
    }
    if (!is_array($content)) $content = json_decode((string) @file_get_contents(SEED_FILE), true);
    if (!is_array($content)) $content = ['ACTORS' => [], 'MAPS' => [], 'CATEGORIES' => [], 'BOT' => null, 'TEXTS' => []];
    migrate_content($pdo, $content, $hasOld);
    // Old admin accounts keep working: they sign in with their username and password.
    if ($hasOld && $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='users'")->fetchColumn()) {
      foreach ($pdo->query('SELECT username, password_hash, created_at FROM users')->fetchAll() as $u) {
        $email = filter_var($u['username'], FILTER_VALIDATE_EMAIL) ? $u['username'] : null;
        $pdo->prepare('INSERT OR IGNORE INTO accounts (name, email, username, password_hash, email_confirmed, is_admin, created_at) VALUES (?, ?, ?, ?, 1, 1, ?)')
            ->execute([$u['username'], $email, $u['username'], $u['password_hash'], $u['created_at']]);
      }
    }
    $pdo->exec('COMMIT');
  } catch (Throwable $e) { $pdo->exec('ROLLBACK'); throw $e; }
}

function migrate_content(PDO $pdo, array $c, bool $legacy = false): void {
  $ts = gmdate('c', time() - 60 * 86400);   // existing content starts as Active, not New
  foreach (default_layers() as $l) $pdo->prepare('INSERT OR REPLACE INTO layers (id, name, ring, color, sort, description) VALUES (?, ?, ?, ?, ?, ?)')->execute($l);

  $cats = $c['CATEGORIES'] ?? [];
  $collections = [];
  foreach ($cats as $key => $cat) {
    if ($key === 'hub') continue;
    $collections[] = ['id' => $key, 'label' => $cat['label'] ?? $key, 'color' => $cat['color'] ?? '#9aa7bd', 'url' => $cat['url'] ?? '', 'quickLink' => !empty($cat['quickLink'])];
  }
  $interests = ['Teaching', 'Assessment', 'Innovation', 'Educational Technology', 'AI in Education', 'Curriculum Design', 'Partnerships', 'Ethics and privacy'];
  $set = function ($k, $v) use ($pdo) { $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute([$k, jenc($v)]); };
  $set('types', default_types());
  $set('linkTypes', default_link_types());
  $set('interests', $interests);
  $set('collections', $collections);
  $set('bot', $c['BOT'] ?? null);
  $set('texts', [
    'centre' => 'CONNECTS ecosystem',
    'tagline' => 'Explore everyone and everything involved in challenge-based education with partners.',
    'bubble' => 'Make CONNECTS yours',
  ]);

  $addNode = function (array $n) use ($pdo, $ts) {
    $pdo->prepare('INSERT INTO nodes (id, title, summary, body, type, layer, source, status, collection, topic, audience, created_at, approved_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, \'official\', \'approved\', ?, ?, ?, ?, ?, ?)')
        ->execute([$n['id'], $n['title'], $n['summary'] ?? '', $n['body'] ?? '', $n['type'], $n['layer'], $n['collection'] ?? null, $n['topic'] ?? null,
                   jenc($n['audience'] ?? []), $ts, $ts, $ts]);
    foreach ($n['layers'] ?? [] as $l) $pdo->prepare('INSERT OR IGNORE INTO node_layers (node_id, layer_id) VALUES (?, ?)')->execute([$n['id'], $l]);
    foreach ($n['tags'] ?? [] as $t) $pdo->prepare('INSERT OR IGNORE INTO node_tags (node_id, tag) VALUES (?, ?)')->execute([$n['id'], $t]);
  };
  $linkSeen = [];
  $addLink = function (string $from, string $to, string $type) use ($pdo, $ts, &$linkSeen) {
    $k = "$from|$to|$type";
    if ($from === $to || isset($linkSeen[$k])) return;
    $linkSeen[$k] = true;
    $pdo->prepare('INSERT INTO links (from_id, to_id, type, created_at) VALUES (?, ?, ?, ?)')->execute([$from, $to, $type, $ts]);
  };
  $addRes = function (string $node, string $url, string $title) use ($pdo, $ts) {
    if ($url === '') return;
    $file = null;
    if (preg_match('~^api\.php\?action=file&id=([a-f0-9]{24})$~', $url, $m)) $file = $m[1];
    $pdo->prepare('INSERT INTO resources (node_id, kind, url, file_id, title, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        ->execute([$node, $file ? 'file' : 'url', $url, $file, $title, $ts]);
  };
  $tagFor = [
    'assessment' => 'Assessment', 'evaluation' => 'Assessment', 'impact-measure' => 'Assessment', 'impact' => 'Assessment',
    'challenge' => 'Curriculum Design', 'design' => 'Curriculum Design', 'workbook' => 'Curriculum Design',
    'getting-started' => 'Teaching', 'readiness' => 'Teaching', 'roles' => 'Teaching',
    'partnership' => 'Partnerships', 'find-partner' => 'Partnerships', 'agreements' => 'Partnerships', 'sustain' => 'Partnerships',
    'ethics' => 'Ethics and privacy',
  ];
  $stripHelp = function (string $body): string {
    // Old instructions about clicking dots no longer apply.
    return trim(preg_replace('/\s*Click (a|the) (dot|small)[^.]*\.(\s*Click[^.]*\.)*/i', '', $body));
  };

  $addNode(['id' => 'core', 'title' => 'CONNECTS ecosystem', 'type' => 'hub', 'layer' => 'core',
    'summary' => 'Transdisciplinary education with society: everyone and everything involved, as one planetary system.',
    'body' => "CONNECTS stands for CONstructing New Educational Configurations for Transdisciplinary learning and Societal transformations.\n\nThis sun holds what everyone shares. Each planet around it is a stakeholder, with its own five orbits: WHO (who you are), WHAT (the pathway, step by step), WHEN, WHY and HOW.\n\nZoom in on a planet to see its orbits, tap a bubble to meet the stakeholder, and tap their pass to start the journey."]);
  $addRes('core', 'https://connects-research.nl', 'connects-research.nl');

  // The old site's own content (only when upgrading from the old admin area): one planet per actor.
  if ($legacy) {
    // 1. Each actor becomes a WHO node.
    $roleIds = [];
    foreach ($c['ACTORS'] ?? [] as $a) {
      $map = $c['MAPS'][$a['id']] ?? [];
      $rid = 'role-' . preg_replace('/[^a-z0-9-]+/', '-', strtolower((string) $a['id']));
      $roleIds[$a['id']] = $rid;
      $addNode(['id' => $rid, 'title' => $a['label'], 'type' => 'role', 'layer' => 'who',
        'summary' => $a['description'] ?? ($map['summary'] ?? ''),
        'body' => trim(($map['summary'] ?? '') . "\n\n" . $stripHelp((string) ($map['body'] ?? ''))),
        'topic' => null, 'tags' => []]);
      $addLink($rid, 'core', 'part');
    }

    // 2. Each topic becomes a node; topics with the same title directly under a role are merged.
    $hubByTitle = [];
    $topicGroups = [];
    $walk = function (array $node, string $parentId, bool $parentIsRole, string $actor, array $inheritTags) use (&$walk, &$hubByTitle, &$topicGroups, $addNode, $addLink, $addRes, $tagFor, $stripHelp, $pdo, $roleIds) {
      $title = trim((string) ($node['title'] ?? ''));
      if ($title === '') return;
      $isHub = !empty($node['children']);
      $topic = $node['topic'] ?? null;
      $tags = $inheritTags;
      if ($topic && isset($tagFor[$topic])) $tags = [$tagFor[$topic]];
      $cat = $node['category'] ?? null;
      $rid = $roleIds[$actor];
      $key = strtolower($title);
      if ($isHub && $parentIsRole && isset($hubByTitle[$key])) {
        $id = $hubByTitle[$key];
        $aud = json_decode((string) $pdo->query('SELECT audience FROM nodes WHERE id = ' . $pdo->quote($id))->fetchColumn(), true) ?: [];
        if (!in_array($rid, $aud, true)) { $aud[] = $rid; $pdo->prepare('UPDATE nodes SET audience = ? WHERE id = ?')->execute([jenc($aud), $id]); }
      } else {
        $id = preg_match('/^[a-z0-9]{2,12}$/i', (string) ($node['id'] ?? '')) && !$pdo->query('SELECT 1 FROM nodes WHERE id = ' . $pdo->quote($node['id']))->fetchColumn()
          ? (string) $node['id'] : new_id();
        if ($isHub) { $type = 'topic'; $layer = 'what'; }
        elseif ($cat === 'snippet') { $type = 'resource'; $layer = 'why'; }
        elseif ($cat === 'workbook') { $type = 'document'; $layer = 'how'; }
        elseif ($cat === 'checklist') { $type = 'method'; $layer = 'how'; }
        else { $type = 'resource'; $layer = 'how'; }
        $addNode(['id' => $id, 'title' => $title, 'summary' => $node['summary'] ?? '', 'body' => $stripHelp((string) ($node['body'] ?? '')),
          'type' => $type, 'layer' => $layer, 'collection' => $cat, 'topic' => $topic, 'audience' => [$rid], 'tags' => $tags]);
        if (!empty($node['link'])) $addRes($id, (string) $node['link'], (string) ($node['linkLabel'] ?? 'Open resource'));
        if ($isHub && $parentIsRole) $hubByTitle[$key] = $id;
        if ($topic && !$isHub) $topicGroups[$topic][] = $id;
      }
      $addLink($parentIsRole ? $parentId : $id, $parentIsRole ? $id : $parentId, $parentIsRole ? 'responsible' : 'part');
      foreach ($node['children'] ?? [] as $child) $walk($child, $id, false, $actor, $tags);
    };
    foreach ($c['ACTORS'] ?? [] as $a) {
      $map = $c['MAPS'][$a['id']] ?? [];
      foreach ($map['children'] ?? [] as $child) $walk($child, $roleIds[$a['id']], true, $a['id'], []);
    }
    // Items about the same subject for different roles are related to each other.
    foreach ($topicGroups as $ids) for ($i = 1; $i < count($ids); $i++) $addLink($ids[$i - 1], $ids[$i], 'related');

    // Topic nodes from the old trees join the planet of the first role they were written for.
    foreach ($pdo->query("SELECT id, audience FROM nodes WHERE type != 'role' AND id != 'core'")->fetchAll() as $r) {
      $aud = json_decode((string) $r['audience'], true) ?: [];
      if ($aud) $pdo->prepare('UPDATE nodes SET planet = ? WHERE id = ?')->execute([$aud[0], $r['id']]);
    }
  }
  // Planets, their 5W journeys and the goal paths.
  seed_journeys($pdo);
  $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['schema', '2']);
}

/** Adds the planets (stakeholder roles), their 5W content, links and goal paths from storage/seed-journeys.json. Existing ids are left alone. */
function seed_journeys(PDO $pdo): void {
  $j = json_decode((string) @file_get_contents(JOURNEY_FILE), true);
  if (!is_array($j)) return;
  $base = time() - 60 * 86400;
  $seq = 0;
  $exists = function (string $id) use ($pdo): bool { $s = $pdo->prepare('SELECT 1 FROM nodes WHERE id = ?'); $s->execute([$id]); return (bool) $s->fetchColumn(); };
  // Simulated community members (no email, no password: they cannot sign in). Their items show how community content looks.
  $authorIds = [];
  foreach ($j['authors'] ?? [] as $key => $name) {
    $user = 'simulated-' . $key;
    $id = $pdo->query('SELECT id FROM accounts WHERE username = ' . $pdo->quote($user))->fetchColumn();
    if (!$id) { $pdo->prepare('INSERT INTO accounts (name, username, created_at) VALUES (?, ?, ?)')->execute([$name, $user, gmdate('c', $base)]); $id = $pdo->lastInsertId(); }
    $authorIds[$key] = (int) $id;
  }
  $add = function (array $n, ?string $planet) use ($pdo, $base, &$seq, $exists, $authorIds) {
    if ($exists($n['id'])) return false;
    $ts = gmdate('c', $base + ($seq++));   // keeps the order of the file (planets are placed in this order)
    $community = ($n['source'] ?? '') === 'community';
    // Official items keep the default relevance (50); simulated community items get the relevance their votes would give.
    $pdo->prepare('INSERT INTO nodes (id, title, short, summary, body, type, layer, source, status, collection, topic, audience, planet, created_by, relevance, votes_up, votes_down, created_at, approved_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, \'approved\', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([$n['id'], $n['title'], $n['short'] ?? null, $n['summary'] ?? '', $n['body'] ?? '', $n['type'] ?? 'topic', $n['layer'] ?? 'what', $community ? 'community' : 'official', $n['collection'] ?? null,
                   $n['topic'] ?? null, jenc($n['audience'] ?? ($planet ? [$planet] : [])), $planet, $community ? ($authorIds[$n['author'] ?? ''] ?? null) : null,
                   50, 0, 0, $ts, $ts, $ts]);
    if ($community && !empty($n['votes'])) {
      // Simulated votes (user ids below zero belong to nobody), so relevance follows the normal rules and later real votes add to it.
      [$up, $down] = [(int) $n['votes'][0], (int) $n['votes'][1]];
      $sum = 0.0; $weight = 0.0;
      for ($i = 0; $i < $up + $down; $i++) {
        $age = 10 + ($i * 37 + strlen($n['id']) * 11) % 200;   // spread over the last months
        $val = $i < $up ? 1 : -1;
        $pdo->prepare('INSERT OR IGNORE INTO votes (user_id, node_id, value, reason, created_at) VALUES (?, ?, ?, \'\', ?)')->execute([-1 - $i, $n['id'], $val, gmdate('c', time() - $age * 86400)]);
        $w = pow(0.5, $age / 365); $sum += $w * $val; $weight += $w;
      }
      $score = max(0, min(100, 50 + 50 * $sum / max(10, $weight)));
      $pdo->prepare('UPDATE nodes SET relevance = ?, votes_up = ?, votes_down = ? WHERE id = ?')->execute([round($score, 1), $up, $down, $n['id']]);
    }
    foreach ($n['layers'] ?? [] as $l) $pdo->prepare('INSERT OR IGNORE INTO node_layers (node_id, layer_id) VALUES (?, ?)')->execute([$n['id'], $l]);
    foreach ($n['tags'] ?? [] as $t) $pdo->prepare('INSERT OR IGNORE INTO node_tags (node_id, tag) VALUES (?, ?)')->execute([$n['id'], $t]);
    foreach ($n['res'] ?? [] as $r) $pdo->prepare('INSERT INTO resources (node_id, kind, url, title, created_at) VALUES (?, \'url\', ?, ?, ?)')->execute([$n['id'], $r[0], $r[1] ?? 'Open resource', $ts]);
    return true;
  };
  $links = [];
  $kinds = ['next' => 'next', 'why' => 'purpose', 'how' => 'uses', 'when' => 'during', 'rel' => 'related', 'with' => 'collaborates', 'fits' => 'fits'];
  $collect = function (array $n) use (&$links, $kinds) {
    foreach ($kinds as $key => $type) foreach ($n[$key] ?? [] as $to) $links[] = [$n['id'], $to, $type];
  };
  foreach ($j['systems'] ?? [] as $sys) {
    $planet = null;
    if (($sys['id'] ?? '') !== 'core') {
      $planet = $sys['id'];
      $add(['id' => $sys['id'], 'title' => $sys['title'], 'summary' => $sys['summary'] ?? '', 'body' => $sys['body'] ?? '', 'type' => 'role', 'layer' => 'who', 'tags' => $sys['tags'] ?? [], 'audience' => []], null);
      $links[] = [$sys['id'], 'core', 'part'];
      $collect($sys);
    }
    foreach ($sys['nodes'] ?? [] as $n) { $add($n, $planet); $collect($n); }
  }
  foreach ($j['links'] ?? [] as $l) $links[] = $l;
  foreach ($j['communityLinks'] ?? [] as $l) $links[] = [$l[0], $l[1], $l[2], 'community'];
  $have = $pdo->prepare('SELECT 1 FROM links WHERE from_id = ? AND to_id = ? AND type = ?');
  $ts = gmdate('c', $base);
  foreach ($links as $l) {
    [$from, $to, $type] = $l;
    if ($from === $to || !$exists($from) || !$exists($to)) continue;
    $have->execute([$from, $to, $type]); if ($have->fetchColumn()) continue;   // also skips links someone deleted
    $src = ($l[3] ?? '') === 'community' ? 'community' : 'official';
    $by = $src === 'community' ? $pdo->query('SELECT created_by FROM nodes WHERE id = ' . $pdo->quote($to))->fetchColumn() : null;
    $pdo->prepare('INSERT INTO links (from_id, to_id, type, source, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)')->execute([$from, $to, $type, $src, $by ?: null, $ts]);
  }
  $cur = $pdo->query("SELECT json FROM settings WHERE key = 'groups'")->fetchColumn();
  if (!$cur && !empty($j['groups'])) $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['groups', jenc($j['groups'])]);
  $cur = $pdo->query("SELECT json FROM settings WHERE key = 'paths'")->fetchColumn();
  if (!$cur && !empty($j['paths'])) $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['paths', jenc($j['paths'])]);
}

/** Upgrade a database made by the previous version (one shared orbit map) to planets with their own 5W orbits. */
function upgrade_v2(PDO $pdo): void {
  if ((int) json_decode((string) $pdo->query("SELECT json FROM settings WHERE key = 'schema'")->fetchColumn()) >= 2) return;
  $pdo->exec('BEGIN IMMEDIATE');
  try {
    // One orbit per W (no more shared "districts"), in the order of the journey.
    $rings = ['who' => [1, 0], 'what' => [2, 1], 'when' => [3, 2], 'why' => [4, 3], 'how' => [5, 4]];
    $old = [];
    foreach ($pdo->query('SELECT id, ring FROM layers')->fetchAll() as $l) $old[$l['id']] = (int) $l['ring'];
    if (($old['what'] ?? 0) === 2 && ($old['why'] ?? 0) === 2 && ($old['how'] ?? 0) === 3 && ($old['when'] ?? 0) === 3)
      foreach ($rings as $id => [$r, $sort]) $pdo->prepare('UPDATE layers SET ring = ?, sort = ? WHERE id = ?')->execute([$r, $sort, $id]);
    foreach (default_layers() as $l) $pdo->prepare('UPDATE layers SET description = ? WHERE id = ? AND description IN (\'People, stakeholders, roles and responsibilities\', \'Tasks, deliverables, activities and processes\', \'Purpose, principles, strategy and goals\', \'Methods, procedures, frameworks, tools and practices\', \'Timelines, milestones, cycles and deadlines\')')->execute([$l[5], $l[0]]);
    // New node type and relationship type.
    $get = function ($k, $def) use ($pdo) { $v = $pdo->query('SELECT json FROM settings WHERE key = ' . $pdo->quote($k))->fetchColumn(); return $v === false ? $def : json_decode($v, true); };
    $put = function ($k, $v) use ($pdo) { $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute([$k, jenc($v)]); };
    $types = $get('types', default_types());
    if (!in_array('context', array_column($types, 'id'), true)) { $types[] = ['id' => 'context', 'label' => 'Who you are (context)', 'icon' => 'pass']; $put('types', $types); }
    $lts = $get('linkTypes', default_link_types());
    if (!in_array('next', array_column($lts, 'id'), true)) { $lts[] = ['id' => 'next', 'label' => 'leads to (next step)', 'directed' => true, 'style' => 'arrow']; $put('linkTypes', $lts); }
    // A map that nobody has touched yet is replaced by the new starter content; otherwise everything is kept.
    $touched = (int) $pdo->query('SELECT (SELECT COUNT(*) FROM nodes WHERE created_by IS NOT NULL) + (SELECT COUNT(*) FROM links WHERE created_by IS NOT NULL) + (SELECT COUNT(*) FROM votes) + (SELECT COUNT(*) FROM change_log)')->fetchColumn();
    if (!$touched) {
      foreach (['DELETE FROM nodes WHERE id != \'core\'', 'DELETE FROM links', 'DELETE FROM resources WHERE node_id != \'core\'', 'DELETE FROM node_layers', 'DELETE FROM node_tags'] as $sql) $pdo->exec($sql);
      $pdo->exec("UPDATE nodes SET x = NULL, y = NULL, fixed = 0 WHERE id = 'core'");
    } else {
      // Existing items join the planet of the role they were written for; hand-placed positions start fresh around their planet.
      foreach ($pdo->query("SELECT id, audience FROM nodes WHERE type != 'role' AND id != 'core' AND planet IS NULL")->fetchAll() as $r) {
        $aud = json_decode((string) $r['audience'], true) ?: [];
        if ($aud) $pdo->prepare('UPDATE nodes SET planet = ? WHERE id = ?')->execute([$aud[0], $r['id']]);
      }
      $pdo->exec('UPDATE nodes SET x = NULL, y = NULL, fixed = 0');
    }
    seed_journeys($pdo);
    $put('schema', 2);
    $pdo->exec('COMMIT');
  } catch (Throwable $e) { $pdo->exec('ROLLBACK'); throw $e; }
}
/** v3: stakeholder groups (the pie slices), short map labels and swim lanes. Nothing anyone wrote is changed. */
function upgrade_v3(PDO $pdo): void {
  if ((int) json_decode((string) $pdo->query("SELECT json FROM settings WHERE key = 'schema'")->fetchColumn()) >= 3) return;
  $j = json_decode((string) @file_get_contents(JOURNEY_FILE), true);
  $pdo->exec('BEGIN IMMEDIATE');
  try {
    $lts = json_decode((string) $pdo->query("SELECT json FROM settings WHERE key = 'linkTypes'")->fetchColumn(), true) ?: default_link_types();
    if (!in_array('fits', array_column($lts, 'id'), true)) {
      $lts[] = ['id' => 'fits', 'label' => 'takes the step (swim lane)', 'directed' => true, 'style' => 'thin'];
      $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['linkTypes', jenc($lts)]);
    }
    if (is_array($j)) {
      if (!$pdo->query("SELECT 1 FROM settings WHERE key = 'groups'")->fetchColumn() && !empty($j['groups']))
        $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['groups', jenc($j['groups'])]);
      $ts = gmdate('c', time() - 60 * 86400);
      foreach ($j['systems'] ?? [] as $sys) foreach ($sys['nodes'] ?? [] as $n) {
        if (!empty($n['short'])) $pdo->prepare('UPDATE nodes SET short = ? WHERE id = ? AND short IS NULL')->execute([$n['short'], $n['id']]);
        foreach ($n['fits'] ?? [] as $to) {
          $ok = $pdo->prepare('SELECT (SELECT COUNT(*) FROM nodes WHERE id IN (?, ?) AND deleted_at IS NULL) = 2 AND NOT EXISTS (SELECT 1 FROM links WHERE from_id = ? AND to_id = ? AND type = \'fits\')');
          $ok->execute([$n['id'], $to, $n['id'], $to]);
          if ($ok->fetchColumn()) $pdo->prepare('INSERT INTO links (from_id, to_id, type, created_at) VALUES (?, ?, \'fits\', ?)')->execute([$n['id'], $to, $ts]);
        }
      }
    }
    $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['schema', '3']);
    $pdo->exec('COMMIT');
  } catch (Throwable $e) { $pdo->exec('ROLLBACK'); throw $e; }
}
/** v4: fuller planets, simulated community items, and learning environments (learn.html) instead of placeholder links. Nothing anyone wrote is changed. */
function upgrade_v4(PDO $pdo): void {
  if ((int) json_decode((string) $pdo->query("SELECT json FROM settings WHERE key = 'schema'")->fetchColumn()) >= 4) return;
  $j = json_decode((string) @file_get_contents(JOURNEY_FILE), true);
  $pdo->exec('BEGIN IMMEDIATE');
  try {
    if (is_array($j)) {
      $untouched = function (string $id) use ($pdo): bool {
        $s = $pdo->prepare('SELECT created_by IS NULL AND updated_at = created_at AND NOT EXISTS (SELECT 1 FROM change_log WHERE node_id = ?) FROM nodes WHERE id = ? AND deleted_at IS NULL');
        $s->execute([$id, $id]); return (bool) $s->fetchColumn();
      };
      // The starter items of the seven smaller planets get their new texts, unless someone edited them.
      $refresh = array_flip($j['refresh'] ?? []);
      foreach ($j['systems'] ?? [] as $sys) foreach ($sys['nodes'] ?? [] as $n) {
        if (!isset($refresh[$n['id']]) || !$untouched($n['id'])) continue;
        $pdo->prepare('UPDATE nodes SET title = ?, short = ?, summary = ?, body = ?, collection = ? WHERE id = ?')
            ->execute([$n['title'], $n['short'] ?? null, $n['summary'] ?? '', $n['body'] ?? '', $n['collection'] ?? null, $n['id']]);
      }
      // Starter relationships that the new step order replaces (only ones nobody made by hand).
      foreach ($j['obsoleteLinks'] ?? [] as [$from, $to, $type])
        $pdo->prepare('DELETE FROM links WHERE from_id = ? AND to_id = ? AND type = ? AND created_by IS NULL')->execute([$from, $to, $type]);
    }
    // Placeholder links to pages that do not exist on connects-research.nl: snippets, checklists, materials and workbooks open in learn.html now.
    $pdo->exec("DELETE FROM resources WHERE created_by IS NULL AND kind = 'url' AND (url LIKE 'https://connects-research.nl/learning-snippets/%' OR url LIKE 'https://connects-research.nl/checklists/%'
                OR url LIKE 'https://connects-research.nl/learning-materials/%' OR url LIKE 'https://connects-research.nl/workbook/%' OR url LIKE 'https://connects-research.nl/resources/%')");
    // The quick-link collections point to the learning environments.
    $cols = json_decode((string) $pdo->query("SELECT json FROM settings WHERE key = 'collections'")->fetchColumn(), true);
    if (is_array($cols)) {
      $to = ['snippet' => 'learn.html?c=snippet', 'material' => 'learn.html?c=material', 'checklist' => 'learn.html?c=checklist', 'workbook' => 'learn.html?c=workbook', 'resource' => 'learn.html?c=resource'];
      foreach ($cols as &$c) if (isset($to[$c['id'] ?? '']) && preg_match('~^https://connects-research\.nl/~', (string) ($c['url'] ?? ''))) $c['url'] = $to[$c['id']];
      unset($c);
      $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['collections', jenc($cols)]);
    }
    seed_journeys($pdo);   // adds the new items, community items and relationships (existing ids are left alone)
    $pdo->prepare('INSERT OR REPLACE INTO settings (key, json) VALUES (?, ?)')->execute(['schema', '4']);
    $pdo->exec('COMMIT');
  } catch (Throwable $e) { $pdo->exec('ROLLBACK'); throw $e; }
}
function col_pdo(PDO $pdo, string $sql, array $args) { $s = $pdo->prepare($sql); $s->execute($args); return $s->fetchColumn(); }

/* ---------------- Sessions and accounts ---------------- */
function start_session(): void {
  session_name('connects_session');
  session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
  session_start();
  if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
  if (empty($_SESSION['uid']) && !empty($_COOKIE['connects_remember'])) {
    $row = one("SELECT account_id FROM tokens WHERE hash = ? AND kind = 'remember' AND expires > ?", [hash('sha256', (string) $_COOKIE['connects_remember']), time()]);
    if ($row) { session_regenerate_id(true); $_SESSION['uid'] = (int) $row['account_id']; }
  }
}
function set_remember(int $uid): void {
  $raw = bin2hex(random_bytes(32));
  q('INSERT INTO tokens (hash, account_id, kind, expires) VALUES (?, ?, \'remember\', ?)', [hash('sha256', $raw), $uid, time() + REMEMBER_DAYS * 86400]);
  setcookie('connects_remember', $raw, ['expires' => time() + REMEMBER_DAYS * 86400, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
}
function sign_in(int $uid): void {
  session_regenerate_id(true);
  $_SESSION['uid'] = $uid;
  set_remember($uid);
  q('UPDATE accounts SET prev_seen = COALESCE(last_seen, ?), last_seen = ? WHERE id = ?', [now(), now(), $uid]);
}
function sign_out(): void {
  if (!empty($_COOKIE['connects_remember'])) q('DELETE FROM tokens WHERE hash = ?', [hash('sha256', (string) $_COOKIE['connects_remember'])]);
  setcookie('connects_remember', '', ['expires' => time() - 3600, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
  $_SESSION = ['csrf' => bin2hex(random_bytes(32))];
  session_regenerate_id(true);
}
function me(): ?array {
  static $cache = false;
  if ($cache !== false) return $cache;
  $uid = (int) ($_SESSION['uid'] ?? 0);
  $cache = $uid ? one('SELECT * FROM accounts WHERE id = ?', [$uid]) : null;
  if ($uid && !$cache) unset($_SESSION['uid']);
  if ($cache) {
    $cache['id'] = (int) $cache['id']; $cache['is_admin'] = (int) $cache['is_admin'];
    // "What's new" compares with the visit before this one; a visit is a gap of 2 hours or more.
    if (!$cache['last_seen'] || strtotime($cache['last_seen']) < time() - 7200) {
      q('UPDATE accounts SET prev_seen = COALESCE(last_seen, ?), last_seen = ? WHERE id = ?', [now(), now(), $cache['id']]);
    } elseif (strtotime($cache['last_seen']) < time() - 300) {
      q('UPDATE accounts SET last_seen = ? WHERE id = ?', [now(), $cache['id']]);
    }
  }
  return $cache;
}
function require_user(): array { $u = me(); if (!$u) fail('Please sign in first.', 401); return $u; }
function require_admin(): array { $u = require_user(); if (!$u['is_admin']) fail('Only administrators can do this.', 403); return $u; }
function require_csrf(): void {
  $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
  if (!is_string($sent) || !hash_equals($_SESSION['csrf'] ?? '', $sent)) fail('Your session expired. Reload the page and try again.', 403);
}
function body(): array {
  static $data = null;
  if ($data !== null) return $data;
  $raw = (string) file_get_contents('php://input');
  if (strlen($raw) > MAX_BODY) fail('Request too large.', 413);
  $data = json_decode($raw ?: '{}', true);
  if (!is_array($data)) $data = [];
  return $data;
}
function arg(string $k, $default = null) { $b = body(); return array_key_exists($k, $b) ? $b[$k] : $default; }
function account_public(array $a): array {
  $interests = array_column(all('SELECT tag FROM user_interests WHERE user_id = ? ORDER BY tag', [$a['id']]), 'tag');
  return [
    'id' => (int) $a['id'], 'name' => $a['name'], 'email' => $a['email'], 'username' => $a['username'],
    'hasPassword' => !empty($a['password_hash']), 'emailConfirmed' => (bool) $a['email_confirmed'],
    'role' => $a['role_node_id'], 'roleOther' => $a['role_other'], 'experience' => $a['experience'],
    'interests' => $interests, 'isAdmin' => (bool) $a['is_admin'], 'prefs' => json_decode($a['prefs'] ?: '{}', true) ?: new stdClass(),
    'prevSeen' => $a['prev_seen'], 'createdAt' => $a['created_at'],
  ];
}
function rate_limit_login(): void {
  $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
  q('DELETE FROM login_attempts WHERE at < ?', [time() - LOGIN_WINDOW]);
  if ((int) col('SELECT COUNT(*) FROM login_attempts WHERE ip = ?', [$ip]) >= LOGIN_MAX) fail('Too many attempts. Wait 15 minutes and try again.', 429);
  q('INSERT INTO login_attempts (ip, at) VALUES (?, ?)', [$ip, time()]);
}
function admin_count(): int { return (int) col('SELECT COUNT(*) FROM accounts WHERE is_admin = 1'); }
function setup_code(): string {
  if (!is_file(SETUP_FILE)) { file_put_contents(SETUP_FILE, strtoupper(substr(bin2hex(random_bytes(8)), 0, 10)) . "\n"); @chmod(SETUP_FILE, 0640); }
  return trim((string) file_get_contents(SETUP_FILE));
}
function send_link(array $acc, string $kind): array {
  $raw = bin2hex(random_bytes(24));
  q('INSERT INTO tokens (hash, account_id, kind, expires) VALUES (?, ?, ?, ?)', [hash('sha256', $raw), $acc['id'], $kind, time() + 3600 * ($kind === 'confirm' ? 72 : 1)]);
  $link = base_url() . 'api.php?action=verify&token=' . $raw;
  if (is_local()) return ['devLink' => $link];   // on your own computer there is no email: the link is shown on screen
  $subject = $kind === 'confirm' ? SITE_NAME . ': confirm your email address' : SITE_NAME . ': your sign-in link';
  $text = "Hello {$acc['name']},\n\n" . ($kind === 'confirm' ? "Please confirm your email address by opening this link:\n\n" : "Open this link to sign in to " . SITE_NAME . " (valid for one hour):\n\n") . $link . "\n\nIf you did not ask for this, you can ignore this email.\n";
  $ok = @mail((string) $acc['email'], $subject, $text, "From: " . MAIL_FROM . "\r\nContent-Type: text/plain; charset=utf-8");
  return ['sent' => (bool) $ok];
}

/* ---------------- Permissions and checks ---------------- */
function node_row(string $id, bool $includeDeleted = false): ?array {
  $n = one('SELECT * FROM nodes WHERE id = ?' . ($includeDeleted ? '' : ' AND deleted_at IS NULL AND merged_into IS NULL'), [$id]);
  return $n ?: null;
}
function can_edit_node(?array $u, array $n): bool {
  if (!$u) return false;
  if ($u['is_admin']) return true;
  return $n['source'] === 'community' && (int) $n['created_by'] === (int) $u['id'] && $n['status'] === 'pending';
}
function require_edit_node(array $u, string $id): array {
  $n = node_row($id);
  if (!$n) fail('That item no longer exists.', 404);
  if (!can_edit_node($u, $n)) fail($n['source'] === 'official' ? 'Only administrators can change official content. Use “Suggest an improvement” instead.' : 'You can only change your own contributions until they have been reviewed.', 403);
  if ($u['is_admin'] && $n['lock_by'] && (int) $n['lock_by'] !== $u['id'] && (int) $n['lock_at'] > time() - LOCK_SECONDS) {
    $who = col('SELECT name FROM accounts WHERE id = ?', [$n['lock_by']]);
    fail("{$who} is editing this item right now. Try again in a minute.", 409);
  }
  return $n;
}
function require_contributor(array $u): void {
  if (!$u['is_admin'] && !$u['email_confirmed']) fail('Please confirm your email address first (we sent you a link).', 403);
  $today = gmdate('Y-m-d');
  $n = (int) col("SELECT COUNT(*) FROM change_log WHERE user_id = ? AND at >= ?", [$u['id'], $today]);
  if (!$u['is_admin'] && $n >= CONTRIB_PER_DAY) fail('You have reached today\'s limit for contributions. Thank you! Try again tomorrow.', 429);
}
function safe_url(string $url): bool {
  return (bool) preg_match('~^(https?://[^\s<>"]+|mailto:[^\s<>"]+|api\.php\?action=file&id=[a-f0-9]{24})$~i', $url);
}
/** A planet is a stakeholder role that is not itself on another planet; '' or null means the CONNECTS sun. */
function valid_planet($id): ?string {
  $id = (string) ($id ?? '');
  if ($id === '' || $id === 'core') return null;
  if (!col("SELECT 1 FROM nodes WHERE id = ? AND type = 'role' AND planet IS NULL AND deleted_at IS NULL", [$id])) fail('Unknown planet.');
  return $id;
}
function valid_layer(string $id): bool { return $id === 'core' || (bool) col('SELECT 1 FROM layers WHERE id = ?', [$id]); }
function valid_type(string $id): bool { return in_array($id, array_column(setting('types', default_types()), 'id'), true); }
function valid_link_type(string $id): bool { return in_array($id, array_column(setting('linkTypes', default_link_types()), 'id'), true); }

/* ---------------- Change log and undo ---------------- */
function batch_id(): string { static $b = null; if ($b === null) $b = bin2hex(random_bytes(6)); return $b; }
function snapshot(string $tbl, string $id): ?array {
  if ($tbl === 'nodes') {
    $n = one('SELECT * FROM nodes WHERE id = ?', [$id]);
    if (!$n) return null;
    unset($n['lock_by'], $n['lock_at'], $n['visits'], $n['last_visit_at'], $n['relevance'], $n['votes_up'], $n['votes_down']);
    $n['_layers'] = array_column(all('SELECT layer_id FROM node_layers WHERE node_id = ?', [$id]), 'layer_id');
    $n['_tags'] = array_column(all('SELECT tag FROM node_tags WHERE node_id = ?', [$id]), 'tag');
    return $n;
  }
  if (!in_array($tbl, ['links', 'resources', 'suggestions'], true)) return null;
  return one("SELECT * FROM $tbl WHERE id = ?", [$id]) ?: null;
}
function log_change(?array $u, string $action, string $tbl, string $id, ?array $before, ?string $nodeId = null): void {
  $after = snapshot($tbl, $id);
  if ($before !== null && $after !== null && jenc($before) === jenc($after)) return;
  q('INSERT INTO change_log (batch, at, user_id, user_name, action, tbl, row_id, node_id, before, after) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [batch_id(), now(), $u['id'] ?? null, $u['name'] ?? 'system', $action, $tbl, $id, $nodeId ?? ($tbl === 'nodes' ? $id : null),
     $before === null ? null : jenc($before), $after === null ? null : jenc($after)]);
}
function restore_row(string $tbl, string $id, ?array $data): void {
  if ($data === null) {   // the row did not exist before: remove it again
    if ($tbl === 'nodes') { q('UPDATE nodes SET deleted_at = ? WHERE id = ?', [now(), $id]); return; }
    q("DELETE FROM $tbl WHERE id = ?", [$id]);
    return;
  }
  $layers = $data['_layers'] ?? null; $tags = $data['_tags'] ?? null;
  unset($data['_layers'], $data['_tags']);
  $exists = (bool) col("SELECT 1 FROM $tbl WHERE id = ?", [$id]);
  $cols = array_keys($data);
  if ($exists) {
    q("UPDATE $tbl SET " . implode(', ', array_map(fn($c) => "\"$c\" = ?", $cols)) . ' WHERE id = ?', array_merge(array_values($data), [$id]));
  } else {
    q("INSERT INTO $tbl (" . implode(', ', array_map(fn($c) => "\"$c\"", $cols)) . ') VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')', array_values($data));
  }
  if ($tbl === 'nodes') {
    if (is_array($layers)) { q('DELETE FROM node_layers WHERE node_id = ?', [$id]); foreach ($layers as $l) q('INSERT OR IGNORE INTO node_layers VALUES (?, ?)', [$id, $l]); }
    if (is_array($tags)) { q('DELETE FROM node_tags WHERE node_id = ?', [$id]); foreach ($tags as $t) q('INSERT OR IGNORE INTO node_tags VALUES (?, ?)', [$id, $t]); }
  }
}

/* ---------------- Relevance and lifecycle ---------------- */
function recalc_relevance(string $nodeId): void {
  $votes = all('SELECT value, created_at FROM votes WHERE node_id = ?', [$nodeId]);
  $sum = 0.0; $weight = 0.0; $up = 0; $down = 0;
  foreach ($votes as $v) {
    $ageDays = max(0, (time() - strtotime($v['created_at'])) / 86400);
    $w = pow(0.5, $ageDays / 365);           // a vote loses half its weight after 12 months
    $sum += $w * (int) $v['value']; $weight += $w;
    if ((int) $v['value'] > 0) $up++; else $down++;
  }
  $score = 50 + 50 * $sum / max(10, $weight);  // fewer than 10 votes are pulled towards 50
  $visits = (int) col('SELECT visits FROM nodes WHERE id = ?', [$nodeId]);
  $score += min(8, log(1 + $visits, 2));       // visits give a small, capped boost
  $score = max(0, min(100, $score));
  q('UPDATE nodes SET relevance = ?, votes_up = ?, votes_down = ? WHERE id = ?', [round($score, 1), $up, $down, $nodeId]);
}
function lifecycle(array $n): string {
  if ($n['archived_at']) return 'archived';
  if ($n['lifecycle_locked'] && $n['lifecycle']) return $n['lifecycle'];
  $score = $n['override'] !== null ? (float) $n['override'] : (float) $n['relevance'];
  $votes = (int) $n['votes_up'] + (int) $n['votes_down'];
  $since = strtotime($n['approved_at'] ?: $n['created_at']);
  if ($score > 75 && ($votes >= 10 || $n['override'] !== null)) return 'high';
  if ($score < 30) return 'declining';
  if ($since < time() - 365 * 86400 && (!$n['last_visit_at'] || strtotime($n['last_visit_at']) < time() - 365 * 86400)) return 'declining';
  if ($since > time() - 30 * 86400) return 'new';
  return 'active';
}

/* ---------------- Reading the map ---------------- */
function public_node(array $n, array $layersBy, array $tagsBy, array $suggBy, array $resBy, array $names): array {
  return [
    'id' => $n['id'], 'title' => $n['title'], 'short' => $n['short'] ?? null, 'summary' => $n['summary'], 'body' => $n['body'],
    'type' => $n['type'], 'layer' => $n['layer'], 'layers' => $layersBy[$n['id']] ?? [], 'tags' => $tagsBy[$n['id']] ?? [],
    'source' => $n['source'], 'status' => $n['status'], 'lifecycle' => lifecycle($n), 'lifecycleLocked' => (bool) $n['lifecycle_locked'],
    'relevance' => (float) $n['relevance'], 'override' => $n['override'] === null ? null : (float) $n['override'],
    'score' => $n['override'] === null ? (float) $n['relevance'] : (float) $n['override'],
    'votes' => (int) $n['votes_up'] + (int) $n['votes_down'],
    'x' => $n['x'] === null ? null : (float) $n['x'], 'y' => $n['y'] === null ? null : (float) $n['y'], 'fixed' => (bool) $n['fixed'],
    'collection' => $n['collection'], 'topic' => $n['topic'], 'planet' => $n['planet'] ?? null, 'audience' => json_decode($n['audience'] ?: '[]', true) ?: [],
    'createdBy' => $n['created_by'] === null ? null : (int) $n['created_by'], 'author' => $n['created_by'] ? ($names[(int) $n['created_by']] ?? 'Former member') : null,
    'createdAt' => $n['created_at'], 'updatedAt' => $n['updated_at'], 'archived' => (bool) $n['archived_at'],
    'suggestions' => $suggBy[$n['id']] ?? 0, 'resources' => $resBy[$n['id']] ?? [],
  ];
}
function graph_payload(?array $u): array {
  $names = [];
  foreach (all('SELECT id, name FROM accounts') as $a) $names[(int) $a['id']] = $a['name'];
  $layersBy = []; foreach (all('SELECT node_id, layer_id FROM node_layers') as $r) $layersBy[$r['node_id']][] = $r['layer_id'];
  $tagsBy = []; foreach (all('SELECT node_id, tag FROM node_tags ORDER BY tag') as $r) $tagsBy[$r['node_id']][] = $r['tag'];
  $suggBy = []; foreach (all("SELECT node_id, COUNT(*) c FROM suggestions WHERE status = 'pending' AND field != 'flag' GROUP BY node_id") as $r) $suggBy[$r['node_id']] = (int) $r['c'];
  $fileNames = []; foreach (all('SELECT id, original_name, ext FROM files') as $f) $fileNames[$f['id']] = $f;
  $uid = $u['id'] ?? -1; $admin = !empty($u['is_admin']);
  $resBy = [];
  foreach (all("SELECT * FROM resources WHERE deleted_at IS NULL AND (status != 'rejected') ORDER BY sort, id") as $r) {
    $resBy[$r['node_id']][] = ['id' => (int) $r['id'], 'kind' => $r['kind'], 'url' => $r['url'], 'title' => $r['title'],
      'fileName' => $r['file_id'] && isset($fileNames[$r['file_id']]) ? $fileNames[$r['file_id']]['original_name'] : null,
      'ext' => $r['file_id'] && isset($fileNames[$r['file_id']]) ? $fileNames[$r['file_id']]['ext'] : null,
      'source' => $r['source'], 'status' => $r['status'], 'createdBy' => $r['created_by'] === null ? null : (int) $r['created_by'],
      'author' => $r['created_by'] ? ($names[(int) $r['created_by']] ?? null) : null];
  }
  $nodes = [];
  $rows = all("SELECT * FROM nodes WHERE deleted_at IS NULL AND merged_into IS NULL AND (status != 'rejected' OR created_by = ? OR ?) ORDER BY created_at, id", [$uid, $admin ? 1 : 0]);
  foreach ($rows as $n) {
    if ($n['status'] === 'rejected') continue;
    $nodes[] = public_node($n, $layersBy, $tagsBy, $suggBy, $resBy, $names);
  }
  $links = [];
  foreach (all("SELECT l.* FROM links l JOIN nodes a ON a.id = l.from_id JOIN nodes b ON b.id = l.to_id
                WHERE l.deleted_at IS NULL AND l.status != 'rejected' AND a.deleted_at IS NULL AND b.deleted_at IS NULL
                AND a.merged_into IS NULL AND b.merged_into IS NULL AND a.status != 'rejected' AND b.status != 'rejected'") as $l) {
    $links[] = ['id' => (int) $l['id'], 'from' => $l['from_id'], 'to' => $l['to_id'], 'type' => $l['type'], 'label' => $l['label'],
      'source' => $l['source'], 'status' => $l['status'], 'createdBy' => $l['created_by'] === null ? null : (int) $l['created_by'],
      'author' => $l['created_by'] ? ($names[(int) $l['created_by']] ?? null) : null];
  }
  $redirects = [];
  foreach (all('SELECT id, merged_into FROM nodes WHERE merged_into IS NOT NULL') as $r) $redirects[$r['id']] = $r['merged_into'];
  return [
    'layers' => all('SELECT * FROM layers ORDER BY ring, sort'),
    'settings' => [
      'types' => setting('types', default_types()), 'linkTypes' => setting('linkTypes', default_link_types()),
      'interests' => setting('interests', []), 'collections' => setting('collections', []), 'bot' => setting('bot'), 'texts' => setting('texts', []),
      'paths' => setting('paths', []), 'groups' => setting('groups', []),
    ],
    'nodes' => $nodes, 'links' => $links, 'redirects' => $redirects,
  ];
}
function me_payload(?array $u): array {
  if (!$u) {
    return ['me' => null, 'csrf' => $_SESSION['csrf'], 'local' => is_local(), 'needsAdmin' => admin_count() === 0];
  }
  $cols = all('SELECT id, name, kind, sort FROM collections WHERE user_id = ? ORDER BY sort, id', [$u['id']]);
  if (!array_filter($cols, fn($c) => $c['kind'] === 'pinned')) {
    q("INSERT INTO collections (user_id, name, kind, sort) VALUES (?, 'Pinned', 'pinned', -2)", [$u['id']]);
    q("INSERT INTO collections (user_id, name, kind, sort) VALUES (?, 'Saved views', 'views', -1)", [$u['id']]);
    $cols = all('SELECT id, name, kind, sort FROM collections WHERE user_id = ? ORDER BY sort, id', [$u['id']]);
  }
  $items = all('SELECT i.* FROM collection_items i JOIN collections c ON c.id = i.collection_id WHERE c.user_id = ? ORDER BY i.sort, i.id', [$u['id']]);
  foreach ($cols as &$c) {
    $c['id'] = (int) $c['id'];
    $c['items'] = array_values(array_map(fn($i) => ['id' => (int) $i['id'], 'kind' => $i['kind'], 'node' => $i['node_id'], 'url' => $i['url'],
      'view' => $i['view'] ? json_decode($i['view'], true) : null, 'title' => $i['title']], array_filter($items, fn($i) => (int) $i['collection_id'] === $c['id'])));
  }
  unset($c);
  $votes = [];
  foreach (all('SELECT node_id, value, reason FROM votes WHERE user_id = ?', [$u['id']]) as $v) $votes[$v['node_id']] = ['value' => (int) $v['value'], 'reason' => $v['reason']];
  $mine = all("SELECT id, title, status, source, review_note, created_at FROM nodes WHERE created_by = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 50", [$u['id']]);
  $mySugg = all("SELECT s.id, s.node_id, s.field, s.status, s.review_note, s.created_at, n.title FROM suggestions s LEFT JOIN nodes n ON n.id = s.node_id WHERE s.created_by = ? ORDER BY s.id DESC LIMIT 50", [$u['id']]);
  $out = ['me' => account_public($u), 'csrf' => $_SESSION['csrf'], 'local' => is_local(), 'needsAdmin' => admin_count() === 0,
    'collections' => $cols, 'votes' => $votes ?: new stdClass(), 'contributions' => $mine, 'mySuggestions' => $mySugg];
  if ($u['is_admin']) $out['queueCount'] = queue_count();
  return $out;
}
function queue_count(): int {
  return (int) col("SELECT (SELECT COUNT(*) FROM nodes WHERE status = 'pending' AND deleted_at IS NULL AND merged_into IS NULL)
    + (SELECT COUNT(*) FROM links WHERE status = 'pending' AND deleted_at IS NULL)
    + (SELECT COUNT(*) FROM resources WHERE status = 'pending' AND deleted_at IS NULL)
    + (SELECT COUNT(*) FROM suggestions WHERE status = 'pending')");
}
function file_row(string $id): ?array { return one('SELECT * FROM files WHERE id = ?', [$id]); }
function purge_bin(): void {
  $old = gmdate('c', time() - BIN_DAYS * 86400);
  foreach (all('SELECT id FROM nodes WHERE deleted_at IS NOT NULL AND deleted_at < ?', [$old]) as $n) {
    foreach (['DELETE FROM node_layers WHERE node_id = ?', 'DELETE FROM node_tags WHERE node_id = ?', 'DELETE FROM resources WHERE node_id = ?',
              'DELETE FROM votes WHERE node_id = ?', 'DELETE FROM suggestions WHERE node_id = ?', "DELETE FROM collection_items WHERE node_id = ?",
              'DELETE FROM links WHERE from_id = ? OR to_id = ?', 'DELETE FROM nodes WHERE id = ?'] as $sql) {
      q($sql, substr_count($sql, '?') === 2 ? [$n['id'], $n['id']] : [$n['id']]);
    }
  }
  q('DELETE FROM links WHERE deleted_at IS NOT NULL AND deleted_at < ?', [$old]);
  q('DELETE FROM resources WHERE deleted_at IS NOT NULL AND deleted_at < ?', [$old]);
  q('DELETE FROM tokens WHERE expires < ?', [time()]);
}

/* ---------------- Node editing helpers ---------------- */
function apply_node_fields(string $id, array $in, array $u): void {
  $map = ['title' => 160, 'short' => 40, 'summary' => 400, 'body' => 8000];
  $set = []; $args = [];
  foreach ($map as $f => $max) if (array_key_exists($f, $in)) {
    $v = clean_text($in[$f], $max);
    if ($f === 'short') { $set[] = 'short = ?'; $args[] = $v === '' ? null : $v; continue; }
    if ($f === 'title' && $v === '') fail('A title is needed.');
    $set[] = "$f = ?"; $args[] = $v;
  }
  if (array_key_exists('type', $in)) { if (!valid_type((string) $in['type'])) fail('Unknown node type.'); $set[] = 'type = ?'; $args[] = (string) $in['type']; }
  if (array_key_exists('layer', $in)) {
    if (!valid_layer((string) $in['layer']) || $in['layer'] === 'core') fail('Unknown layer.');
    $set[] = 'layer = ?'; $args[] = (string) $in['layer'];
    $set[] = 'fixed = 0'; $set[] = 'x = NULL'; $set[] = 'y = NULL';   // moves to its new ring
  }
  if (array_key_exists('collection', $in)) {
    $c = (string) $in['collection'];
    if ($c !== '' && !in_array($c, array_column(setting('collections', []), 'id'), true)) fail('Unknown collection.');
    $set[] = 'collection = ?'; $args[] = $c === '' ? null : $c;
  }
  if (array_key_exists('planet', $in)) { $set[] = 'planet = ?'; $args[] = valid_planet($in['planet']); }
  if (array_key_exists('audience', $in) && is_array($in['audience'])) { $set[] = 'audience = ?'; $args[] = jenc(array_values(array_filter($in['audience'], 'is_string'))); }
  if ($u['is_admin']) {
    if (array_key_exists('topic', $in)) { $set[] = 'topic = ?'; $args[] = clean_text($in['topic'], 60) ?: null; }
    if (array_key_exists('override', $in)) {
      $o = $in['override'];
      $set[] = 'override = ?'; $args[] = ($o === null || $o === '') ? null : max(0, min(100, (float) $o));
    }
    if (array_key_exists('lifecycle', $in)) {
      $l = (string) $in['lifecycle'];
      if ($l === 'auto') { $set[] = 'lifecycle = NULL'; $set[] = 'lifecycle_locked = 0'; }
      elseif (in_array($l, ['new', 'active', 'high', 'declining'], true)) { $set[] = 'lifecycle = ?'; $args[] = $l; $set[] = 'lifecycle_locked = 1'; }
      elseif ($l === 'archived') { $set[] = 'archived_at = COALESCE(archived_at, ?)'; $args[] = now(); }
      else fail('Unknown lifecycle state.');
      if ($l !== 'archived') $set[] = 'archived_at = NULL';
    }
  }
  if ($set) { $set[] = 'updated_at = ?'; $args[] = now(); $args[] = $id; q('UPDATE nodes SET ' . implode(', ', $set) . ' WHERE id = ?', $args); }
  if (array_key_exists('layers', $in) && is_array($in['layers'])) {
    q('DELETE FROM node_layers WHERE node_id = ?', [$id]);
    foreach ($in['layers'] as $l) if (is_string($l) && valid_layer($l) && $l !== 'core') q('INSERT OR IGNORE INTO node_layers VALUES (?, ?)', [$id, $l]);
  }
  if (array_key_exists('tags', $in) && is_array($in['tags'])) {
    q('DELETE FROM node_tags WHERE node_id = ?', [$id]);
    foreach (array_slice($in['tags'], 0, 20) as $t) { $t = clean_text($t, 40); if ($t !== '') q('INSERT OR IGNORE INTO node_tags VALUES (?, ?)', [$id, $t]); }
  }
}
function delete_node(array $u, string $id, string $mode): void {
  $before = snapshot('nodes', $id);
  if ($mode === 'reconnect') {
    $parent = col("SELECT to_id FROM links WHERE from_id = ? AND type = 'part' AND deleted_at IS NULL LIMIT 1", [$id])
           ?: col("SELECT from_id FROM links WHERE to_id = ? AND type = 'responsible' AND deleted_at IS NULL LIMIT 1", [$id]);
    if ($parent) foreach (all("SELECT id, from_id FROM links WHERE to_id = ? AND type = 'part' AND deleted_at IS NULL", [$id]) as $child) {
      q('INSERT INTO links (from_id, to_id, type, source, status, created_by, created_at) VALUES (?, ?, \'part\', \'official\', \'approved\', ?, ?)', [$child['from_id'], $parent, $u['id'], now()]);
      $lid = (string) db()->lastInsertId();
      log_change($u, 'reconnect', 'links', $lid, null, $child['from_id']);
    }
  }
  foreach (all('SELECT id FROM links WHERE (from_id = ? OR to_id = ?) AND deleted_at IS NULL', [$id, $id]) as $l) {
    $lb = snapshot('links', (string) $l['id']);
    q('UPDATE links SET deleted_at = ? WHERE id = ?', [now(), $l['id']]);
    log_change($u, 'delete', 'links', (string) $l['id'], $lb, $id);
  }
  q('UPDATE nodes SET deleted_at = ?, updated_at = ? WHERE id = ?', [now(), now(), $id]);
  log_change($u, 'delete', 'nodes', $id, $before);
}
function insert_node(array $u, array $in, bool $official): string {
  $title = clean_text($in['title'] ?? '', 160);
  if ($title === '') fail('Give the new item a title.');
  $layer = (string) ($in['layer'] ?? 'what');
  if (!valid_layer($layer) || $layer === 'core') fail('Choose a layer.');
  $type = (string) ($in['type'] ?? 'topic');
  if (!valid_type($type)) fail('Choose a type.');
  $id = new_id();
  $x = isset($in['x']) && is_numeric($in['x']) ? (float) $in['x'] : null;
  $y = isset($in['y']) && is_numeric($in['y']) ? (float) $in['y'] : null;
  q('INSERT INTO nodes (id, title, summary, body, type, layer, source, status, x, y, fixed, created_by, created_at, approved_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [$id, $title, clean_text($in['summary'] ?? '', 400), clean_text($in['body'] ?? '', 8000), $type, $layer,
     $official ? 'official' : 'community', $official ? 'approved' : 'pending', $x, $y, $x !== null ? 1 : 0, $u['id'], now(), $official ? now() : null, now()]);
  $extra = array_intersect_key($in, array_flip(['layers', 'tags', 'audience', 'collection', 'planet']));
  if ($extra) apply_node_fields($id, $extra, $u);
  log_change($u, 'create', 'nodes', $id, null);
  return $id;
}
function insert_link(array $u, string $from, string $to, string $type, string $label, bool $official): int {
  if ($from === $to) fail('Pick two different items.');
  if (!node_row($from) || !node_row($to)) fail('One of the items no longer exists.', 404);
  if (!valid_link_type($type)) fail('Unknown relationship type.');
  if (col('SELECT 1 FROM links WHERE from_id = ? AND to_id = ? AND type = ? AND deleted_at IS NULL AND status != \'rejected\'', [$from, $to, $type])) fail('That relationship already exists.');
  q('INSERT INTO links (from_id, to_id, type, label, source, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [$from, $to, $type, clean_text($label, 80), $official ? 'official' : 'community', $official ? 'approved' : 'pending', $u['id'], now()]);
  $id = (int) db()->lastInsertId();
  log_change($u, 'create', 'links', (string) $id, null, $from);
  return $id;
}
function official_mode(array $u): bool { return $u['is_admin'] && (bool) arg('official', true); }

/* =================================================================== */

$action = (string) ($_GET['action'] ?? '');
$method = $_SERVER['REQUEST_METHOD'];

try {
  if ($action === 'file' && $method === 'GET') {
    $id = (string) ($_GET['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{24}$/', $id)) fail('Not found.', 404);
    db();
    $f = file_row($id);
    $path = $f ? UPLOAD_DIR . '/' . $f['stored_name'] : '';
    if (!$f || !is_file($path) || !isset(FILE_TYPES[$f['ext']])) fail('Not found.', 404);
    $ext = $f['ext'];
    $name = preg_replace('/[^\w.\- ]+/u', '_', $f['original_name']);
    header('Content-Type: ' . FILE_TYPES[$ext][0]);
    header('Content-Length: ' . filesize($path));
    header('Content-Disposition: ' . (in_array($ext, INLINE_TYPES, true) ? 'inline' : 'attachment') . '; filename="' . $name . '"; filename*=UTF-8\'\'' . rawurlencode($f['original_name']));
    header('Cache-Control: public, max-age=3600');
    readfile($path);
    exit;
  }

  db();
  start_session();
  $u = me();

  /* ---------- Reading (GET) ---------- */
  if ($method === 'GET') {
    switch ($action) {
      case 'boot':
        respond(array_merge(graph_payload($u), me_payload($u)));
      case 'graph':
        respond(graph_payload($u));
      case 'me':
        respond(me_payload($u));
      case 'node': {
        $id = (string) ($_GET['id'] ?? '');
        $n = node_row($id);
        if (!$n) fail('Not found.', 404);
        $out = ['id' => $id];
        $names = []; foreach (all('SELECT id, name FROM accounts') as $a) $names[(int) $a['id']] = $a['name'];
        $sugg = all("SELECT id, field, value, note, created_by, created_at FROM suggestions WHERE node_id = ? AND status = 'pending' ORDER BY id", [$id]);
        $out['suggestions'] = array_map(fn($s) => ['id' => (int) $s['id'], 'field' => $s['field'], 'value' => $s['value'], 'note' => $s['note'],
          'author' => $names[(int) $s['created_by']] ?? 'Former member', 'createdAt' => $s['created_at'], 'mine' => $u && (int) $s['created_by'] === $u['id']], $sugg);
        if ($u && $u['is_admin']) {
          $out['voteDetail'] = array_map(fn($v) => ['value' => (int) $v['value'], 'reason' => $v['reason'], 'author' => (int) $v['user_id'] < 0 ? 'Simulated vote' : ($names[(int) $v['user_id']] ?? '?'), 'at' => $v['created_at']],
            all('SELECT * FROM votes WHERE node_id = ? ORDER BY created_at DESC', [$id]));
          $out['history'] = all('SELECT id, batch, at, user_name, action, tbl, undone FROM change_log WHERE node_id = ? ORDER BY id DESC LIMIT 40', [$id]);
          $out['lock'] = ($n['lock_by'] && (int) $n['lock_by'] !== $u['id'] && (int) $n['lock_at'] > time() - LOCK_SECONDS) ? ($names[(int) $n['lock_by']] ?? 'Another admin') : null;
        }
        respond($out);
      }
      case 'queue': {
        require_admin();
        $names = []; foreach (all('SELECT id, name FROM accounts') as $a) $names[(int) $a['id']] = $a['name'];
        $items = [];
        foreach (all("SELECT id, title, type, layer, created_by, created_at, votes_up, votes_down FROM nodes WHERE status = 'pending' AND deleted_at IS NULL AND merged_into IS NULL") as $r)
          $items[] = ['kind' => 'node', 'id' => $r['id'], 'node' => $r['id'], 'title' => $r['title'], 'detail' => 'New ' . $r['type'] . ' on ' . strtoupper($r['layer']), 'author' => $names[(int) $r['created_by']] ?? '?', 'at' => $r['created_at'], 'votes' => (int) $r['votes_up'] - (int) $r['votes_down']];
        foreach (all("SELECT l.*, a.title ta, b.title tb FROM links l JOIN nodes a ON a.id = l.from_id JOIN nodes b ON b.id = l.to_id WHERE l.status = 'pending' AND l.deleted_at IS NULL") as $r)
          $items[] = ['kind' => 'link', 'id' => (int) $r['id'], 'node' => $r['from_id'], 'title' => $r['ta'] . ' → ' . $r['tb'], 'detail' => 'New relationship: ' . $r['type'], 'author' => $names[(int) $r['created_by']] ?? '?', 'at' => $r['created_at']];
        foreach (all("SELECT r.*, n.title nt FROM resources r JOIN nodes n ON n.id = r.node_id WHERE r.status = 'pending' AND r.deleted_at IS NULL") as $r)
          $items[] = ['kind' => 'resource', 'id' => (int) $r['id'], 'node' => $r['node_id'], 'title' => $r['title'] ?: $r['url'], 'detail' => 'New resource on “' . $r['nt'] . '”: ' . $r['url'], 'author' => $names[(int) $r['created_by']] ?? '?', 'at' => $r['created_at']];
        foreach (all("SELECT s.*, n.title nt FROM suggestions s JOIN nodes n ON n.id = s.node_id WHERE s.status = 'pending'") as $r)
          $items[] = ['kind' => 'suggestion', 'id' => (int) $r['id'], 'node' => $r['node_id'], 'title' => $r['nt'], 'field' => $r['field'], 'value' => $r['value'], 'note' => $r['note'],
            'detail' => $r['field'] === 'flag' ? 'Flagged as outdated' : 'Suggested change to the ' . $r['field'], 'author' => $names[(int) $r['created_by']] ?? '?', 'at' => $r['created_at']];
        usort($items, fn($a, $b) => strcmp($b['at'], $a['at']));
        respond(['items' => $items]);
      }
      case 'history': {
        require_admin();
        respond(['entries' => all('SELECT c.id, c.batch, c.at, c.user_name, c.action, c.tbl, c.row_id, c.node_id, c.undone, n.title FROM change_log c LEFT JOIN nodes n ON n.id = c.node_id ORDER BY c.id DESC LIMIT 200')]);
      }
      case 'bin': {
        require_admin();
        purge_bin();
        respond(['deleted' => all('SELECT id, title, layer, deleted_at FROM nodes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC')]);
      }
      case 'users': {
        require_admin();
        respond(['users' => array_map(fn($a) => ['id' => (int) $a['id'], 'name' => $a['name'], 'email' => $a['email'] ?: $a['username'], 'isAdmin' => (bool) $a['is_admin'],
          'createdAt' => $a['created_at'], 'lastSeen' => $a['last_seen'], 'confirmed' => (bool) $a['email_confirmed']], all('SELECT * FROM accounts ORDER BY is_admin DESC, name'))]);
      }
      case 'files': {
        require_admin();
        $files = all('SELECT id, original_name, ext, size, uploaded_by, created_at FROM files ORDER BY created_at DESC');
        foreach ($files as &$f) $f['usedBy'] = all('SELECT n.id, n.title FROM resources r JOIN nodes n ON n.id = r.node_id WHERE r.file_id = ? AND r.deleted_at IS NULL AND n.deleted_at IS NULL', [$f['id']]);
        respond(['files' => $files]);
      }
      case 'setupInfo':
        respond(['needsAdmin' => admin_count() === 0, 'code' => (is_local() && admin_count() === 0) ? setup_code() : null, 'codeFile' => 'storage/setup-code.txt']);
      case 'verify': {
        $tok = (string) ($_GET['token'] ?? '');
        $row = one("SELECT * FROM tokens WHERE hash = ? AND kind IN ('signin', 'confirm') AND expires > ?", [hash('sha256', $tok), time()]);
        if (!$row) { header('Location: ./#signin=expired'); exit; }
        q('DELETE FROM tokens WHERE hash = ?', [$row['hash']]);
        q('UPDATE accounts SET email_confirmed = 1 WHERE id = ?', [$row['account_id']]);
        sign_in((int) $row['account_id']);
        header('Location: ./#signin=ok');
        exit;
      }
      case 'export': {
        $u = require_user();
        header('Content-Disposition: attachment; filename="my-connects-data.json"');
        respond(['profile' => account_public($u), 'collections' => me_payload($u)['collections'],
          'votes' => all('SELECT node_id, value, reason, created_at FROM votes WHERE user_id = ?', [$u['id']]),
          'contributions' => all('SELECT id, title, summary, body, status, created_at FROM nodes WHERE created_by = ?', [$u['id']]),
          'suggestions' => all('SELECT node_id, field, value, note, status, created_at FROM suggestions WHERE created_by = ?', [$u['id']])]);
      }
      case 'backup': {
        require_admin();
        header('Content-Disposition: attachment; filename="connects-backup-' . gmdate('Y-m-d') . '.json"');
        $out = [];
        foreach (['settings', 'layers', 'nodes', 'node_layers', 'node_tags', 'links', 'resources', 'files', 'suggestions'] as $t) $out[$t] = all("SELECT * FROM $t");
        respond($out);
      }
    }
    fail('Unknown action.', 404);
  }

  if ($method !== 'POST') fail('Unknown action.', 404);
  require_csrf();

  switch ($action) {
    /* ---------- Accounts ---------- */
    case 'signup': {
      $name = clean_text(arg('name', ''), 80);
      $email = strtolower(clean_text(arg('email', ''), 160));
      if ($name === '') fail('Please tell us your name.');
      if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('That does not look like an email address.');
      if (!arg('consent')) fail('Please agree to the privacy note to create a profile.');
      rate_limit_login();
      if (col('SELECT 1 FROM accounts WHERE email = ?', [$email])) fail('There is already a profile with this email address. Use “Sign in” instead.', 409);
      q('INSERT INTO accounts (name, email, email_confirmed, created_at, last_seen, prev_seen) VALUES (?, ?, ?, ?, ?, ?)', [$name, $email, is_local() ? 1 : 0, now(), now(), now()]);
      $id = (int) db()->lastInsertId();
      sign_in($id);
      $acc = one('SELECT * FROM accounts WHERE id = ?', [$id]);
      $mail = is_local() ? [] : send_link($acc, 'confirm');
      respond(array_merge(me_payload(me_reload()), ['mail' => $mail]));
    }
    case 'signin': {
      rate_limit_login();
      $who = clean_text(arg('email', ''), 160);
      $pw = (string) arg('password', '');
      $acc = one('SELECT * FROM accounts WHERE email = ? OR username = ?', [$who, $who]);
      if ($pw !== '') {
        if (!$acc || !$acc['password_hash'] || !password_verify($pw, $acc['password_hash'])) fail('Wrong email or password.', 401);
        if (password_needs_rehash($acc['password_hash'], PASSWORD_DEFAULT)) q('UPDATE accounts SET password_hash = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $acc['id']]);
        q('DELETE FROM login_attempts WHERE ip = ?', [$_SERVER['REMOTE_ADDR'] ?? 'unknown']);
        sign_in((int) $acc['id']);
        respond(me_payload(me_reload()));
      }
      // Magic link. We answer the same whether or not the address is known, so nobody can probe for members.
      $out = ['linkSent' => true];
      if ($acc && $acc['email']) $out = array_merge($out, send_link($acc, 'signin'));
      elseif (is_local()) $out['devNote'] = 'No profile uses this address yet.';
      respond($out);
    }
    case 'signout':
      sign_out();
      respond(me_payload(null));
    case 'resendConfirm': {
      $u = require_user();
      if ($u['email_confirmed']) respond(['ok' => true]);
      respond(send_link($u, 'confirm'));
    }
    case 'profile': {
      $u = require_user();
      $set = []; $args = [];
      if (arg('name') !== null) { $n = clean_text(arg('name'), 80); if ($n === '') fail('Your name cannot be empty.'); $set[] = 'name = ?'; $args[] = $n; }
      if (arg('role') !== null) {
        $r = (string) arg('role');
        if ($r !== '' && !col("SELECT 1 FROM nodes WHERE id = ? AND layer = 'who'", [$r])) fail('Unknown role.');
        $set[] = 'role_node_id = ?'; $args[] = $r === '' ? null : $r;
      }
      if (arg('roleOther') !== null) { $set[] = 'role_other = ?'; $args[] = clean_text(arg('roleOther'), 80) ?: null; }
      if (arg('experience') !== null) {
        $e = (string) arg('experience');
        if ($e !== '' && !in_array($e, ['beginner', 'intermediate', 'advanced', 'expert'], true)) fail('Unknown experience level.');
        $set[] = 'experience = ?'; $args[] = $e ?: null;
      }
      if (is_array(arg('prefs'))) {
        $prefs = array_merge(json_decode($u['prefs'] ?: '{}', true) ?: [], arg('prefs'));
        $p = jenc($prefs); if (strlen($p) > 20000) fail('Too much saved.');
        $set[] = 'prefs = ?'; $args[] = $p;
      }
      if ($set) { $args[] = $u['id']; q('UPDATE accounts SET ' . implode(', ', $set) . ' WHERE id = ?', $args); }
      if (is_array(arg('interests'))) {
        q('DELETE FROM user_interests WHERE user_id = ?', [$u['id']]);
        foreach (array_slice(arg('interests'), 0, 30) as $t) { $t = clean_text($t, 40); if ($t !== '') q('INSERT OR IGNORE INTO user_interests VALUES (?, ?)', [$u['id'], $t]); }
      }
      respond(me_payload(me_reload()));
    }
    case 'setPassword': {
      $u = require_user();
      $pw = (string) arg('password', '');
      if (strlen($pw) < 10) fail('Passwords need at least 10 characters.');
      if (strlen($pw) > 200) fail('That password is too long.');
      if ($u['password_hash'] && !password_verify((string) arg('current', ''), $u['password_hash'])) fail('Your current password is wrong.', 401);
      q('UPDATE accounts SET password_hash = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
      respond(['ok' => true]);
    }
    case 'claimAdmin': {
      $u = require_user();
      rate_limit_login();
      if (admin_count() > 0) fail('There is already an administrator. Ask them to make you an admin.', 409);
      if (!hash_equals(setup_code(), strtoupper(trim((string) arg('code', ''))))) fail('That code is not right. You find it in the file storage/setup-code.txt.', 403);
      q('UPDATE accounts SET is_admin = 1, email_confirmed = 1 WHERE id = ?', [$u['id']]);
      @unlink(SETUP_FILE);
      respond(me_payload(me_reload()));
    }
    case 'deleteMe': {
      $u = require_user();
      if ($u['is_admin'] && admin_count() <= 1) fail('You are the only administrator. Make someone else an admin first.');
      foreach (['DELETE FROM votes WHERE user_id = ?', 'DELETE FROM user_interests WHERE user_id = ?', 'DELETE FROM tokens WHERE account_id = ?',
                'DELETE FROM collection_items WHERE collection_id IN (SELECT id FROM collections WHERE user_id = ?)', 'DELETE FROM collections WHERE user_id = ?',
                'DELETE FROM accounts WHERE id = ?'] as $sql) q($sql, [$u['id']]);
      // Contributions stay, shown as by a "Former member"; pending ones are removed.
      q("UPDATE nodes SET deleted_at = ? WHERE created_by = ? AND status = 'pending'", [now(), $u['id']]);
      $nodesTouched = array_column(all('SELECT DISTINCT node_id FROM votes'), 'node_id');
      foreach ($nodesTouched as $nid) recalc_relevance($nid);
      sign_out();
      respond(me_payload(null));
    }

    /* ---------- Personal space ---------- */
    case 'vote': {
      $u = require_user();
      $nid = (string) arg('node', '');
      if (!node_row($nid)) fail('Not found.', 404);
      $v = (int) arg('value', 0);
      if ($v === 0) q('DELETE FROM votes WHERE user_id = ? AND node_id = ?', [$u['id'], $nid]);
      else {
        $today = (int) col('SELECT COUNT(*) FROM votes WHERE user_id = ? AND created_at >= ?', [$u['id'], gmdate('Y-m-d')]);
        if ($today >= VOTES_PER_DAY) fail('You have voted a lot today. Thank you! Try again tomorrow.', 429);
        q('INSERT INTO votes (user_id, node_id, value, reason, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, node_id) DO UPDATE SET value = excluded.value, reason = excluded.reason, created_at = excluded.created_at',
          [$u['id'], $nid, $v > 0 ? 1 : -1, clean_text(arg('reason', ''), 200), now()]);
      }
      recalc_relevance($nid);
      $n = node_row($nid);
      respond(['node' => $nid, 'relevance' => (float) $n['relevance'], 'score' => $n['override'] === null ? (float) $n['relevance'] : (float) $n['override'],
        'votes' => (int) $n['votes_up'] + (int) $n['votes_down'], 'up' => (int) $n['votes_up'], 'down' => (int) $n['votes_down'], 'lifecycle' => lifecycle($n)]);
    }
    case 'visit': {
      $nid = (string) arg('node', '');
      $seen = $_SESSION['visited'] ?? [];
      if (!isset($seen[$nid]) && node_row($nid)) {
        $_SESSION['visited'][$nid] = 1;
        q('UPDATE nodes SET visits = visits + 1, last_visit_at = ? WHERE id = ?', [now(), $nid]);
        recalc_relevance($nid);
      }
      respond(['ok' => true]);
    }
    case 'collection': {      // create, rename or delete one of my collections
      $u = require_user();
      $op = (string) arg('op', '');
      if ($op === 'create') {
        $name = clean_text(arg('name', ''), 60) ?: 'New collection';
        $max = (int) col('SELECT COALESCE(MAX(sort), 0) FROM collections WHERE user_id = ?', [$u['id']]);
        q("INSERT INTO collections (user_id, name, kind, sort) VALUES (?, ?, 'custom', ?)", [$u['id'], $name, $max + 1]);
        $cid = (int) db()->lastInsertId();
        foreach (array_slice((array) arg('items', []), 0, 200) as $i => $it) {
          if (!is_array($it)) continue;
          $kind = in_array($it['kind'] ?? '', ['node', 'url'], true) ? $it['kind'] : null;
          if (!$kind) continue;
          if ($kind === 'url' && !safe_url((string) ($it['url'] ?? ''))) continue;
          q('INSERT INTO collection_items (collection_id, kind, node_id, url, title, sort) VALUES (?, ?, ?, ?, ?, ?)', [$cid, $kind, $it['node'] ?? null, $it['url'] ?? null, clean_text($it['title'] ?? '', 120), $i]);
        }
      } else {
        $c = one('SELECT * FROM collections WHERE id = ? AND user_id = ?', [(int) arg('id', 0), $u['id']]);
        if (!$c) fail('Not found.', 404);
        if ($op === 'rename') { if ($c['kind'] !== 'custom') fail('This list cannot be renamed.'); q('UPDATE collections SET name = ? WHERE id = ?', [clean_text(arg('name', ''), 60) ?: $c['name'], $c['id']]); }
        elseif ($op === 'delete') { if ($c['kind'] !== 'custom') fail('This list cannot be deleted.'); q('DELETE FROM collection_items WHERE collection_id = ?', [$c['id']]); q('DELETE FROM collections WHERE id = ?', [$c['id']]); }
        else fail('Unknown action.');
      }
      if (is_array(arg('order'))) foreach (arg('order') as $i => $cid) q('UPDATE collections SET sort = ? WHERE id = ? AND user_id = ? AND kind = \'custom\'', [$i + 1, (int) $cid, $u['id']]);
      respond(me_payload(me_reload()));
    }
    case 'collectionOrder': {
      $u = require_user();
      foreach ((array) arg('order', []) as $i => $cid) q("UPDATE collections SET sort = ? WHERE id = ? AND user_id = ? AND kind = 'custom'", [$i + 1, (int) $cid, $u['id']]);
      respond(me_payload(me_reload()));
    }
    case 'item': {            // add, remove, move items in my collections
      $u = require_user();
      $op = (string) arg('op', '');
      $own = fn($cid) => one('SELECT * FROM collections WHERE id = ? AND user_id = ?', [(int) $cid, $u['id']]);
      if ($op === 'add') {
        $cid = arg('collection');
        if ($cid === 'pinned' || $cid === 'views') { me_payload($u); $cid = col('SELECT id FROM collections WHERE user_id = ? AND kind = ?', [$u['id'], $cid]); }
        $c = $own($cid);
        if (!$c) fail('Not found.', 404);
        $kind = (string) arg('kind', 'node');
        if ((int) col('SELECT COUNT(*) FROM collection_items WHERE collection_id = ?', [$c['id']]) >= 300) fail('This list is full.');
        $node = null; $url = null; $view = null;
        if ($kind === 'node') { $node = (string) arg('node', ''); if (!node_row($node)) fail('Not found.', 404);
          if (col('SELECT 1 FROM collection_items WHERE collection_id = ? AND node_id = ?', [$c['id'], $node])) respond(me_payload(me_reload())); }
        elseif ($kind === 'url') { $url = clean_text(arg('url', ''), 500); if (!safe_url($url)) fail('Links must start with https:// or http://'); }
        elseif ($kind === 'view') { $view = jenc(arg('view', [])); if (strlen($view) > 4000) fail('That view is too large.'); }
        else fail('Unknown item.');
        $max = (int) col('SELECT COALESCE(MAX(sort), 0) FROM collection_items WHERE collection_id = ?', [$c['id']]);
        q('INSERT INTO collection_items (collection_id, kind, node_id, url, view, title, sort) VALUES (?, ?, ?, ?, ?, ?, ?)', [$c['id'], $kind, $node, $url, $view, clean_text(arg('title', ''), 120), $max + 1]);
      } elseif ($op === 'remove') {
        q('DELETE FROM collection_items WHERE id = ? AND collection_id IN (SELECT id FROM collections WHERE user_id = ?)', [(int) arg('id', 0), $u['id']]);
      } elseif ($op === 'unpin') {
        q("DELETE FROM collection_items WHERE node_id = ? AND collection_id IN (SELECT id FROM collections WHERE user_id = ? AND kind = 'pinned')", [(string) arg('node', ''), $u['id']]);
      } elseif ($op === 'rename') {
        q('UPDATE collection_items SET title = ? WHERE id = ? AND collection_id IN (SELECT id FROM collections WHERE user_id = ?)', [clean_text(arg('title', ''), 120), (int) arg('id', 0), $u['id']]);
      } elseif ($op === 'move') {      // move into a collection at a position (also reorders)
        $item = one('SELECT i.* FROM collection_items i JOIN collections c ON c.id = i.collection_id WHERE i.id = ? AND c.user_id = ?', [(int) arg('id', 0), $u['id']]);
        $c = $own(arg('collection'));
        if (!$item || !$c) fail('Not found.', 404);
        if ($c['kind'] === 'views' && $item['kind'] !== 'view') fail('Only saved views go in this list.');
        if ($c['kind'] === 'pinned' && $item['kind'] !== 'node') fail('Only map items can be pinned.');
        $ids = array_map('intval', array_column(all('SELECT id FROM collection_items WHERE collection_id = ? AND id != ? ORDER BY sort, id', [$c['id'], $item['id']]), 'id'));
        array_splice($ids, max(0, min(count($ids), (int) arg('index', count($ids)))), 0, [(int) $item['id']]);
        q('UPDATE collection_items SET collection_id = ? WHERE id = ?', [$c['id'], $item['id']]);
        foreach ($ids as $i => $iid) q('UPDATE collection_items SET sort = ? WHERE id = ?', [$i, $iid]);
      } else fail('Unknown action.');
      respond(me_payload(me_reload()));
    }

    /* ---------- Map editing ---------- */
    case 'nodeCreate': {
      $u = require_user(); require_contributor($u);
      $official = official_mode($u);
      $in = body();
      $parent = (string) arg('parent', '');
      if (!array_key_exists('planet', $in) && $parent !== '' && ($p = node_row($parent))) $in['planet'] = ($p['type'] === 'role' && !$p['planet']) ? $p['id'] : $p['planet'];
      $id = insert_node($u, $in, $official);
      if ($parent !== '') {
        $lt = (string) arg('linkType', 'part');
        $p = node_row($parent);
        if ($p) {
          if ($lt === 'part') insert_link($u, $id, $parent, 'part', '', $official);
          else insert_link($u, $parent, $id, $lt, '', $official);
        }
      }
      respond(['id' => $id] + graph_payload($u));
    }
    case 'nodeUpdate': {
      $u = require_user(); require_contributor($u);
      $id = (string) arg('id', '');
      require_edit_node($u, $id);
      $before = snapshot('nodes', $id);
      apply_node_fields($id, (array) arg('fields', []), $u);
      log_change($u, 'edit', 'nodes', $id, $before);
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'nodeMove': {
      $u = require_user();
      foreach (array_slice((array) arg('moves', []), 0, 500) as $m) {
        if (!is_array($m) || !isset($m['id'], $m['x'], $m['y']) || !is_numeric($m['x']) || !is_numeric($m['y'])) continue;
        $n = node_row((string) $m['id']);
        if (!$n || !can_edit_node($u, $n)) continue;
        $before = snapshot('nodes', $n['id']);
        q('UPDATE nodes SET x = ?, y = ?, fixed = 1 WHERE id = ?', [round((float) $m['x'], 1), round((float) $m['y'], 1), $n['id']]);
        // Dropped on another planet: it now belongs there (x and y are then relative to that planet).
        if (array_key_exists('planet', $m) && !($n['type'] === 'role' && !$n['planet'])) q('UPDATE nodes SET planet = ? WHERE id = ?', [valid_planet($m['planet']), $n['id']]);
        log_change($u, 'move', 'nodes', $n['id'], $before);
      }
      respond(['ok' => true]);
    }
    case 'arrange': {        // let the automatic layout place these items again
      $u = require_admin();
      foreach (array_slice((array) arg('ids', []), 0, 2000) as $id) {
        $before = snapshot('nodes', (string) $id);
        if (!$before || !$before['fixed']) continue;
        q('UPDATE nodes SET x = NULL, y = NULL, fixed = 0 WHERE id = ?', [(string) $id]);
        log_change($u, 'arrange', 'nodes', (string) $id, $before);
      }
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'nodeDelete': {
      $u = require_user();
      $id = (string) arg('id', '');
      require_edit_node($u, $id);
      delete_node($u, $id, (string) arg('mode', 'delete'));
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'nodeArchive': {
      $u = require_admin();
      $id = (string) arg('id', '');
      require_edit_node($u, $id);
      $before = snapshot('nodes', $id);
      q('UPDATE nodes SET archived_at = ?, updated_at = ? WHERE id = ?', [arg('archived', true) ? now() : null, now(), $id]);
      log_change($u, arg('archived', true) ? 'archive' : 'unarchive', 'nodes', $id, $before);
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'nodeRestore': {
      $u = require_admin();
      $id = (string) arg('id', '');
      $n = node_row($id, true);
      if (!$n || !$n['deleted_at']) fail('Not in the recycle bin.', 404);
      $batch = col("SELECT batch FROM change_log WHERE tbl = 'nodes' AND row_id = ? AND action = 'delete' ORDER BY id DESC LIMIT 1", [$id]);
      $before = snapshot('nodes', $id);
      q('UPDATE nodes SET deleted_at = NULL WHERE id = ?', [$id]);
      log_change($u, 'restore', 'nodes', $id, $before);
      if ($batch) foreach (all("SELECT row_id FROM change_log WHERE batch = ? AND tbl = 'links' AND action = 'delete'", [$batch]) as $l) {
        $lb = snapshot('links', $l['row_id']);
        q('UPDATE links SET deleted_at = NULL WHERE id = ?', [$l['row_id']]);
        log_change($u, 'restore', 'links', $l['row_id'], $lb, $id);
      }
      respond(['ok' => true] + graph_payload($u));
    }
    case 'nodeDuplicate': {
      $u = require_admin();
      $n = require_edit_node($u, (string) arg('id', ''));
      $snap = snapshot('nodes', $n['id']);
      $new = insert_node($u, ['title' => $n['title'] . ' (copy)', 'layer' => $n['layer'], 'type' => $n['type'], 'summary' => $n['summary'], 'body' => $n['body'],
        'layers' => $snap['_layers'], 'tags' => $snap['_tags'], 'audience' => json_decode($n['audience'], true), 'collection' => $n['collection'], 'planet' => $n['planet'],
        'x' => $n['x'] !== null ? $n['x'] + 40 : null, 'y' => $n['y'] !== null ? $n['y'] + 40 : null], $n['source'] === 'official');
      foreach (all('SELECT * FROM resources WHERE node_id = ? AND deleted_at IS NULL', [$n['id']]) as $r) {
        q('INSERT INTO resources (node_id, kind, url, file_id, title, source, status, sort, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [$new, $r['kind'], $r['url'], $r['file_id'], $r['title'], $r['source'], $r['status'], $r['sort'], $u['id'], now()]);
      }
      respond(['id' => $new] + graph_payload($u));
    }
    case 'nodeMerge': {
      $u = require_admin();
      $from = require_edit_node($u, (string) arg('id', ''));
      $into = node_row((string) arg('into', ''));
      if (!$into || $into['id'] === $from['id']) fail('Choose another item to merge into.');
      foreach (all('SELECT id, from_id, to_id FROM links WHERE (from_id = ? OR to_id = ?) AND deleted_at IS NULL', [$from['id'], $from['id']]) as $l) {
        $lb = snapshot('links', (string) $l['id']);
        $nf = $l['from_id'] === $from['id'] ? $into['id'] : $l['from_id'];
        $nt = $l['to_id'] === $from['id'] ? $into['id'] : $l['to_id'];
        if ($nf === $nt) q('UPDATE links SET deleted_at = ? WHERE id = ?', [now(), $l['id']]);
        else q('UPDATE links SET from_id = ?, to_id = ? WHERE id = ?', [$nf, $nt, $l['id']]);
        log_change($u, 'merge', 'links', (string) $l['id'], $lb, $into['id']);
      }
      foreach (all('SELECT id FROM resources WHERE node_id = ? AND deleted_at IS NULL', [$from['id']]) as $r) {
        $rb = snapshot('resources', (string) $r['id']);
        q('UPDATE resources SET node_id = ? WHERE id = ?', [$into['id'], $r['id']]);
        log_change($u, 'merge', 'resources', (string) $r['id'], $rb, $into['id']);
      }
      q('UPDATE OR IGNORE votes SET node_id = ? WHERE node_id = ?', [$into['id'], $from['id']]);
      q('DELETE FROM votes WHERE node_id = ?', [$from['id']]);
      q('UPDATE collection_items SET node_id = ? WHERE node_id = ?', [$into['id'], $from['id']]);
      q('UPDATE suggestions SET node_id = ? WHERE node_id = ?', [$into['id'], $from['id']]);
      q('UPDATE accounts SET role_node_id = ? WHERE role_node_id = ?', [$into['id'], $from['id']]);
      $intoBefore = snapshot('nodes', $into['id']);
      foreach (all('SELECT layer_id FROM node_layers WHERE node_id = ?', [$from['id']]) as $l) if ($l['layer_id'] !== $into['layer']) q('INSERT OR IGNORE INTO node_layers VALUES (?, ?)', [$into['id'], $l['layer_id']]);
      foreach (all('SELECT tag FROM node_tags WHERE node_id = ?', [$from['id']]) as $t) q('INSERT OR IGNORE INTO node_tags VALUES (?, ?)', [$into['id'], $t['tag']]);
      $aud = array_values(array_unique(array_merge(json_decode($into['audience'], true) ?: [], json_decode($from['audience'], true) ?: [])));
      q('UPDATE nodes SET audience = ?, updated_at = ? WHERE id = ?', [jenc($aud), now(), $into['id']]);
      log_change($u, 'merge', 'nodes', $into['id'], $intoBefore);
      $fb = snapshot('nodes', $from['id']);
      q("UPDATE nodes SET merged_into = ?, status = CASE WHEN status = 'pending' THEN 'approved' ELSE status END, updated_at = ? WHERE id = ?", [$into['id'], now(), $from['id']]);
      log_change($u, 'merge', 'nodes', $from['id'], $fb, $from['id']);
      recalc_relevance($into['id']);
      respond(['id' => $into['id'], 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'lock': {
      $u = require_admin();
      $n = node_row((string) arg('id', ''));
      if (!$n) fail('Not found.', 404);
      if ($n['lock_by'] && (int) $n['lock_by'] !== $u['id'] && (int) $n['lock_at'] > time() - LOCK_SECONDS) respond(['lockedBy' => col('SELECT name FROM accounts WHERE id = ?', [$n['lock_by']])]);
      if (arg('release')) q('UPDATE nodes SET lock_by = NULL, lock_at = NULL WHERE id = ? AND lock_by = ?', [$n['id'], $u['id']]);
      else q('UPDATE nodes SET lock_by = ?, lock_at = ? WHERE id = ?', [$u['id'], time(), $n['id']]);
      respond(['ok' => true]);
    }
    case 'linkCreate': {
      $u = require_user(); require_contributor($u);
      $id = insert_link($u, (string) arg('from', ''), (string) arg('to', ''), (string) arg('type', 'related'), (string) arg('label', ''), official_mode($u));
      respond(['id' => $id] + graph_payload($u));
    }
    case 'linkUpdate': {
      $u = require_user();
      $l = one('SELECT * FROM links WHERE id = ? AND deleted_at IS NULL', [(int) arg('id', 0)]);
      if (!$l) fail('Not found.', 404);
      if (!$u['is_admin'] && !($l['source'] === 'community' && (int) $l['created_by'] === $u['id'] && $l['status'] === 'pending')) fail('Only administrators can change official relationships.', 403);
      $before = snapshot('links', (string) $l['id']);
      if (arg('type') !== null) { if (!valid_link_type((string) arg('type'))) fail('Unknown relationship type.'); q('UPDATE links SET type = ? WHERE id = ?', [(string) arg('type'), $l['id']]); }
      if (arg('label') !== null) q('UPDATE links SET label = ? WHERE id = ?', [clean_text(arg('label'), 80), $l['id']]);
      if (arg('reverse')) q('UPDATE links SET from_id = to_id, to_id = from_id WHERE id = ?', [$l['id']]);
      log_change($u, 'edit', 'links', (string) $l['id'], $before, $l['from_id']);
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'linkDelete': {
      $u = require_user();
      $l = one('SELECT * FROM links WHERE id = ? AND deleted_at IS NULL', [(int) arg('id', 0)]);
      if (!$l) fail('Not found.', 404);
      if (!$u['is_admin'] && !($l['source'] === 'community' && (int) $l['created_by'] === $u['id'] && $l['status'] === 'pending')) fail('Only administrators can delete official relationships.', 403);
      $before = snapshot('links', (string) $l['id']);
      q('UPDATE links SET deleted_at = ? WHERE id = ?', [now(), $l['id']]);
      log_change($u, 'delete', 'links', (string) $l['id'], $before, $l['from_id']);
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'resourceAdd': {
      $u = require_user(); require_contributor($u);
      $n = node_row((string) arg('node', ''));
      if (!$n) fail('Not found.', 404);
      $kind = (string) arg('kind', 'url');
      $fileId = null; $url = clean_text(arg('url', ''), 500);
      if ($kind === 'file') {
        if (!$u['is_admin']) fail('Only administrators can attach uploaded documents.', 403);
        $fileId = (string) arg('file', '');
        $f = file_row($fileId);
        if (!$f) fail('That document no longer exists.', 404);
        $url = 'api.php?action=file&id=' . $fileId;
      } elseif (!safe_url($url) || strpos($url, 'api.php') === 0) fail('Links must start with https:// or http://');
      $official = official_mode($u) && $u['is_admin'];
      $title = clean_text(arg('title', ''), 120);
      $max = (int) col('SELECT COALESCE(MAX(sort), 0) FROM resources WHERE node_id = ?', [$n['id']]);
      q('INSERT INTO resources (node_id, kind, url, file_id, title, source, status, sort, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$n['id'], $kind === 'file' ? 'file' : 'url', $url, $fileId, $title, $official ? 'official' : 'community', $official ? 'approved' : 'pending', $max + 1, $u['id'], now()]);
      $rid = (string) db()->lastInsertId();
      log_change($u, 'create', 'resources', $rid, null, $n['id']);
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'resourceDelete': {
      $u = require_user();
      $r = one('SELECT * FROM resources WHERE id = ? AND deleted_at IS NULL', [(int) arg('id', 0)]);
      if (!$r) fail('Not found.', 404);
      if (!$u['is_admin'] && !($r['source'] === 'community' && (int) $r['created_by'] === $u['id'] && $r['status'] === 'pending')) fail('Only administrators can remove official resources.', 403);
      $before = snapshot('resources', (string) $r['id']);
      q('UPDATE resources SET deleted_at = ? WHERE id = ?', [now(), $r['id']]);
      log_change($u, 'delete', 'resources', (string) $r['id'], $before, $r['node_id']);
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }
    case 'suggest': {
      $u = require_user(); require_contributor($u);
      $n = node_row((string) arg('node', ''));
      if (!$n) fail('Not found.', 404);
      $field = (string) arg('field', 'body');
      if (!in_array($field, ['title', 'summary', 'body', 'other', 'flag'], true)) fail('Unknown field.');
      $value = clean_text(arg('value', ''), 8000); $note = clean_text(arg('note', ''), 400);
      if ($field !== 'flag' && $value === '' && $note === '') fail('Write your suggestion first.');
      q('INSERT INTO suggestions (node_id, field, value, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)', [$n['id'], $field, $value, $note, $u['id'], now()]);
      $sid = (string) db()->lastInsertId();
      log_change($u, 'suggest', 'suggestions', $sid, null, $n['id']);
      respond(['ok' => true] + graph_payload($u));
    }
    case 'suggestionWithdraw': {
      $u = require_user();
      q("DELETE FROM suggestions WHERE id = ? AND created_by = ? AND status = 'pending'", [(int) arg('id', 0), $u['id']]);
      respond(['ok' => true] + graph_payload($u));
    }

    /* ---------- Review queue ---------- */
    case 'review': {
      $u = require_admin();
      $kind = (string) arg('kind', ''); $id = (string) arg('id', ''); $decision = (string) arg('decision', '');
      $note = clean_text(arg('note', ''), 400);
      if ($kind === 'node') {
        $n = node_row($id);
        if (!$n) fail('Not found.', 404);
        $before = snapshot('nodes', $id);
        if ($decision === 'promote') {
          if (is_array(arg('fields'))) apply_node_fields($id, arg('fields'), $u);
          q("UPDATE nodes SET source = 'official', status = 'approved', approved_at = ?, updated_at = ? WHERE id = ?", [now(), now(), $id]);
          // Relationships between official items that came with it become official too.
          q("UPDATE links SET source = 'official', status = 'approved' WHERE status = 'pending' AND created_by = ? AND (from_id = ? OR to_id = ?)", [$n['created_by'], $id, $id]);
        } elseif ($decision === 'keep') q("UPDATE nodes SET status = 'approved', approved_at = ? WHERE id = ?", [now(), $id]);
        elseif ($decision === 'reject') q("UPDATE nodes SET status = 'rejected', review_note = ?, archived_at = ? WHERE id = ?", [$note, now(), $id]);
        else fail('Unknown decision.');
        log_change($u, 'review-' . $decision, 'nodes', $id, $before);
      } elseif ($kind === 'link' || $kind === 'resource') {
        $tbl = $kind === 'link' ? 'links' : 'resources';
        $before = snapshot($tbl, $id);
        if (!$before) fail('Not found.', 404);
        if ($decision === 'promote') q("UPDATE $tbl SET source = 'official', status = 'approved' WHERE id = ?", [$id]);
        elseif ($decision === 'keep') q("UPDATE $tbl SET status = 'approved' WHERE id = ?", [$id]);
        elseif ($decision === 'reject') q("UPDATE $tbl SET status = 'rejected'" . ($kind === 'link' ? ', review_note = ?' : '') . " WHERE id = ?", $kind === 'link' ? [$note, $id] : [$id]);
        else fail('Unknown decision.');
        log_change($u, 'review-' . $decision, $tbl, $id, $before, $kind === 'link' ? $before['from_id'] : $before['node_id']);
      } elseif ($kind === 'suggestion') {
        $s = one("SELECT * FROM suggestions WHERE id = ? AND status = 'pending'", [(int) $id]);
        if (!$s) fail('Not found.', 404);
        $sb = snapshot('suggestions', $id);
        if ($decision === 'accept') {
          $nb = snapshot('nodes', $s['node_id']);
          if ($s['field'] === 'flag') q('UPDATE nodes SET archived_at = ?, updated_at = ? WHERE id = ?', [now(), now(), $s['node_id']]);
          elseif (in_array($s['field'], ['title', 'summary', 'body'], true)) apply_node_fields($s['node_id'], [$s['field'] => arg('value', $s['value'])], $u);
          log_change($u, 'accept-suggestion', 'nodes', $s['node_id'], $nb);
          q("UPDATE suggestions SET status = 'accepted', resolved_at = ? WHERE id = ?", [now(), $id]);
        } elseif ($decision === 'reject') q("UPDATE suggestions SET status = 'rejected', review_note = ?, resolved_at = ? WHERE id = ?", [$note, now(), $id]);
        else fail('Unknown decision.');
        log_change($u, 'review-' . $decision, 'suggestions', $id, $sb, $s['node_id']);
      } else fail('Unknown item.');
      respond(['ok' => true, 'queueCount' => queue_count()] + graph_payload($u));
    }
    case 'undo': {
      $u = require_user();
      $entry = one('SELECT * FROM change_log WHERE id = ?', [(int) arg('id', 0)]);
      if (!$entry) fail('Nothing to undo.', 404);
      if (!$u['is_admin'] && (int) $entry['user_id'] !== $u['id']) fail('You can only undo your own changes.', 403);
      $rows = all('SELECT * FROM change_log WHERE batch = ? AND undone = 0 ORDER BY id DESC', [$entry['batch']]);
      if (!$rows) fail('That change was already undone.');
      db()->beginTransaction();
      foreach ($rows as $r) {
        if (!$u['is_admin'] && $r['tbl'] === 'nodes' && ($n = node_row($r['row_id'], true)) && $n['source'] === 'official') { db()->rollBack(); fail('This change has been reviewed in the meantime and cannot be undone.', 409); }
        $cur = snapshot($r['tbl'], $r['row_id']);
        restore_row($r['tbl'], $r['row_id'], $r['before'] === null ? null : json_decode($r['before'], true));
        q('UPDATE change_log SET undone = 1 WHERE id = ?', [$r['id']]);
        log_change($u, 'undo', $r['tbl'], $r['row_id'], $cur, $r['node_id']);
      }
      db()->commit();
      respond(['ok' => true, 'log' => (int) col('SELECT MAX(id) FROM change_log')] + graph_payload($u));
    }

    /* ---------- Administration ---------- */
    case 'upload': {
      $u = require_admin();
      $f = $_FILES['file'] ?? null;
      if (!$f || !is_array($f) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $code = $f['error'] ?? UPLOAD_ERR_NO_FILE;
        fail(in_array($code, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'That file is larger than the server allows.' : 'The upload did not arrive. Try again.');
      }
      if ($f['size'] > MAX_UPLOAD) fail('Files can be at most ' . (MAX_UPLOAD / 1024 / 1024) . ' MB.');
      $original = basename((string) $f['name']);
      $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION));
      if (!isset(FILE_TYPES[$ext])) fail('This file type is not allowed. Allowed: ' . implode(', ', array_keys(FILE_TYPES)) . '.');
      $detected = detect_type($f['tmp_name']);
      if (!in_array($detected, FILE_TYPES[$ext][1], true)) fail("The file's contents don't match its .{$ext} extension.");
      $id = bin2hex(random_bytes(12));
      $stored = $id . '.' . $ext;
      if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . '/' . $stored)) fail('Could not store the file. Check that the storage folder is writable.', 500);
      @chmod(UPLOAD_DIR . '/' . $stored, 0640);
      q('INSERT INTO files (id, original_name, stored_name, ext, size, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [$id, utf8_cut($original, 200), $stored, $ext, (int) $f['size'], $u['name'], now()]);
      respond(['file' => ['id' => $id, 'original_name' => $original, 'ext' => $ext, 'size' => (int) $f['size']]]);
    }
    case 'deleteFile': {
      require_admin();
      $f = file_row((string) arg('id', ''));
      if (!$f) fail('File not found.', 404);
      @unlink(UPLOAD_DIR . '/' . $f['stored_name']);
      q('DELETE FROM files WHERE id = ?', [$f['id']]);
      q('UPDATE resources SET deleted_at = ? WHERE file_id = ? AND deleted_at IS NULL', [now(), $f['id']]);
      respond(['ok' => true]);
    }
    case 'userAdmin': {
      $u = require_admin();
      $id = (int) arg('id', 0);
      $make = (bool) arg('admin', false);
      if (!$make && $id === $u['id'] && admin_count() <= 1) fail('There must be at least one administrator.');
      q('UPDATE accounts SET is_admin = ?, email_confirmed = CASE WHEN ? = 1 THEN 1 ELSE email_confirmed END WHERE id = ?', [$make ? 1 : 0, $make ? 1 : 0, $id]);
      respond(['ok' => true]);
    }
    case 'userDelete': {
      $u = require_admin();
      $id = (int) arg('id', 0);
      if ($id === $u['id']) fail('Use “Delete my profile” in your own profile instead.');
      foreach (['DELETE FROM votes WHERE user_id = ?', 'DELETE FROM user_interests WHERE user_id = ?', 'DELETE FROM tokens WHERE account_id = ?',
                'DELETE FROM collection_items WHERE collection_id IN (SELECT id FROM collections WHERE user_id = ?)', 'DELETE FROM collections WHERE user_id = ?',
                'DELETE FROM accounts WHERE id = ?'] as $sql) q($sql, [$id]);
      respond(['ok' => true]);
    }
    case 'settings': {
      $u = require_admin();
      $key = (string) arg('key', '');
      $val = arg('value');
      if (!in_array($key, ['types', 'linkTypes', 'interests', 'collections', 'bot', 'texts', 'paths', 'groups'], true)) fail('Unknown setting.');
      if (strlen(jenc($val)) > 200000) fail('Too large.');
      if ($key === 'interests') $val = array_values(array_unique(array_filter(array_map(fn($t) => clean_text($t, 40), (array) $val))));
      elseif (in_array($key, ['types', 'linkTypes', 'collections'], true)) {
        $clean = [];
        foreach ((array) $val as $it) {
          if (!is_array($it)) continue;
          $id = preg_replace('/[^a-z0-9-]+/', '-', strtolower((string) ($it['id'] ?? ''))) ?: preg_replace('/[^a-z0-9-]+/', '-', strtolower(clean_text($it['label'] ?? 'item', 30)));
          $row = ['id' => trim($id, '-') ?: new_id('t'), 'label' => clean_text($it['label'] ?? $id, 60) ?: $id];
          if ($key === 'types') $row['icon'] = preg_replace('/[^a-z]/', '', (string) ($it['icon'] ?? 'topic')) ?: 'topic';
          if ($key === 'linkTypes') { $row['directed'] = !empty($it['directed']); $row['style'] = in_array($it['style'] ?? '', ['solid', 'double', 'arrow', 'thin'], true) ? $it['style'] : 'solid'; }
          if ($key === 'collections') { $row['color'] = preg_match('/^#[0-9a-f]{6}$/i', (string) ($it['color'] ?? '')) ? $it['color'] : '#9aa7bd';
            $row['url'] = safe_url((string) ($it['url'] ?? '')) ? $it['url'] : ''; $row['quickLink'] = !empty($it['quickLink']); }
          $clean[] = $row;
        }
        if ($key === 'types' && !in_array('role', array_column($clean, 'id'), true)) fail('The “role” type is needed for the WHO layer and cannot be removed.');
        if (!$clean) fail('Keep at least one entry.');
        $val = $clean;
      } elseif ($key === 'texts') $val = array_map(fn($t) => clean_text($t, 400), (array) $val);
      elseif ($key === 'groups') {
        $clean = [];
        foreach (array_slice((array) $val, 0, 12) as $g) {
          if (!is_array($g)) continue;
          $label = clean_text($g['label'] ?? '', 60); if ($label === '') continue;
          $id = trim(preg_replace('/[^a-z0-9-]+/', '-', strtolower((string) ($g['id'] ?? $label))), '-') ?: new_id('g');
          $clean[] = ['id' => $id, 'label' => $label, 'color' => preg_match('/^#[0-9a-f]{6}$/i', (string) ($g['color'] ?? '')) ? $g['color'] : '#9aa7bd',
            'members' => array_values(array_unique(array_filter(array_map(fn($m) => clean_text($m, 40), (array) ($g['members'] ?? [])))))];
        }
        $val = $clean;
      }
      elseif ($key === 'paths') {
        $clean = [];
        foreach (array_slice((array) $val, 0, 50) as $p) {
          if (!is_array($p)) continue;
          $stops = [];
          foreach (array_slice((array) ($p['stops'] ?? []), 0, 60) as $st) if (is_array($st) && !empty($st['node'])) $stops[] = ['node' => clean_text($st['node'], 40), 'text' => clean_text($st['text'] ?? '', 1200)];
          $title = clean_text($p['title'] ?? '', 120);
          if ($title === '') continue;
          $id = trim(preg_replace('/[^a-z0-9-]+/', '-', strtolower((string) ($p['id'] ?? $title))), '-') ?: new_id('p');
          $clean[] = ['id' => $id, 'title' => $title, 'summary' => clean_text($p['summary'] ?? '', 300), 'stops' => $stops];
        }
        $val = $clean;
      }
      elseif ($key === 'bot') {
        if (!is_array($val) || empty($val['steps'][$val['start'] ?? ''])) fail('The guide needs a first question.');
        array_walk_recursive($val, function (&$v, $k) { if (is_string($v)) $v = clean_text($v, 400); });
      }
      $before = ['_settings' => setting($key)];
      set_setting($key, $val);
      q('INSERT INTO change_log (batch, at, user_id, user_name, action, tbl, row_id, before, after) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [batch_id(), now(), $u['id'], $u['name'], 'settings', 'settings', $key, jenc($before), jenc(['_settings' => $val])]);
      respond(['ok' => true] + graph_payload($u));
    }
    case 'layerSave': {
      $u = require_admin();
      $id = preg_replace('/[^a-z0-9-]+/', '-', strtolower((string) arg('id', ''))) ?: preg_replace('/[^a-z0-9-]+/', '-', strtolower(clean_text(arg('name', ''), 20)));
      $id = trim($id, '-');
      if ($id === '' || $id === 'core') fail('Give the layer a name.');
      $name = clean_text(arg('name', ''), 20); if ($name === '') fail('Give the layer a name.');
      $ring = max(1, min(6, (int) arg('ring', 3)));
      $color = preg_match('/^#[0-9a-f]{6}$/i', (string) arg('color', '')) ? (string) arg('color') : '#9aa7bd';
      $sort = (int) arg('sort', (int) col('SELECT COALESCE(MAX(sort), 0) + 1 FROM layers'));
      q('INSERT INTO layers (id, name, ring, color, sort, description) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, ring = excluded.ring, color = excluded.color, sort = excluded.sort, description = excluded.description',
        [$id, $name, $ring, $color, $sort, clean_text(arg('description', ''), 200)]);
      q('UPDATE nodes SET x = NULL, y = NULL, fixed = 0 WHERE layer = ? AND fixed = 1 AND ? = 1', [$id, arg('resetPositions') ? 1 : 0]);
      respond(['ok' => true] + graph_payload($u));
    }
    case 'layerDelete': {
      $u = require_admin();
      $id = (string) arg('id', '');
      if (col('SELECT COUNT(*) FROM nodes WHERE layer = ? AND deleted_at IS NULL AND merged_into IS NULL', [$id])) fail('Move or delete the items on this layer first.');
      if ((int) col('SELECT COUNT(*) FROM layers') <= 1) fail('Keep at least one layer.');
      q('DELETE FROM layers WHERE id = ?', [$id]);
      q('DELETE FROM node_layers WHERE layer_id = ?', [$id]);
      respond(['ok' => true] + graph_payload($u));
    }
    case 'resetLayout': {
      $u = require_admin();
      q('UPDATE nodes SET x = NULL, y = NULL, fixed = 0');
      respond(['ok' => true] + graph_payload($u));
    }
  }
  fail('Unknown action.', 404);
} catch (Throwable $e) {
  if (db()->inTransaction()) db()->rollBack();
  error_log('[connects] ' . $e->getMessage() . ' @' . $e->getLine());
  fail('Something went wrong on the server.' . (is_local() ? ' (' . $e->getMessage() . ' on line ' . $e->getLine() . ')' : ''), 500);
}

function me_reload(): ?array {
  $uid = (int) ($_SESSION['uid'] ?? 0);
  if (!$uid) return null;
  $a = one('SELECT * FROM accounts WHERE id = ?', [$uid]);
  if ($a) { $a['id'] = (int) $a['id']; $a['is_admin'] = (int) $a['is_admin']; }
  return $a ?: null;
}
function detect_type(string $path): string {
  if (class_exists('finfo')) { $type = (new finfo(FILEINFO_MIME_TYPE))->file($path); if ($type) return $type; }
  $head = (string) file_get_contents($path, false, null, 0, 8192);
  if (strncmp($head, '%PDF-', 5) === 0) return 'application/pdf';
  if (strncmp($head, "\x89PNG\r\n\x1a\n", 8) === 0) return 'image/png';
  if (strncmp($head, "\xFF\xD8\xFF", 3) === 0) return 'image/jpeg';
  if (strncmp($head, 'RIFF', 4) === 0 && substr($head, 8, 4) === 'WEBP') return 'image/webp';
  if (strncmp($head, "PK\x03\x04", 4) === 0) return 'application/zip';
  if (strncmp($head, "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1", 8) === 0) return 'application/x-ole-storage';
  if ($head !== '' && strpos($head, "\0") === false) return 'text/plain';
  return 'application/octet-stream';
}
