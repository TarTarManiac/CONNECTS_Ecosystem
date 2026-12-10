<?php
/* =====================================================================
   CONNECTS knowledge platform: API
   ---------------------------------------------------------------------
   One PHP file, SQLite storage, no dependencies. Needs PHP 7.4+ with
   the pdo_sqlite and fileinfo extensions (standard on most hosts).

   Public:   GET  ?action=content        published content (JSON)
             GET  ?action=file&id=...     download an uploaded document
   Admin:    everything else requires a logged-in admin and a CSRF token.
   ===================================================================== */

declare(strict_types=1);

const STORAGE_DIR   = __DIR__ . '/storage';
const DB_FILE       = STORAGE_DIR . '/connects.sqlite';
const UPLOAD_DIR    = STORAGE_DIR . '/uploads';
const SEED_FILE     = STORAGE_DIR . '/seed-content.json';
const SETUP_FILE    = STORAGE_DIR . '/setup-code.txt';   // one-time code for creating the first admin
const MAX_CONTENT   = 3 * 1024 * 1024;   // 3 MB of JSON is a very large map
const MAX_UPLOAD    = 25 * 1024 * 1024;  // also check upload_max_filesize in php.ini
const KEEP_VERSIONS = 50;
const LOGIN_WINDOW  = 900;               // seconds
const LOGIN_MAX     = 8;                 // failed attempts per IP per window

/* Allowed document types: extension => [served mime type, accepted detected types] */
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

/* ------------------------------------------------------------------ */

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

function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;
  if (!is_dir(UPLOAD_DIR) && !@mkdir(UPLOAD_DIR, 0750, true)) fail('The storage folder is not writable by the web server.', 500);
  if (!is_writable(STORAGE_DIR)) fail('The storage folder is not writable by the web server.', 500);
  $pdo = new PDO('sqlite:' . DB_FILE, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  $pdo->exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  $pdo->exec('CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS content_versions (
      id INTEGER PRIMARY KEY, json TEXT NOT NULL, author TEXT, note TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY, original_name TEXT NOT NULL, stored_name TEXT NOT NULL, ext TEXT NOT NULL,
      size INTEGER NOT NULL, uploaded_by TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT NOT NULL, at INTEGER NOT NULL);');
  return $pdo;
}
function now(): string { return gmdate('c'); }

function start_session(): void {
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
  session_name('connects_admin');
  session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
  session_start();
  if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
  // Sessions expire after 8 hours of inactivity.
  if (!empty($_SESSION['user']) && time() - ($_SESSION['seen'] ?? 0) > 8 * 3600) { $_SESSION = ['csrf' => bin2hex(random_bytes(32))]; }
  $_SESSION['seen'] = time();
}
function current_user(): ?array { return $_SESSION['user'] ?? null; }
function require_admin(): array {
  $u = current_user();
  if (!$u) fail('Please log in.', 401);
  // The account may have been deleted by another admin.
  $row = db()->prepare('SELECT id, username FROM users WHERE id = ?');
  $row->execute([$u['id']]);
  if (!$row->fetch()) { $_SESSION = []; fail('Please log in.', 401); }
  return $u;
}
function require_csrf(): void {
  $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
  if (!is_string($sent) || !hash_equals($_SESSION['csrf'] ?? '', $sent)) fail('Your session expired. Reload the page and try again.', 403);
}
function body(): array {
  $raw = file_get_contents('php://input');
  if (strlen($raw) > MAX_CONTENT + 1024) fail('Request too large.', 413);
  $data = json_decode($raw ?: '{}', true);
  return is_array($data) ? $data : [];
}
function user_count(): int { return (int) db()->query('SELECT COUNT(*) FROM users')->fetchColumn(); }

/* The first admin can only be created with the code in storage/setup-code.txt,
   so a stranger who finds a fresh install first cannot claim it. */
