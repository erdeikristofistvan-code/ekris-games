<?php
/**
 * Puzzle – szerveroldali API (PHP 7.4+, adatbázis nélkül).
 * A képek, zenék és a háttérbeállítások a ./data mappában tárolódnak.
 *
 *   GET  api.php?action=list           -> képek, zenék, beállítások
 *   POST api.php?action=upload_image   -> image (fájl), thumb (fájl), name
 *   POST api.php?action=upload_track   -> track (fájl), name
 *   POST api.php?action=upload_bg      -> image (fájl)
 *   POST api.php?action=delete         -> type=image|track, id
 *   POST api.php?action=settings       -> JSON törzs: {"cfg":{...}}
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const MAX_IMAGES = 300;   // védelem a tárhely megtelése ellen (belépés nélküli feltöltésnél)
const MAX_TRACKS = 100;

$DATA   = __DIR__ . '/data';
$IMAGES = $DATA . '/images';
$MUSIC  = $DATA . '/music';
$INDEX  = $DATA . '/index.json';
$SETTINGS_FILE = $DATA . '/settings.json';

function fail(int $code, string $msg): void {
    http_response_code($code);
    echo json_encode(['error' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}
function ok(array $data = []): void {
    echo json_encode($data + ['ok' => true], JSON_UNESCAPED_UNICODE);
    exit;
}

/* ---------- mappák előkészítése ---------- */
foreach ([$DATA, $IMAGES, $MUSIC] as $d) {
    if (!is_dir($d)) { @mkdir($d, 0755, true); }
}
if (!is_dir($DATA) || !is_writable($DATA)) {
    fail(500, 'A "data" mappa nem hozható létre vagy nem írható. Állíts be írási jogot rá (pl. 755 vagy 775).');
}
// feltöltött fájl semmiképp se futhasson le és a mappa tartalma ne legyen listázható
$ht = $DATA . '/.htaccess';
if (!file_exists($ht)) {
    @file_put_contents($ht,
        "Options -Indexes\n" .
        "<FilesMatch \"(?i)\\.(php[0-9]?|phtml|phar|pl|py|cgi|sh)$\">\n" .
        "  <IfModule mod_authz_core.c>\n    Require all denied\n  </IfModule>\n" .
        "  <IfModule !mod_authz_core.c>\n    Order allow,deny\n    Deny from all\n  </IfModule>\n" .
        "</FilesMatch>\n");
}

/* ---------- segédfüggvények ---------- */
function new_id(): string { return bin2hex(random_bytes(8)); }

function clean_name(?string $s, string $fallback): string {
    $s = trim(strip_tags((string)$s));
    $s = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '';
    $s = function_exists('mb_substr') ? mb_substr($s, 0, 80) : substr($s, 0, 80);
    return $s !== '' ? $s : $fallback;
}

/** index.json beolvasása/módosítása zárolással (egyszerre több feltöltés se rontsa el). */
function index_update(callable $fn) {
    global $INDEX;
    $fh = @fopen($INDEX, 'c+');
    if (!$fh) { fail(500, 'Az index fájl nem nyitható meg.'); }
    flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh);
    $idx = json_decode($raw ?: '', true);
    if (!is_array($idx)) { $idx = []; }
    $idx['images'] = isset($idx['images']) && is_array($idx['images']) ? $idx['images'] : [];
    $idx['tracks'] = isset($idx['tracks']) && is_array($idx['tracks']) ? $idx['tracks'] : [];
    $res = $fn($idx);
    ftruncate($fh, 0); rewind($fh);
    fwrite($fh, json_encode($idx, JSON_UNESCAPED_UNICODE));
    fflush($fh); flock($fh, LOCK_UN); fclose($fh);
    return $res;
}
function index_read(): array {
    global $INDEX;
    $idx = is_file($INDEX) ? json_decode((string)@file_get_contents($INDEX), true) : [];
    if (!is_array($idx)) { $idx = []; }
    return [
        'images' => isset($idx['images']) && is_array($idx['images']) ? $idx['images'] : [],
        'tracks' => isset($idx['tracks']) && is_array($idx['tracks']) ? $idx['tracks'] : [],
    ];
}