function setup_code(): string {
  if (!is_file(SETUP_FILE)) {
    file_put_contents(SETUP_FILE, strtoupper(substr(bin2hex(random_bytes(8)), 0, 10)) . "\n");
    @chmod(SETUP_FILE, 0640);
  }
  return trim((string) file_get_contents(SETUP_FILE));
}

function validate_credentials(string $username, string $password): void {
  if (!preg_match('/^[A-Za-z0-9._@-]{3,60}$/', $username)) fail('Usernames are 3 to 60 characters: letters, numbers and . _ @ -');
  if (strlen($password) < 10) fail('Passwords need at least 10 characters.');
  if (strlen($password) > 200) fail('That password is too long.');
}

/* ---------- Content ---------- */
function published_content(): string {
  $row = db()->query('SELECT json FROM content_versions ORDER BY id DESC LIMIT 1')->fetchColumn();
  if ($row) return $row;
  return is_file(SEED_FILE) ? (string) file_get_contents(SEED_FILE) : '{}';
}

function safe_link($value): bool {
  if ($value === null || $value === '') return true;
  if (!is_string($value)) return false;
  return (bool) preg_match('~^(https?://|mailto:|api\.php\?action=file&id=[a-f0-9]+$|/|#)~i', trim($value));
}
function check_links($node, string $where): void {
  if (!is_array($node)) return;
  foreach ($node as $key => $value) {
    if (in_array($key, ['link', 'url'], true) && !safe_link($value)) {
      fail("“{$value}” is not a valid web address ({$where}). Links must start with https:// or http://.");
    }
    if (is_array($value)) check_links($value, $where);
  }
}
function validate_content(array $c): void {
  foreach (['ACTORS', 'MAPS', 'CATEGORIES', 'BOT'] as $key) if (!isset($c[$key]) || !is_array($c[$key])) fail("Content is missing “{$key}”.");
  if (!count($c['ACTORS'])) fail('Add at least one role.');
  foreach ($c['ACTORS'] as $actor) {
    if (empty($actor['id']) || empty($actor['label'])) fail('Every role needs a name.');
    if (empty($c['MAPS'][$actor['id']]['title'])) fail("The role “{$actor['label']}” has no mind map.");
  }
  if (empty($c['BOT']['steps']) || empty($c['BOT']['steps'][$c['BOT']['start'] ?? ''])) fail('The chatbot needs a first question.');
  check_links($c, 'check your links');
}

/* ---------- Files ---------- */
function file_row(string $id): ?array {
  $q = db()->prepare('SELECT * FROM files WHERE id = ?');
  $q->execute([$id]);
  return $q->fetch() ?: null;
}

/* =================================================================== */

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

try {
  /* ---------- Public endpoints (no session) ---------- */
  if ($action === 'content' && $method === 'GET') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-cache');
    echo published_content();
    exit;
  }

  if ($action === 'file' && $method === 'GET') {
    $id = (string) ($_GET['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{24}$/', $id)) fail('Not found.', 404);
    $f = file_row($id);
    $path = $f ? UPLOAD_DIR . '/' . $f['stored_name'] : '';
    if (!$f || !is_file($path)) fail('Not found.', 404);
    $ext = $f['ext'];
    $name = preg_replace('/[^\w.\- ]+/u', '_', $f['original_name']);
    header('Content-Type: ' . FILE_TYPES[$ext][0]);
    header('Content-Length: ' . filesize($path));
    header('Content-Disposition: ' . (in_array($ext, INLINE_TYPES, true) ? 'inline' : 'attachment') . '; filename="' . $name . '"; filename*=UTF-8\'\'' . rawurlencode($f['original_name']));
    header('Cache-Control: public, max-age=3600');
    readfile($path);
    exit;
  }

  /* ---------- Admin endpoints ---------- */
  start_session();

  if ($action === 'status' && $method === 'GET') {
    $setup = user_count() === 0;
    if ($setup) setup_code();   // make sure the code file exists
    respond(['setupNeeded' => $setup, 'user' => current_user(), 'csrf' => $_SESSION['csrf']]);
  }

  if ($method !== 'POST' && !in_array($action, ['versions', 'files', 'users', 'draft'], true)) fail('Unknown action.', 404);
  if ($method === 'POST') require_csrf();

  switch ($action) {
    case 'setup': {
      $in = body();
      if (user_count() > 0) fail('Setup has already been done. Log in instead.', 409);
      if (!hash_equals(setup_code(), strtoupper(trim((string) ($in['code'] ?? ''))))) fail('That setup code is not right. You find it in the file storage/setup-code.txt on the server.', 403);
      $username = trim((string) ($in['username'] ?? ''));
      $password = (string) ($in['password'] ?? '');
      validate_credentials($username, $password);
      $pdo = db();
      $pdo->beginTransaction();
      if (user_count() > 0) { $pdo->rollBack(); fail('Setup has already been done. Log in instead.', 409); }
      $pdo->prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
          ->execute([$username, password_hash($password, PASSWORD_DEFAULT), now()]);
      $id = (int) $pdo->lastInsertId();
      $pdo->commit();
      @unlink(SETUP_FILE);
      session_regenerate_id(true);
      $_SESSION['user'] = ['id' => $id, 'username' => $username];
      respond(['user' => $_SESSION['user'], 'csrf' => $_SESSION['csrf']]);
    }

    case 'login': {
      $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
      $pdo = db();
      $pdo->prepare('DELETE FROM login_attempts WHERE at < ?')->execute([time() - LOGIN_WINDOW]);
      $q = $pdo->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ?');
      $q->execute([$ip]);
      if ((int) $q->fetchColumn() >= LOGIN_MAX) fail('Too many attempts. Wait 15 minutes and try again.', 429);
      $in = body();
      $q = $pdo->prepare('SELECT id, username, password_hash FROM users WHERE username = ?');
      $q->execute([trim((string) ($in['username'] ?? ''))]);
      $u = $q->fetch();
      if (!$u || !password_verify((string) ($in['password'] ?? ''), $u['password_hash'])) {
        $pdo->prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)')->execute([$ip, time()]);
        fail('Wrong username or password.', 401);
      }
      if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash((string) $in['password'], PASSWORD_DEFAULT), $u['id']]);
      }
      $pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
      session_regenerate_id(true);
      $_SESSION['user'] = ['id' => (int) $u['id'], 'username' => $u['username']];
      respond(['user' => $_SESSION['user'], 'csrf' => $_SESSION['csrf']]);
    }

    case 'logout': {
      $_SESSION = [];
      session_destroy();
      respond(['ok' => true]);
    }
  }

  /* Everything below needs a logged-in admin. */
  $user = require_admin();

  switch ($action) {
    case 'draft':        // the editable copy is simply the published content
      header('Cache-Control: no-store');
      header('Content-Type: application/json; charset=utf-8');
      echo published_content();
      exit;

    case 'save': {
      $raw = file_get_contents('php://input');
      if (strlen($raw) > MAX_CONTENT + 1024) fail('The content is too large to save.', 413);
      $in = json_decode($raw, true);
      if (!is_array($in) || !is_array($in['content'] ?? null)) fail('Nothing to save.');
      validate_content($in['content']);
      $json = json_encode($in['content'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
      $pdo = db();
      $pdo->prepare('INSERT INTO content_versions (json, author, note, created_at) VALUES (?, ?, ?, ?)')
          ->execute([$json, $user['username'], mb_substr((string) ($in['note'] ?? ''), 0, 200), now()]);
      $pdo->exec('DELETE FROM content_versions WHERE id NOT IN (SELECT id FROM content_versions ORDER BY id DESC LIMIT ' . KEEP_VERSIONS . ')');
      respond(['ok' => true, 'version' => (int) $pdo->lastInsertId()]);
    }

    case 'versions':
      respond(['versions' => db()->query('SELECT id, author, note, created_at FROM content_versions ORDER BY id DESC')->fetchAll()]);

    case 'restore': {
      $id = (int) (body()['id'] ?? 0);
      $q = db()->prepare('SELECT json, created_at FROM content_versions WHERE id = ?');
      $q->execute([$id]);
      $row = $q->fetch();
      if (!$row) fail('That version no longer exists.', 404);
      db()->prepare('INSERT INTO content_versions (json, author, note, created_at) VALUES (?, ?, ?, ?)')
          ->execute([$row['json'], $user['username'], 'Restored version from ' . $row['created_at'], now()]);
      respond(['ok' => true]);
    }

    case 'files':
      respond(['files' => db()->query('SELECT id, original_name, ext, size, uploaded_by, created_at FROM files ORDER BY created_at DESC')->fetchAll()]);

    case 'upload': {
      $f = $_FILES['file'] ?? null;
      if (!$f || !is_array($f) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $code = $f['error'] ?? UPLOAD_ERR_NO_FILE;
        fail(in_array($code, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'That file is larger than the server allows.' : 'The upload did not arrive. Try again.');
      }
      if ($f['size'] > MAX_UPLOAD) fail('Files can be at most ' . (MAX_UPLOAD / 1024 / 1024) . ' MB.');
      $original = basename((string) $f['name']);
      $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION));
      if (!isset(FILE_TYPES[$ext])) fail('This file type is not allowed. Allowed: ' . implode(', ', array_keys(FILE_TYPES)) . '.');
      $detected = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) ?: 'application/octet-stream';
      if (!in_array($detected, FILE_TYPES[$ext][1], true)) fail("The file's contents don't match its .{$ext} extension.");
      $id = bin2hex(random_bytes(12));
      $stored = $id . '.' . $ext;
      if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . '/' . $stored)) fail('Could not store the file. Check that the storage folder is writable.', 500);
      @chmod(UPLOAD_DIR . '/' . $stored, 0640);
      db()->prepare('INSERT INTO files (id, original_name, stored_name, ext, size, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          ->execute([$id, mb_substr($original, 0, 200), $stored, $ext, (int) $f['size'], $user['username'], now()]);
      respond(['file' => ['id' => $id, 'original_name' => $original, 'ext' => $ext, 'size' => (int) $f['size']]]);
    }

    case 'deleteFile': {
      $id = (string) (body()['id'] ?? '');
      $f = file_row($id);
      if (!$f) fail('File not found.', 404);
      @unlink(UPLOAD_DIR . '/' . $f['stored_name']);
      db()->prepare('DELETE FROM files WHERE id = ?')->execute([$id]);
      respond(['ok' => true]);
    }

    case 'users':
      respond(['users' => db()->query('SELECT id, username, created_at FROM users ORDER BY username')->fetchAll()]);

    case 'addUser': {
      $in = body();
      $username = trim((string) ($in['username'] ?? ''));
      $password = (string) ($in['password'] ?? '');
      validate_credentials($username, $password);
      try {
        db()->prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
            ->execute([$username, password_hash($password, PASSWORD_DEFAULT), now()]);
      } catch (PDOException $e) { fail('That username is already taken.', 409); }
      respond(['ok' => true]);
    }

    case 'deleteUser': {
      $id = (int) (body()['id'] ?? 0);
      if ($id === (int) $user['id']) fail("You can't delete your own account.");
      if (user_count() <= 1) fail('There must be at least one admin.');
      db()->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
      respond(['ok' => true]);
    }

    case 'changePassword': {
      $in = body();
      $q = db()->prepare('SELECT password_hash FROM users WHERE id = ?');
      $q->execute([$user['id']]);
      if (!password_verify((string) ($in['current'] ?? ''), (string) $q->fetchColumn())) fail('Your current password is wrong.', 401);
      $new = (string) ($in['password'] ?? '');
      validate_credentials($user['username'], $new);
      db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $user['id']]);
      session_regenerate_id(true);
      respond(['ok' => true]);
    }
  }

  fail('Unknown action.', 404);
} catch (Throwable $e) {
  error_log('[connects] ' . $e->getMessage());
  fail('Something went wrong on the server.', 500);
}