function upload_error_message(int $err): string {
    switch ($err) {
        case UPLOAD_ERR_INI_SIZE:
        case UPLOAD_ERR_FORM_SIZE:
            return 'A fájl nagyobb, mint amit a szerver enged (upload_max_filesize = ' . ini_get('upload_max_filesize') .
                   ', post_max_size = ' . ini_get('post_max_size') . ').';
        case UPLOAD_ERR_PARTIAL:  return 'A feltöltés megszakadt, próbáld újra.';
        case UPLOAD_ERR_NO_FILE:  return 'Nem érkezett fájl.';
        default:                  return 'A feltöltés nem sikerült (hibakód: ' . $err . ').';
    }
}
function get_upload(string $field): array {
    if (!isset($_FILES[$field])) { fail(400, 'Hiányzik a fájl (' . $field . '). Lehet, hogy túl nagy a feltöltés (post_max_size = ' . ini_get('post_max_size') . ').'); }
    $f = $_FILES[$field];
    if (!is_array($f['error']) && $f['error'] !== UPLOAD_ERR_OK) { fail(400, upload_error_message((int)$f['error'])); }
    if (!is_uploaded_file($f['tmp_name'])) { fail(400, 'Érvénytelen feltöltés.'); }
    return $f;
}

/** Kép ellenőrzése: csak valódi JPEG/PNG/WebP/GIF fogadható el; a kiterjesztést mi adjuk. */
function check_image(array $f): string {
    $info = @getimagesize($f['tmp_name']);
    if (!$info) { fail(400, 'A fájl nem kép.'); }
    $map = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_GIF => 'gif'];
    if (defined('IMAGETYPE_WEBP')) { $map[IMAGETYPE_WEBP] = 'webp'; }
    if (!isset($map[$info[2]])) { fail(400, 'Csak JPEG, PNG, WebP vagy GIF kép tölthető fel.'); }
    if ($info[0] > 10000 || $info[1] > 10000) { fail(400, 'A kép túl nagy méretű.'); }
    return $map[$info[2]];
}

/** Hangfájl ellenőrzése, a kiterjesztést a felismert típusból (vagy engedélyezett listából) vesszük. */
function check_audio(array $f): string {
    $mimeMap = [
        'audio/mpeg' => 'mp3', 'audio/mp3' => 'mp3',
        'audio/ogg' => 'ogg', 'application/ogg' => 'ogg', 'audio/opus' => 'ogg',
        'audio/wav' => 'wav', 'audio/x-wav' => 'wav', 'audio/wave' => 'wav', 'audio/vnd.wave' => 'wav',
        'audio/mp4' => 'm4a', 'audio/x-m4a' => 'm4a', 'video/mp4' => 'm4a',
        'audio/aac' => 'aac', 'audio/x-aac' => 'aac',
        'audio/flac' => 'flac', 'audio/x-flac' => 'flac',
        'audio/webm' => 'webm', 'video/webm' => 'webm',
    ];
    $allowedExt = ['mp3', 'ogg', 'wav', 'm4a', 'aac', 'flac', 'webm'];
    $mime = '';
    if (function_exists('finfo_open')) {
        $fi = finfo_open(FILEINFO_MIME_TYPE);
        if ($fi) { $mime = (string)finfo_file($fi, $f['tmp_name']); finfo_close($fi); }
    }
    if (isset($mimeMap[$mime])) { return $mimeMap[$mime]; }
    $ext = strtolower(pathinfo((string)($f['name'] ?? ''), PATHINFO_EXTENSION));
    // egyes mp3-fájlokat a szerver általános típusnak ismer fel; ilyenkor a (engedélyezett) kiterjesztés dönt
    if (in_array($ext, $allowedExt, true) && !preg_match('~^(text/|application/x-(httpd|php)|application/x-sh)~', $mime)) {
        return $ext;
    }
    fail(400, 'Csak hangfájl (mp3, ogg, wav, m4a, aac, flac, webm) tölthető fel.');
}

function safe_unlink(string $dir, ?string $file): void {
    if (!$file) { return; }
    $p = $dir . '/' . basename($file);
    if (is_file($p)) { @unlink($p); }
}

/* ---------- beállítások ---------- */
function settings_read(): array {
    global $SETTINGS_FILE;
    $s = is_file($SETTINGS_FILE) ? json_decode((string)@file_get_contents($SETTINGS_FILE), true) : [];
    return is_array($s) ? $s : [];
}
function settings_write(array $s): void {
    global $SETTINGS_FILE;
    file_put_contents($SETTINGS_FILE, json_encode($s, JSON_UNESCAPED_UNICODE), LOCK_EX);
}
function sanitize_cfg(array $c): array {
    $color = fn($v, $d) => (is_string($v) && preg_match('/^#[0-9a-fA-F]{6}$/', $v)) ? $v : $d;
    $num   = fn($v, $lo, $hi, $d) => is_numeric($v) ? (int)max($lo, min($hi, (float)$v)) : $d;
    $pick  = fn($v, $list, $d) => (is_string($v) && in_array($v, $list, true)) ? $v : $d;
    return [
        'type'   => $pick($c['type']  ?? null, ['solid', 'linear', 'radial', 'pattern', 'image'], 'linear'),
        'c1'     => $color($c['c1']   ?? null, '#2b5876'),
        'c2'     => $color($c['c2']   ?? null, '#4e4376'),
        'angle'  => $num($c['angle']  ?? null, 0, 360, 135),
        'pat'    => $pick($c['pat']   ?? null, ['dots', 'grid', 'stripes', 'checker'], 'dots'),
        'size'   => $num($c['size']   ?? null, 10, 150, 40),
        'fit'    => $pick($c['fit']   ?? null, ['cover', 'contain', 'repeat'], 'cover'),
        'blur'   => $num($c['blur']   ?? null, 0, 20, 0),
        'bright' => $num($c['bright'] ?? null, 30, 150, 100),
        'board'  => $color($c['board'] ?? null, '#ffffff'),
        'boardA' => $num($c['boardA'] ?? null, 0, 100, 25),
        'ghost'  => $num($c['ghost']  ?? null, 0, 60, 15),
    ];
}
function bg_url(array $s): ?string {
    global $DATA;
    if (empty($s['bgFile'])) { return null; }
    $f = basename((string)$s['bgFile']);
    $p = $DATA . '/' . $f;
    return is_file($p) ? 'data/' . rawurlencode($f) . '?v=' . filemtime($p) : null;
}

/* ---------- útvonalak ---------- */
$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($action === 'list') {
    $idx = index_read();
    $images = array_map(fn($r) => [
        'id'    => $r['id'],
        'name'  => $r['name'],
        'url'   => 'data/images/' . rawurlencode($r['file']),
        'thumb' => 'data/images/' . rawurlencode($r['thumb'] ?? $r['file']),
    ], $idx['images']);
    $tracks = array_map(fn($r) => [
        'id'   => $r['id'],
        'name' => $r['name'],
        'url'  => 'data/music/' . rawurlencode($r['file']),
    ], $idx['tracks']);
    $s = settings_read();
    ok(['images' => $images, 'tracks' => $tracks,
        'settings' => ['cfg' => isset($s['cfg']) && is_array($s['cfg']) ? sanitize_cfg($s['cfg']) : null, 'bg' => bg_url($s)]]);
}

if ($method !== 'POST') { fail(405, 'Ismeretlen kérés.'); }

if ($action === 'upload_image') {
    $img = get_upload('image');
    $ext = check_image($img);
    $thumb = isset($_FILES['thumb']) ? get_upload('thumb') : null;
    $text = $thumb ? check_image($thumb) : null;
    $id = new_id();
    $name = clean_name($_POST['name'] ?? '', 'Kép');
    $result = index_update(function (array &$idx) use ($img, $ext, $thumb, $text, $id, $name) {
        global $IMAGES;
        if (count($idx['images']) >= MAX_IMAGES) { fail(409, 'A képtár megtelt (legfeljebb ' . MAX_IMAGES . ' kép). Törölj néhányat.'); }
        $file = $id . '.' . $ext;
        if (!move_uploaded_file($img['tmp_name'], $IMAGES . '/' . $file)) { fail(500, 'A kép mentése nem sikerült.'); }
        $tfile = null;
        if ($thumb) {
            $tfile = $id . '_t.' . $text;
            if (!move_uploaded_file($thumb['tmp_name'], $IMAGES . '/' . $tfile)) { $tfile = null; }
        }
        $rec = ['id' => $id, 'name' => $name, 'file' => $file, 'thumb' => $tfile, 'added' => time()];
        $idx['images'][] = $rec;
        return $rec;
    });
    ok(['image' => [
        'id' => $result['id'], 'name' => $result['name'],
        'url' => 'data/images/' . rawurlencode($result['file']),
        'thumb' => 'data/images/' . rawurlencode($result['thumb'] ?? $result['file']),
    ]]);
}

if ($action === 'upload_track') {
    $f = get_upload('track');
    $ext = check_audio($f);
    $id = new_id();
    $name = clean_name($_POST['name'] ?? '', 'Zene');
    $result = index_update(function (array &$idx) use ($f, $ext, $id, $name) {
        global $MUSIC;
        if (count($idx['tracks']) >= MAX_TRACKS) { fail(409, 'A zenetár megtelt (legfeljebb ' . MAX_TRACKS . ' szám). Törölj néhányat.'); }
        $file = $id . '.' . $ext;
        if (!move_uploaded_file($f['tmp_name'], $MUSIC . '/' . $file)) { fail(500, 'A zene mentése nem sikerült.'); }
        $rec = ['id' => $id, 'name' => $name, 'file' => $file, 'added' => time()];
        $idx['tracks'][] = $rec;
        return $rec;
    });
    ok(['track' => ['id' => $result['id'], 'name' => $result['name'], 'url' => 'data/music/' . rawurlencode($result['file'])]]);
}

if ($action === 'upload_bg') {
    $f = get_upload('image');
    $ext = check_image($f);
    $s = settings_read();
    $file = 'bg_' . new_id() . '.' . $ext;
    if (!move_uploaded_file($f['tmp_name'], $DATA . '/' . $file)) { fail(500, 'A háttérkép mentése nem sikerült.'); }
    safe_unlink($DATA, $s['bgFile'] ?? null);
    $s['bgFile'] = $file;
    settings_write($s);
    ok(['bg' => bg_url($s)]);
}

if ($action === 'delete') {
    $type = $_POST['type'] ?? '';
    $id = (string)($_POST['id'] ?? '');
    if (($type !== 'image' && $type !== 'track') || !preg_match('/^[0-9a-f]{16}$/', $id)) { fail(400, 'Hibás kérés.'); }
    $found = index_update(function (array &$idx) use ($type, $id) {
        global $IMAGES, $MUSIC;
        $key = $type === 'image' ? 'images' : 'tracks';
        foreach ($idx[$key] as $i => $r) {
            if (($r['id'] ?? '') === $id) {
                $dir = $type === 'image' ? $IMAGES : $MUSIC;
                safe_unlink($dir, $r['file'] ?? null);
                safe_unlink($dir, $r['thumb'] ?? null);
                array_splice($idx[$key], $i, 1);
                return true;
            }
        }
        return false;
    });
    if (!$found) { fail(404, 'Nincs ilyen elem.'); }
    ok();
}

if ($action === 'settings') {
    $body = json_decode((string)file_get_contents('php://input'), true);
    if (!is_array($body) || !isset($body['cfg']) || !is_array($body['cfg'])) { fail(400, 'Hibás beállítások.'); }
    $s = settings_read();
    $s['cfg'] = sanitize_cfg($body['cfg']);
    settings_write($s);
    ok();
}

fail(404, 'Ismeretlen művelet.');
