<?php
/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

declare(strict_types=1);

require_once __DIR__ . '/diskviewer_owner.php';

final class DiskViewerEndpoint
{

    private const CFG_FILE           = '/boot/config/plugins/diskviewer/diskviewer.cfg';
    private const DISKS_INI          = '/var/local/emhttp/disks.ini';

    private const DEVS_INI           = '/var/local/emhttp/devs.ini';
    private const VAR_INI            = '/var/local/emhttp/var.ini';
    private const POOLS_DIR          = '/boot/config/pools';

    private const SMART_ONE_FILE     = '/boot/config/smart-one.cfg';
    private const SMART_ALL_FILE     = '/boot/config/smart-all.cfg';
    private const SMART_STATE_DIR    = '/var/local/emhttp/smart';
    private const MONITOR_INI        = '/var/local/emhttp/monitor.ini';

    private static bool $toolMode = false;
    private static bool $power = false;
    private static bool $activityLive = false;
    private static bool $light = false;
    private static int $lsblkTtl = 10;

    private const CACHE_DIR          = '/tmp/diskviewer_cache';
    private const HEADER_CACHE_FILE  = '/tmp/diskviewer_cache/header.json';
    private const HEADER_CACHE_TTL   = 30;

    private const SPEED_MIN_GAP         = 0.5;
    private const SPEED_MAX_GAP         = 300;
    private const NO_SPEED              = ['bps' => 0, 'dir' => '', 'read' => 0, 'write' => 0];
    private const CMD_CACHE_FILE        = '/tmp/diskviewer_cache/cmd_cache.json';
    private const POOL_STATUS_TTL       = 30;

    private const SMART_ATTRS_CACHE     = '/tmp/diskviewer_cache/smart_attrs.json';
    private const SMART_ATTRS_FLASH     = '/boot/config/plugins/diskviewer/smart_attrs.json';
    private const SMART_ATTRS_TTL       = 3600;
    private const SMART_MISS_TTL        = 900;
    private const SMART_ATTRS_VER       = 4;
    private const SMART_OLD_AFTER       = 86400;
    private const SCRUB_CACHE           = '/tmp/diskviewer_cache/scrub_status.json';
    private const ACTIVITY_SNAP_FILE    = '/tmp/diskviewer_cache/activity_snap.json';
    private const SCRUB_TTL             = 3600;
    private const SCRUB_SCHED_CACHE     = '/tmp/diskviewer_cache/scrub_sched.json';
    private const SCRUB_SCHED_TTL       = 600;
    private const SMART_TYPES           = ['ata', 'nvme', 'sat', 'scsi', '3ware', 'aacraid', 'areca', 'hpt', 'cciss', 'marvell', 'megaraid',
                                           'usbcypress', 'usbjmicron', 'usbprolific', 'usbsunplus', 'sntasmedia', 'sntjmicron', 'sntrealtek'];

    private static array $iniCache = [];

    private static function cachedIniRead(string $path, bool $sections = false): array
    {
        $key = $path . ($sections ? '|s' : '|f');
        if (array_key_exists($key, self::$iniCache)) {
            return self::$iniCache[$key];
        }
        if (!is_file($path)) {
            return self::$iniCache[$key] = [];
        }
        $data = @parse_ini_file($path, $sections);
        return self::$iniCache[$key] = (is_array($data) ? $data : []);
    }

    public static function param(array $src, string $key, string $default = ''): string
    {
        $v = $src[$key] ?? $default;
        return is_string($v) ? $v : '';
    }

    public static function json($data, int $flags = 0): string
    {
        return (string)json_encode($data, $flags | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR);
    }

    public static function validateCsrf(): bool
    {
        $expected = self::currentCsrf();
        $sent     = self::param($_POST, 'dv_csrf');
        return ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && $expected !== '' && $sent !== '' && hash_equals($expected, $sent);
    }

    private static function atomicWrite(string $path, string $data): bool
    {
        $dir = dirname($path);
        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) return false;
        $tmp = $path . '.' . getmypid() . '.tmp';
        if (@file_put_contents($tmp, $data) === false) {
            @unlink($tmp);
            return false;
        }
        @chmod($tmp, 0644);
        if (!@rename($tmp, $path)) {
            @unlink($tmp);
            return false;
        }
        return true;
    }

    private static function bin(string $name): string
    {
        foreach (['/usr/local/sbin/', '/usr/sbin/', '/sbin/', '/usr/local/bin/', '/usr/bin/', '/bin/'] as $dir) {
            if (is_executable($dir . $name)) return $dir . $name;
        }
        return $name;
    }

    private static function shell(string $cmd, int $failMask = -1): string
    {
        $lines = [];
        $rc    = 1;
        @exec($cmd, $lines, $rc);
        return ($rc & $failMask) === 0 ? implode("\n", $lines) : '';
    }

    private static function cmdCached(int $ttl, string $cmd): string
    {
        static $cache = null;
        if ($cache === null) {
            $cache = json_decode((string)@file_get_contents(self::CMD_CACHE_FILE), true);
            if (!is_array($cache)) $cache = [];
        }
        $now = time();
        $e   = $cache[$cmd] ?? null;
        if (is_array($e) && isset($e[0], $e[1]) && is_string($e[1])) {
            $age = $now - (int)$e[0];
            if (self::$light || ($age >= 0 && $age < ($e[1] === '' ? min($ttl, 60) : $ttl))) return $e[1];
        }
        if (self::$light) return '';

        $out = self::shell($cmd);
        foreach ($cache as $k => $v) {
            if (!is_array($v) || $now - (int)($v[0] ?? 0) > 86400) unset($cache[$k]);
        }
        $cache[$cmd] = [$now, $out];
        self::atomicWrite(self::CMD_CACHE_FILE, self::json($cache));
        return $out;
    }

    public static function currentCsrf(): string
    {
        $var = @parse_ini_file(self::VAR_INI, false, INI_SCANNER_RAW);
        if (is_array($var) && !empty($var['csrf_token'])) {
            return trim((string)$var['csrf_token'], "\"' ");
        }
        $raw = @file_get_contents(self::VAR_INI);
        if (is_string($raw) && preg_match('/^csrf_token\s*=\s*"?([0-9A-Za-z]+)"?\s*$/m', $raw, $m)) {
            return $m[1];
        }
        return '';
    }

    private static function display(): array
    {
        $def = self::cachedIniRead('/usr/local/emhttp/plugins/dynamix/default.cfg', true);
        $cfg = self::cachedIniRead('/boot/config/plugins/dynamix/dynamix.cfg', true);
        return array_replace((array)($def['display'] ?? []), (array)($cfg['display'] ?? []));
    }

    public static function themeClass(string $prefix): string
    {
        $theme = DiskViewerOwner::theme();
        return $prefix . '-theme-' . $theme . (($theme === 'white' || $theme === 'azure') ? ' ' . $prefix . '-light' : '');
    }

    public static function nativeTempThresholds(): array
    {
        $d = self::display();
        return ['warning' => (int)($d['hot'] ?? 0), 'critical' => (int)($d['max'] ?? 0)];
    }

    public static function nativeTempUnit(): string
    {
        return strtoupper((string)(self::display()['unit'] ?? 'C')) === 'F' ? 'F' : 'C';
    }

    private static function fmtTemp(int $c): string
    {
        return self::nativeTempUnit() === 'F' ? ((int)round($c * 9 / 5 + 32)) . '°F' : $c . '°C';
    }

    public static function nativeShowPower(): bool
    {
        return (string)(self::display()['power'] ?? '') === '1';
    }

    public static function nvmePower(string $device): float
    {
        $dev = preg_replace('@^/dev/@', '', trim($device));
        if ($dev === '' || strpos($dev, 'nvme') !== 0 || !preg_match('/^[a-z0-9]+$/', $dev)) return 0.0;

        $devArg = escapeshellarg('/dev/' . $dev);
        $state = trim(self::cmdCached(10, self::bin('nvme') . ' get-feature ' . $devArg . ' -f2 2>/dev/null | ' . self::bin('grep') . ' -Pom1 '
            . escapeshellarg('value:.+\K.$')));
        if (!preg_match('/^[0-9a-fA-F]$/', $state)) return 0.0;

        $w = trim(self::cmdCached(3600, self::bin('smartctl') . ' -c ' . $devArg . ' 2>/dev/null | ' . self::bin('grep') . ' -Pom1 '
            . escapeshellarg('^ *' . $state . ' [+-] +\K[^W]+')));
        return is_numeric($w) ? (float)$w : 0.0;
    }

    private static function diskActivity(bool $live): array
    {
        $now   = microtime(true) * 1000.0;
        $snap  = json_decode((string)@file_get_contents(self::ACTIVITY_SNAP_FILE), true);
        $valid = is_array($snap) && isset($snap['t']) && is_array($snap['d'] ?? null) && is_array($snap['u'] ?? null);
        $dt    = $valid ? $now - (float)$snap['t'] : -1.0;
        $fresh = $dt >= 0 && $dt <= self::SPEED_MAX_GAP * 1000;

        if ($fresh && (!$live || $dt < self::SPEED_MIN_GAP * 1000)) return $snap['u'];

        $cur = [];
        foreach (@file('/proc/diskstats', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $f = preg_split('/\s+/', trim($line));
            if (count($f) < 13 || self::parentDiskName($f[2]) !== $f[2]) continue;
            $cur[$f[2]] = (float)$f[12];
        }
        $out = [];
        if ($fresh) {
            foreach ($cur as $dev => $ticks) {
                if (!isset($snap['d'][$dev])) continue;
                $out[$dev] = min(100.0, max(0.0, ($ticks - (float)$snap['d'][$dev]) / $dt * 100.0));
            }
        }
        self::atomicWrite(self::ACTIVITY_SNAP_FILE, self::json(['t' => $now, 'd' => $cur, 'u' => $out]));
        return $out;
    }

    public static function arrayRaidProfile(int $parityCount): string
    {
        switch ($parityCount) {
            case 1:  return 'RAID 4';
            case 2:  return 'RAID 6';
            case 3:  return 'RAID 7';
            default: return '';
        }
    }

    public static function poolRaidProfile(string $pool, string $fs, string $mountpoint = ''): string
    {
        static $cache = [];
        $key = strtolower($pool) . '|' . strtolower($fs) . '|' . $mountpoint;
        if (isset($cache[$key])) return $cache[$key];

        $result = '';
        $fs     = strtolower(trim($fs));
        $mount  = ($mountpoint !== '') ? $mountpoint : '/mnt/' . $pool;
        if (!is_dir($mount)) return $cache[$key] = '';

        if ($fs === 'btrfs') {

            $out = self::cmdCached(300, self::bin('btrfs') . ' filesystem df ' . escapeshellarg($mount) . ' 2>/dev/null');
            if (preg_match('/^Data,\s*([A-Z0-9]+):/mi', $out, $m)) {
                $profile = strtoupper($m[1]);
                if ($profile !== 'SINGLE') {

                    if (preg_match('/^RAID(\d+)$/', $profile, $rm)) {
                        $result = 'RAID ' . $rm[1];
                    } else {
                        $result = $profile;
                    }
                }
            }
        } elseif ($fs === 'zfs') {

            $out = self::zpoolStatus(self::zpoolName($pool, $mountpoint));
            if (preg_match('/^\s+(mirror|raidz[0-9]?)/mi', $out, $m)) {
                $vdev = strtolower($m[1]);
                if ($vdev === 'mirror') {
                    $result = 'Mirror';
                } elseif (preg_match('/^raidz([0-9]?)$/', $vdev, $rm)) {

                    $result = 'RAIDZ' . ($rm[1] !== '' ? $rm[1] : '1');
                }
            }
        }

        return $cache[$key] = $result;
    }

    public static function cacheTargetPools(): array
    {
        static $cache = null;
        if ($cache !== null) return $cache;

        $targets = [];
        $shareDir = '/boot/config/shares';
        if (!is_dir($shareDir)) {
            return $cache = [];
        }
        foreach (glob($shareDir . '/*.cfg') as $file) {
            $cfg = self::cachedIniRead($file, false);

            $use  = strtolower(trim((string)($cfg['shareUseCache']  ?? 'no'), " \"'"));
            $pool = strtolower(trim((string)($cfg['shareCachePool'] ?? ''),   " \"'"));
            if ($pool === '' || $use === 'no') continue;
            if (in_array($use, ['yes', 'prefer', 'only'], true)) {
                $targets[$pool] = true;
            }
        }
        return $cache = array_keys($targets);
    }

    private static function nvmeTempLimits(string $dev): array
    {
        if (!preg_match('/^nvme[0-9a-z]+$/', $dev)) return [0, 0];
        $out = self::cmdCached(86400, self::bin('nvme') . ' id-ctrl ' . escapeshellarg('/dev/' . $dev) . ' 2>/dev/null | ' . self::bin('grep') . ' -Pom2 '
            . escapeshellarg('^[wc]ctemp +: \K\d+'));
        $k = preg_split('/\R/', trim($out));
        return count($k) >= 2 ? [(int)$k[0] - 273, (int)$k[1] - 273] : [0, 0];
    }

    private static function smartOne(array $d): array
    {
        $id  = (string)($d['id'] ?? '');
        $own = ($id !== '') ? (self::cachedIniRead(self::SMART_ONE_FILE, true)[$id] ?? []) : [];
        return is_array($own) ? $own + $d : $d;
    }

    public static function diskTempThresholds(array $d): array
    {
        $d    = self::smartOne($d);
        $disp = self::display();
        $nvme = ((string)($d['transport'] ?? '') === 'nvme') ? self::nvmeTempLimits((string)($d['device'] ?? '')) : [0, 0];
        $ssd  = (string)($d['rotational'] ?? '1') === '0';
        $set  = static fn($v): bool => is_numeric($v) && $v >= 0;

        $limit = static function (string $own, int $ctrl, string $ssdKey, string $key) use ($d, $disp, $ssd, $set): array {
            if ($set($d[$own] ?? null)) return [(int)$d[$own], 'set on this disk'];
            if ($ctrl > 0) return [$ctrl, "from the drive's controller"];
            if ($ssd && $set($disp[$ssdKey] ?? null)) return [(int)$disp[$ssdKey], 'Unraid default for SSDs'];
            return [(int)($disp[$key] ?? 0), 'Unraid default'];
        };
        $line = static fn(string $on, string $off, array $l): array => [$l[0] > 0 ? $on : $off, self::fmtTemp($l[0]), $l[1]];
        $hot  = $limit('hotTemp', $nvme[0], 'hotssd', 'hot');
        $max  = $limit('maxTemp', $nvme[1], 'maxssd', 'max');
        return ['warning' => $hot[0], 'critical' => $max[0], 'lines' => [
            $line('Warning above {temp} · {source}', 'Warning off · {source}', $hot),
            $line('Critical above {temp} · {source}', 'Critical off · {source}', $max),
        ]];
    }

    private static function tempSeverity(string $temp, int $hot, int $max): string
    {
        if (!is_numeric($temp)) return 'ok';
        $t   = (float)$temp;
        $top = self::display()['top'] ?? 120;
        $top = is_numeric($top) ? (float)$top : 120.0;
        if ($t < 0 || ($max > 0 && $t > $max && $t <= $top)) return 'critical';
        return ($hot > 0 && $t > $hot && $t <= $top) ? 'warning' : 'ok';
    }

    private static function zpoolName(string $pool, string $mountpoint): string
    {
        if ($mountpoint === '') return $pool;
        $list = self::cmdCached(300, self::bin('zfs') . ' list -H -o name,mountpoint 2>/dev/null');
        foreach (preg_split('/\R/', $list) as $line) {
            $parts = preg_split('/\t+/', $line);
            if (count($parts) >= 2 && $parts[1] === $mountpoint) return explode('/', $parts[0])[0];
        }
        return $pool;
    }

    private static function zpoolStatus(string $zpool): string
    {
        return self::cmdCached(self::POOL_STATUS_TTL, self::bin('zpool') . ' status -P ' . escapeshellarg($zpool) . ' 2>/dev/null');
    }

    private static function siCount(string $v): int
    {
        $mult = ['K' => 1e3, 'M' => 1e6, 'G' => 1e9, 'T' => 1e12];
        return (int)round((float)$v * ($mult[strtoupper(substr($v, -1))] ?? 1));
    }

    public static function poolDeviceErrors(string $pool, string $fs, string $mountpoint = ''): array
    {
        static $cache = [];
        $key = $pool . '|' . $fs . '|' . $mountpoint;
        if (isset($cache[$key])) return $cache[$key];

        $errors = [];
        $mount  = ($mountpoint !== '') ? $mountpoint : '/mnt/' . $pool;
        if (!is_dir($mount)) return $cache[$key] = $errors;

        if ($fs === 'btrfs') {
            $out = self::cmdCached(self::POOL_STATUS_TTL, self::bin('btrfs') . ' device stats ' . escapeshellarg($mount) . ' 2>/dev/null');
            foreach (preg_split('/\R/', $out) as $line) {
                if (!preg_match('/^\[(\S+)\]\.\w+_errs\s+(\d+)/', $line, $m)) continue;
                $dev = self::parentDiskName(basename($m[1]));
                if ($dev !== '') $errors[$dev] = ($errors[$dev] ?? 0) + (int)$m[2];
            }
        } elseif ($fs === 'zfs') {
            $zpool    = self::zpoolName($pool, $mountpoint);
            $inConfig = false;
            foreach (preg_split('/\R/', self::zpoolStatus($zpool)) as $line) {
                if (preg_match('/^\s*NAME\s+STATE\s+READ\s+WRITE\s+CKSUM/', $line)) {
                    $inConfig = true;
                    continue;
                }
                if (!$inConfig) continue;
                if (strncmp($line, 'errors:', 7) === 0) break;
                if (!preg_match('#^\s+(/dev/\S+)\s+[A-Z]+\s+([\d.]+[A-Z]?)\s+([\d.]+[A-Z]?)\s+([\d.]+[A-Z]?)#', $line, $m)) continue;
                $path = strncmp($m[1], '/dev/disk/', 10) === 0 ? (string)realpath($m[1]) : $m[1];
                if (strncmp($path, '/dev/', 5) !== 0) continue;
                $dev = self::parentDiskName(basename($path));
                $errors[$dev] = ($errors[$dev] ?? 0) + self::siCount($m[2]) + self::siCount($m[3]) + self::siCount($m[4]);
            }
        }

        return $cache[$key] = $errors;
    }

    public static function scrubStatus(string $pool, string $fs, string $mountpoint = ''): array
    {
        $res = ['last_ts' => null, 'frag' => null, 'next_ts' => null];
        $fs  = strtolower($fs);
        $mount = ($mountpoint !== '') ? $mountpoint : '/mnt/' . $pool;

        $when = '';
        if ($fs === 'btrfs') {
            if (!is_dir($mount)) return $res;
            $out = self::shell(self::bin('btrfs') . ' scrub status ' . escapeshellarg($mount) . ' 2>/dev/null');
            if (preg_match('/Scrub started:\s*(.+)$/im', $out, $m)
                || preg_match('/scrub started at\s+(.+?)\s+and/i', $out, $m)) {
                $when = $m[1];
            }
        } elseif ($fs === 'zfs') {
            $zpool = self::zpoolName($pool, $mountpoint);
            if (preg_match('/^\s*scan:\s+scrub\s+(?:repaired\b.*\bon|in progress since)\s+(.+)$/im', self::zpoolStatus($zpool), $m)) {
                $when = $m[1];
            }
            $frag = trim(self::shell(self::bin('zpool') . ' list -H -o frag ' . escapeshellarg($zpool) . ' 2>/dev/null'));
            if (preg_match('/^\d+%$/', $frag)) $res['frag'] = $frag;
        }
        $ts = $when !== '' ? strtotime(trim($when)) : false;
        if ($ts) $res['last_ts'] = $ts;

        return $res;
    }

    private static function usedPct(int $used, int $free): float
    {
        return $used + $free > 0 ? round($used / ($used + $free) * 100, 2) : 0.0;
    }

    private static function spaceSeverity(float $pct, int $warn, int $crit): string
    {
        $pct = (int)round($pct);
        return ($crit > 0 && $pct >= $crit) ? 'critical' : (($warn > 0 && $pct >= $warn) ? 'warning' : 'ok');
    }

    public static function diskUtilThresholds(array $d, array $globalUtil): array
    {
        $pick = static fn(string $k): int => (is_numeric($d[$k] ?? null) && $d[$k] >= 0) ? (int)$d[$k] : $globalUtil[$k];
        return ['warning' => $pick('warning'), 'critical' => $pick('critical')];
    }

    public static function clampHeaderClickAction(string $v): string
    {
        $allowed = ['main', 'widget', 'tool', 'settings'];
        return in_array($v, $allowed, true) ? $v : 'main';
    }

    public static function nativeUtilThresholds(): array
    {
        $d = self::display();
        return ['warning' => max(0, (int)($d['warning'] ?? 0)), 'critical' => max(0, (int)($d['critical'] ?? 0))];
    }

    public static function config(): array
    {
        $cfg  = self::cachedIniRead(self::CFG_FILE);

        if (self::$toolMode) {
            static $toolDefaults = [
                'REFRESH_ENABLED'     => '1',
                'REFRESH_INTERVAL'    => '10',
                'ENABLE_SPIN_BUTTON'  => '1',
                'SHOW_UNASSIGNED'     => '0',
                'SHOW_ARRAY'          => '1',
                'SHOW_CACHE'          => '1',
                'SHOW_POOLS'          => '1',
                'HEADER_SHOW_BADGE'   => '1',
                'HEADER_CLICK_ACTION' => 'main',
                'SHOW_DECIMAL_PCT'    => '1',
                'SHOW_USED_COLUMN'    => '1',
                'SHOW_ACTIVITY'       => '1',
                'ACTIVITY_WARN_PCT'   => '95',
                'ACTIVITY_CRIT_PCT'   => '98',
                'SHOW_ID_TOOLTIP'     => '1',
                'SHOW_MISSING_DISKS'  => '1',
                'SHOW_BOOT_DEVICE'    => '0',
                'SHOW_SECTION_INDICATORS' => '1',
                'FONT_SIZE'           => 'default',
                'SPACE_SEVERITY_MODE' => 'inherit',
                'SPACE_WARNING_PCT'   => '70',
                'SPACE_CRITICAL_PCT'  => '90',
                'SPACE_WARNING_GB'    => '150',
                'SPACE_CRITICAL_GB'   => '75',
                'HIDDEN_DEVICES'      => '',
            ];
            foreach ($toolDefaults as $base => $tdef) {
                $tk = 'TOOL_' . $base;
                $cfg[$base] = (isset($cfg[$tk]) && $cfg[$tk] !== '') ? $cfg[$tk] : $tdef;
            }
        }

        $temp = self::nativeTempThresholds();
        $util = self::nativeUtilThresholds();

        $spaceMode = strtolower((string)($cfg['SPACE_SEVERITY_MODE'] ?? 'inherit'));
        if (!in_array($spaceMode, ['inherit', 'custom', 'free', 'disabled'], true)) {
            $spaceMode = 'inherit';
        }
        $spaceWarn = $util['warning'];
        $spaceCrit = $util['critical'];
        if ($spaceMode === 'custom') {

            $cw = (int)($cfg['SPACE_WARNING_PCT']  ?? 70);
            $cc = (int)($cfg['SPACE_CRITICAL_PCT'] ?? 90);
            if ($cw < 1 || $cw > 99)  $cw = 70;
            if ($cc < 2 || $cc > 100) $cc = 90;
            if ($cc <= $cw) $cc = min(100, $cw + 1);
            $spaceWarn = $cw;
            $spaceCrit = $cc;
        }

        $freeWarn = (int)($cfg['SPACE_WARNING_GB']  ?? 150);
        $freeCrit = (int)($cfg['SPACE_CRITICAL_GB'] ?? 75);
        if ($freeWarn < 2 || $freeWarn > 99999) $freeWarn = 150;
        if ($freeCrit < 1 || $freeCrit > 99998) $freeCrit = 75;
        if ($freeCrit >= $freeWarn) $freeCrit = $freeWarn - 1;

        $actWarn = (int)($cfg['ACTIVITY_WARN_PCT'] ?? 95);
        $actCrit = (int)($cfg['ACTIVITY_CRIT_PCT'] ?? 98);
        if ($actWarn < 1 || $actWarn > 99)  $actWarn = 95;
        if ($actCrit < 2 || $actCrit > 100) $actCrit = 98;
        if ($actCrit <= $actWarn) $actCrit = min(100, $actWarn + 1);

        return [

            'warning_pct'             => $spaceWarn,
            'critical_pct'            => $spaceCrit,
            'space_severity_mode'     => $spaceMode,
            'space_severity_enabled'  => ($spaceMode !== 'disabled'),
            'free_warning_gb'         => $freeWarn,
            'free_critical_gb'        => $freeCrit,
            'temp_warning'            => $temp['warning'],
            'temp_critical'           => $temp['critical'],

            'temp_unit'           => self::nativeTempUnit(),
            'refresh_enabled'     => ($cfg['REFRESH_ENABLED']  ?? '1') === '1',
            'refresh_interval'    => max(5, (int)($cfg['REFRESH_INTERVAL'] ?? 20)),
            'drag_step_rows'      => max(1, min(5, (int)($cfg['DRAG_STEP_ROWS'] ?? 1))),
            'show_unassigned'     => ($cfg['SHOW_UNASSIGNED'] ?? '0') === '1',
            'show_array'          => ($cfg['SHOW_ARRAY']      ?? '1') === '1',
            'show_cache'          => ($cfg['SHOW_CACHE']      ?? '1') === '1',
            'show_pools'          => ($cfg['SHOW_POOLS']      ?? '1') === '1',

            'pool_highlight_used' => ($cfg['POOL_HIGHLIGHT_USED'] ?? '0') === '1',

            'show_fs_badge'       => ($cfg['SHOW_FS_BADGE']    ?? '1') === '1',

            'show_decimal_pct'    => ($cfg['SHOW_DECIMAL_PCT']  ?? '1') === '1',

            'show_used_column'    => ($cfg['SHOW_USED_COLUMN']  ?? '1') === '1',

            'show_id_tooltip'     => ($cfg['SHOW_ID_TOOLTIP']   ?? '1') === '1',

            'show_missing_disks'  => ($cfg['SHOW_MISSING_DISKS'] ?? '1') === '1',

            'show_boot_device'    => ($cfg['SHOW_BOOT_DEVICE']  ?? '0') === '1',

            'show_power'          => self::nativeShowPower(),

            'show_section_indicators' => ($cfg['SHOW_SECTION_INDICATORS'] ?? '1') === '1',

            'font_size'           => in_array(($cfg['FONT_SIZE'] ?? 'default'), ['default', 'large', 'small'], true)
                                        ? ($cfg['FONT_SIZE'] ?? 'default')
                                        : 'default',

            'default_expand_rows' => 2,
            'header_show_badge'   => ($cfg['HEADER_SHOW_BADGE'] ?? '1') === '1',

            'header_click_action' => self::clampHeaderClickAction((string)($cfg['HEADER_CLICK_ACTION'] ?? 'main')),
            'enable_spin_button'  => ($cfg['ENABLE_SPIN_BUTTON'] ?? '1') === '1',
            'hidden_devices'      => array_values(array_filter(preg_split('/\s+/', trim((string)($cfg['HIDDEN_DEVICES'] ?? ''))), 'strlen')),
            'show_activity'       => ($cfg['SHOW_ACTIVITY'] ?? '1') === '1',
            'activity_warning'    => $actWarn,
            'activity_critical'   => $actCrit,
        ];
    }

    private static function parseDisksIni(): array
    {
        return self::cachedIniRead(self::DISKS_INI, true);
    }

    private static ?array $poolsCache = null;
    private static function listPools(): array
    {
        if (self::$poolsCache !== null) return self::$poolsCache;
        $pools = [];
        if (!is_dir(self::POOLS_DIR)) return self::$poolsCache = $pools;
        foreach (glob(self::POOLS_DIR . '/*.cfg') ?: [] as $f) {
            $name = basename($f, '.cfg');
            if ($name === '') continue;
            $pools[] = $name;
        }

        usort($pools, static fn($a, $b) => strlen($b) - strlen($a));
        return self::$poolsCache = $pools;
    }

    private static function dedicatedBootPools(array $disks): array
    {
        $names = [];
        foreach ($disks as $d) {
            if (!is_array($d)) continue;
            if (strtolower((string)($d['type'] ?? '')) !== 'cache') continue;
            if (strtolower((string)($d['bootPool'] ?? '')) !== 'dedicated') continue;
            $name = preg_replace('/\d+$/', '', (string)($d['name'] ?? ''));
            if ($name !== '') $names[$name] = true;
        }
        return array_keys($names);
    }

    private static function mountUsage(string $mp): ?array
    {
        if ($mp === '' || $mp[0] !== '/') return null;
        $out = self::cmdCached(self::POOL_STATUS_TTL, self::bin('df') . ' -kP ' . escapeshellarg($mp) . ' 2>/dev/null');
        if ($out === '') return null;
        $lines = preg_split('/\r?\n/', trim($out));
        $last  = is_array($lines) ? end($lines) : '';
        if (!is_string($last) || $last === '') return null;
        if (!preg_match('/(\d+)\s+(\d+)\s+(\d+)\s+\d+%\s+\S+$/', $last, $m)) return null;
        return [
            'size' => (int)$m[1] * 1024,
            'used' => (int)$m[2] * 1024,
            'free' => (int)$m[3] * 1024,
        ];
    }

    private static function mountFsType(string $mp): string
    {
        if ($mp === '' || $mp[0] !== '/') return '';
        $mounts = @file('/proc/mounts', FILE_IGNORE_NEW_LINES);
        if (!is_array($mounts)) return '';
        foreach ($mounts as $ln) {
            $f = explode(' ', $ln);
            if (str_replace('\040', ' ', (string)($f[1] ?? '')) !== $mp) continue;
            return strtolower(trim((string)($f[2] ?? '')));
        }
        return '';
    }

    private static function parseUnassigned(): array
    {

        $diag = ['source' => 'live', 'method' => 'lsblk - disks.ini'];

        $assigned = [];
        $disksIni = self::cachedIniRead(self::DISKS_INI, true);
        if (is_array($disksIni)) {
            foreach ($disksIni as $d) {
                $dev = is_array($d) ? trim((string)($d['device'] ?? '')) : '';
                if ($dev !== '') $assigned['/dev/' . $dev] = true;
            }
        }

        $mounts = @file('/proc/mounts', FILE_IGNORE_NEW_LINES);
        if (is_array($mounts)) {
            foreach ($mounts as $ln) {
                $f = explode(' ', $ln);
                if (($f[1] ?? '') === '/boot' && strncmp((string)($f[0] ?? ''), '/dev/', 5) === 0) {
                    $boot = self::parentDiskName(preg_replace('@^/dev/@', '', $f[0]));
                    if ($boot !== '') $assigned['/dev/' . $boot] = true;
                    break;
                }
            }
        }
        $diag['assigned'] = count($assigned);

        $rows = self::lsblkRows();
        if (empty($rows)) {
            $diag['note'] = 'lsblk returned nothing';
            if (!self::$light) self::writeUDDiagnostic($diag);
            return [];
        }
        $disks   = [];
        $byParent = [];
        foreach ($rows as $r) {
            $name = (string)($r['NAME'] ?? '');
            $type = (string)($r['TYPE'] ?? '');
            if ($name === '') continue;
            if ($type === 'disk') {

                if (preg_match('/^(zram|loop|sr|md|dm-|nbd|ram)/', $name)) continue;
                $disks[$name] = $r;
            } elseif ($type === 'part') {
                $pk = (string)($r['PKNAME'] ?? '');
                if ($pk === '') $pk = self::parentDiskName($name);
                $byParent[$pk][] = $r;
            }
        }

        $devs = self::udDevsInfo();

        $globalUtil = self::nativeUtilThresholds();
        $skipped    = [];
        $plan       = [];
        $diskList   = [];

        foreach ($disks as $name => $disk) {
            $path = '/dev/' . $name;
            if (isset($assigned[$path])) { $skipped[] = $name . ' (assigned)'; continue; }

            $scan = $byParent[$name] ?? [];
            if ((string)($disk['MOUNTPOINT'] ?? '') !== '' || (string)($disk['FSTYPE'] ?? '') !== '') {
                $scan[] = $disk;
            }

            $mounted = false;
            $fsTotal = 0; $fsUsed = 0; $fsFree = 0;
            $fsType  = ''; $label = '';
            foreach ($scan as $pt) {
                if ($fsType === '' && (string)($pt['FSTYPE'] ?? '') !== '') $fsType = (string)$pt['FSTYPE'];
                if ($label  === '' && (string)($pt['LABEL'] ?? '') !== '') $label  = (string)$pt['LABEL'];
                $mp = trim((string)($pt['MOUNTPOINT'] ?? ''));
                if ($mp !== '' && is_dir($mp)) {
                    $tot = @disk_total_space($mp);
                    $fre = @disk_free_space($mp);
                    if ($tot !== false && $fre !== false) {
                        $mounted  = true;
                        $fsTotal += (int)$tot;
                        $fsFree  += (int)$fre;
                        $fsUsed  += (int)$tot - (int)$fre;
                    }
                }
            }

            $rawSize = (int)($disk['SIZE'] ?? 0);
            $model   = trim((string)($disk['MODEL'] ?? ''));

            $size = ($mounted && $fsTotal > 0) ? $fsTotal : $rawSize;

            $dispName = $label !== '' ? $label : ($model !== '' ? $model : $name);

            $info     = $devs[$name] ?? [];
            $spundown = (string)($info['spundown'] ?? '');
            $diskList[] = $path;
            $plan[] = [
                'path'    => $path,
                'name'    => $dispName,
                'mounted' => $mounted,
                'sleeps'  => $spundown === '1',
                'spun'    => $spundown !== '' ? $spundown !== '1' : $mounted,
                'size'    => $size,
                'used'    => $fsUsed,
                'free'    => $fsFree,
                'devN'    => (string)($info['name'] ?? ''),
                'id'      => (string)($info['id'] ?? ''),
                'temp'    => (string)($info['temp'] ?? ''),
                'errors'  => (int)($info['errors'] ?? 0),
                'limits'  => (array)($info['limits'] ?? []),
                'raw'     => $rawSize,
            ];
        }

        $names = [];
        foreach ($disksIni as $d) {
            if (is_array($d)) $names[] = (string)($d['name'] ?? '');
        }
        $renamed = [];
        do {
            $taken = array_count_values(array_merge($names, array_column($plan, 'name')));
            $again = false;
            foreach ($plan as $i => $p) {
                if (isset($renamed[$i]) || $taken[$p['name']] < 2) continue;
                $own = $p['devN'] !== '' ? ucfirst((string)preg_replace('/(\d+)$/', ' $1', $p['devN'])) : basename($p['path']);
                $plan[$i]['name'] = $own . ' (' . $p['name'] . ')';
                $renamed[$i] = $again = true;
            }
        } while ($again);

        $awakeU   = array_column(array_filter($plan, static fn(array $p): bool => $p['spun']), 'path');
        $smartMap = self::$light ? [] : self::smartAttrsForDevices($diskList, $awakeU);

        $out = [];
        foreach ($plan as $p) {
            $attrs = $smartMap[$p['path']] ?? null;
            $temp  = $p['temp'];
            if (!is_numeric($temp) || (int)$temp <= 0) {
                $temp = (!$p['sleeps'] && is_array($attrs) && $attrs['temp'] !== null) ? (string)$attrs['temp'] : '*';
            }

            $smart = ($p['devN'] !== '' && !self::$light) ? self::unraidSmart(self::smartOne(['name' => $p['devN'], 'id' => $p['id']])) : null;
            if ($smart === null) {
                [, $vSev] = self::smartVerdict($attrs);
                $smart = $vSev === 'critical' ? 'critical'
                       : ($vSev === 'warning' ? 'warning'
                       : ($vSev === 'ok' ? 'healthy' : 'unknown'));
            }

            $speed = $p['spun'] ? self::diskSpeed($p['path']) : self::NO_SPEED;

            $tt = self::$light ? ['warning' => 0, 'critical' => 0] : self::diskTempThresholds(['id' => $p['id']] + $p['limits']);
            $ut = self::diskUtilThresholds([], $globalUtil);
            $isNvmeU = (strpos(preg_replace('@^/dev/@', '', (string)$p['path']), 'nvme') === 0);

            $out[] = [
                'name'   => $p['name'],
                'device' => $p['path'],
                'main_dev' => $p['devN'],
                'kind'   => 'unassigned',
                'group'  => 'unassigned',
                'status' => $p['mounted'] ? 'DISK_OK' : 'DISK_NP',
                'spun'   => $p['spun'],

                'no_capacity' => !$p['mounted'],
                'temp'   => $temp,
                'temp_warning'  => $tt['warning'],
                'temp_critical' => $tt['critical'],
                'temp_lines'    => $tt['lines'] ?? null,
                'temp_sev'      => self::tempSeverity($temp, $tt['warning'], $tt['critical']),
                'space_warning'  => $ut['warning'],
                'space_critical' => $ut['critical'],
                'smart'  => $smart,
                'size'   => $p['size'],
                'raw_size' => $p['raw'],

                'ident_id'  => ($p['id'] !== '' ? $p['id'] : $p['name']),
                'dev_short' => basename($p['path']),
                'used'   => $p['used'],
                'free'   => $p['free'],
                'pct'    => self::usedPct($p['used'], $p['free']),
                'rotational'   => (string)($p['limits']['rotational'] ?? ''),
                'speed_bps'    => $speed['bps'],
                'speed_dir'    => $speed['dir'],
                'read_bps'     => $speed['read'],
                'write_bps'    => $speed['write'],
                'errors'       => $p['errors'],
                'is_summary'   => false,
                'is_parity'    => false,
                'spin_disabled'=> $isNvmeU || $p['devN'] === '',
                'is_nvme'      => $isNvmeU,
                'byid'         => self::byId((string)$p['path']),
            ];
        }

        if (!self::$light) {
            $diag['enumerated'] = count($disks);
            $diag['accepted']   = count($out);
            $diag['skipped']    = $skipped;
            self::writeUDDiagnostic($diag);
        }

        return $out;
    }

    private static ?array $byIdCache = null;
    private static function byIdMap(): array
    {
        if (self::$byIdCache !== null) return self::$byIdCache;
        $map  = [];
        $best = [];
        $dir  = '/dev/disk/by-id';
        $prio = ['wwn-' => 1, 'nvme-eui' => 2, 'nvme-' => 3, 'ata-' => 4, 'scsi-' => 5, 'usb-' => 6];
        $entries = @scandir($dir);
        if (is_array($entries)) {
            foreach ($entries as $name) {
                if ($name === '.' || $name === '..' || preg_match('/-part\d+$/', $name)) continue;
                $tgt = @readlink($dir . '/' . $name);
                if ($tgt === false) continue;
                $path = '/dev/' . basename($tgt);
                $rank = 50;
                foreach ($prio as $pre => $r) { if (strpos($name, $pre) === 0) { $rank = $r; break; } }
                if (!isset($best[$path]) || $rank < $best[$path][0]) $best[$path] = [$rank, $name];
            }
        }
        foreach ($best as $path => $pn) $map[$path] = $pn[1];
        return self::$byIdCache = $map;
    }
    private static function byId(string $devPath): string
    {
        if ($devPath === '') return '';
        $p = (strpos($devPath, '/dev/') === 0) ? $devPath : '/dev/' . ltrim($devPath, '/');
        return self::byIdMap()[$p] ?? '';
    }
    private static function humanBytes(int $b): string
    {
        if ($b <= 0) return '0 B';
        $u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
        $i = 0; $v = (float)$b;
        while ($v >= 1000 && $i < 5) { $v /= 1000; $i++; }
        if ($i === 0) return $b . ' B';
        $dec = $v >= 100 ? 0 : ($v >= 10 ? 1 : 2);
        $s = number_format($v, $dec, '.', '');
        if (strpos($s, '.') !== false) $s = rtrim(rtrim($s, '0'), '.');
        return $s . ' ' . $u[$i];
    }
    private static function lsblkRows(): array
    {
        static $cached = null;
        if ($cached !== null) return $cached;
        $cached = [];
        $out = self::cmdCached(self::$lsblkTtl, self::bin('lsblk') . ' -b -P -o NAME,TYPE,SIZE,MODEL,FSTYPE,LABEL,MOUNTPOINT,PKNAME 2>/dev/null');
        foreach (preg_split('/\R/', $out) as $line) {
            $r = [];
            if (preg_match_all('/([A-Z]+)="([^"]*)"/', $line, $m, PREG_SET_ORDER)) {
                foreach ($m as $kv) {
                    $v = preg_replace_callback('/\\\\x([0-9a-f]{2})/i', static fn(array $h): string => chr((int)hexdec($h[1])), $kv[2]);
                    $r[$kv[1]] = (string)preg_replace('/[\x00-\x1f\x7f]/', '', (string)$v);
                }
            }
            if (preg_match('/^[A-Za-z0-9_-]+$/', $r['NAME'] ?? '')) $cached[] = $r;
        }
        return $cached;
    }

    private static function parentDiskName(string $name): string
    {
        return (string)preg_replace(preg_match('/^(nvme|mmcblk)/', $name) ? '/p\d+$/' : '/\d+$/', '', $name);
    }

    private static function udDevsInfo(): array
    {
        static $cached = null;
        if ($cached !== null) return $cached;
        $cached = [];
        $ini = self::cachedIniRead(self::DEVS_INI, true);
        if (is_array($ini)) {
            foreach ($ini as $sec) {
                if (!is_array($sec)) continue;
                $dev = trim((string)($sec['device'] ?? ''));
                if ($dev === '') continue;
                $name = trim((string)($sec['name'] ?? ''));
                $cached[$dev] = [
                    'name'     => preg_match('/^[A-Za-z0-9_-]+$/', $name) ? $name : '',
                    'id'       => trim((string)($sec['id'] ?? '')),
                    'spundown' => trim((string)($sec['spundown'] ?? '')),
                    'temp'     => trim((string)($sec['temp'] ?? '')),
                    'errors'   => (int)($sec['numErrors'] ?? 0),
                    'limits'   => ['device' => $dev, 'rotational' => $sec['rotational'] ?? '1', 'transport' => $sec['transport'] ?? ''],
                ];
            }
        }
        return $cached;
    }

    private static function writeUDDiagnostic(array $diag): void
    {
        $diag['timestamp'] = date('c');
        self::atomicWrite(self::CACHE_DIR . '/ud_diag.json', self::json($diag, JSON_PRETTY_PRINT));
    }

    private static function diskSpeed(string $devPath): array
    {
        $devShort = basename($devPath);
        if (!preg_match('/^[a-zA-Z0-9]+$/', $devShort)) return self::NO_SPEED;

        static $rates = null;
        if ($rates === null) $rates = self::diskRates();

        $key = $devShort;
        if (!isset($rates[$key])) {
            $key = (string)preg_replace('/p?\d+$/', '', $devShort);
            if (!isset($rates[$key])) return self::NO_SPEED;
        }
        $read  = (int)($rates[$key][0] ?? 0);
        $write = (int)($rates[$key][1] ?? 0);
        if ($read + $write <= 0) return self::NO_SPEED;
        return ['bps' => $read + $write, 'dir' => $read >= $write ? 'r' : 'w', 'read' => $read, 'write' => $write];
    }

    private static function diskRates(): array
    {
        $file = '/tmp/diskviewer_cache/diskstats.json';
        $cur  = self::readDiskstats();
        $prev = json_decode((string)@file_get_contents($file), true);
        $dt   = -1.0;
        if (is_array($prev) && isset($prev['ts'], $prev['stats'], $prev['rate']) && is_array($prev['stats']) && is_array($prev['rate'])) {
            $dt = $cur['ts'] - (float)$prev['ts'];
            if ($dt >= 0 && $dt < self::SPEED_MIN_GAP) return $prev['rate'];
        }
        $fresh = $dt >= self::SPEED_MIN_GAP && $dt <= self::SPEED_MAX_GAP;

        $cur['rate'] = [];
        foreach ($cur['stats'] as $dev => $c) {
            $p = $fresh ? ($prev['stats'][$dev] ?? null) : null;
            $cur['rate'][$dev] = isset($p['r_sec'], $p['w_sec']) ? [
                (int)round(max(0, $c['r_sec'] - (int)$p['r_sec']) * 512 / $dt),
                (int)round(max(0, $c['w_sec'] - (int)$p['w_sec']) * 512 / $dt),
            ] : [0, 0];
        }
        self::atomicWrite($file, self::json($cur));
        return $cur['rate'];
    }

    private static function readDiskstats(): array
    {
        $out = ['ts' => microtime(true), 'stats' => []];
        $lines = @file('/proc/diskstats', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!$lines) return $out;
        foreach ($lines as $line) {
            $parts = preg_split('/\s+/', trim($line));
            if (count($parts) < 11) continue;
            $dev   = $parts[2];
            $r_sec = (int)$parts[5];
            $w_sec = (int)$parts[9];
            $out['stats'][$dev] = ['r_sec' => $r_sec, 'w_sec' => $w_sec];
        }
        return $out;
    }

    private static function classify(array $d, array $poolNames, array $bootPools = []): array
    {
        $name = (string)($d['name'] ?? '');
        $type = strtolower((string)($d['type'] ?? ''));

        if ($type === 'parity' || strpos($name, 'parity') === 0) {
            $rawSize = (int)($d['size']   ?? 0);
            $rawDev  = trim((string)($d['device'] ?? ''));
            $rawId   = trim((string)($d['id']   ?? ''));
            $rawIdSb = trim((string)($d['idSb'] ?? ''));

            if ($rawSize <= 0 && $rawDev === '' && $rawId === '' && $rawIdSb === '') {
                return ['kind' => 'skip', 'group' => '', 'is_parity' => true];
            }
            return ['kind' => 'array', 'group' => 'array', 'is_parity' => true];
        }

        if ($type === 'data' || preg_match('/^disk\d+$/', $name)) {

            $rawSize = (int)($d['size'] ?? 0);
            $rawDev  = trim((string)($d['device'] ?? ''));
            $rawId   = trim((string)($d['id']   ?? ''));
            $rawIdSb = trim((string)($d['idSb'] ?? ''));
            if ($rawSize <= 0 && $rawDev === '' && $rawId === '' && $rawIdSb === '') {
                return ['kind' => 'skip', 'group' => '', 'is_parity' => false];
            }
            return ['kind' => 'array', 'group' => 'array', 'is_parity' => false];
        }

        if ($type === 'flash') {
            return ['kind' => 'boot', 'group' => 'boot', 'is_parity' => false, 'boot_pool' => ''];
        }

        if ($type === 'boot') {
            $bp = preg_replace('/\d+$/', '', $name);
            return ['kind' => 'boot', 'group' => 'boot', 'is_parity' => false, 'boot_pool' => $bp];
        }

        $bp = preg_replace('/\d+$/', '', $name);
        if ($bp !== '' && in_array($bp, $bootPools, true)) {
            return ['kind' => 'skip', 'group' => '', 'is_parity' => false];
        }

        foreach ($poolNames as $pname) {
            if ($name === $pname || strpos($name, $pname) === 0) {
                return ['kind' => 'pool', 'group' => $pname, 'is_parity' => false];
            }
        }

        return ['kind' => 'pool', 'group' => $name, 'is_parity' => false];
    }

    public static function devices(): array
    {

        static $cache = [];
        $ck = (self::$toolMode ? 't' : 'w') . (self::$activityLive ? 'l' : '') . (self::$light ? 's' : '') . (self::$power ? 'p' : '');
        if (isset($cache[$ck])) return $cache[$ck];

        $actCfg  = self::config();
        $showAct = !empty($actCfg['show_activity']);
        $actMap  = $showAct ? self::diskActivity(self::$activityLive) : [];
        $busy    = static fn(string $dev): ?float => isset($actMap[$dev]) ? round((float)$actMap[$dev], 1) : null;

        $disks = self::parseDisksIni();
        $poolNames = self::listPools();
        $bootPools = self::dedicatedBootPools($disks);

        $devices = [];

        $classMap    = [];
        $memberCount = [];
        $fsOf        = [];
        $poolFs      = [];
        foreach ($disks as $key => $d) {
            if (!is_array($d)) continue;
            $c = self::classify($d, $poolNames, $bootPools);
            $classMap[$key] = $c;
            if ($c['kind'] === 'skip') continue;
            $memberCount[$c['group']] = ($memberCount[$c['group']] ?? 0) + 1;

            $fsType = (string)preg_replace('/^luks:/', '', strtolower(trim((string)($d['fsType'] ?? ''))));
            if ($fsType === '') {
                if (strtolower(trim((string)($d['type'] ?? ''))) === 'flash') {
                    $fsType = 'vfat';
                } elseif ($c['kind'] === 'boot' && strtolower((string)($d['fsStatus'] ?? '')) === 'mounted') {
                    $fsType = self::mountFsType(trim((string)($d['fsMountpoint'] ?? '')));
                }
            }
            $fsOf[$key] = $fsType;
            if ($fsType !== '' && $c['group'] !== 'array' && !isset($poolFs[$c['group']])) {
                $poolFs[$c['group']] = [$fsType, trim((string)($d['fsMountpoint'] ?? ''))];
            }
        }

        $cfg = self::config();
        $showMissing = !empty($cfg['show_missing_disks']);
        $showBoot    = !empty($cfg['show_boot_device']);
        $showPower   = self::$power && !empty($cfg['show_power']);

        foreach ($disks as $key => $d) {
            if (!is_array($d)) continue;
            $cls = $classMap[$key] ?? null;
            if ($cls === null || $cls['kind'] === 'skip') continue;

            if ($cls['kind'] === 'boot' && !$showBoot) continue;

            $name    = (string)($d['name'] ?? $key);
            $status  = (string)($d['status'] ?? '');

            $temp = trim((string)($d['temp'] ?? '*'));
            if ($temp === '' || $temp === '0') $temp = '*';

            $color         = strtolower(trim((string)($d['color'] ?? '')));
            $statusLower   = strtolower($status);
            $isGreyColor   = (strpos($color, 'grey') !== false || strpos($color, 'gray') !== false);
            $spundownFlag  = ((string)($d['spundown'] ?? '0') === '1');
            $standbyStatus = ($statusLower === 'disk_ok_standby' || strpos($statusLower, 'standby') !== false);
            $noTemp        = ($temp === '*' || $temp === '-' || $temp === '');

            $fsSize  = (int)($d['fsSize'] ?? 0) * 1024;
            $fsFree  = (int)($d['fsFree'] ?? 0) * 1024;
            $fsUsed  = (int)($d['fsUsed'] ?? 0) * 1024;

            if ($cls['kind'] === 'boot' && $fsUsed === 0 && $fsFree === 0
                && strtolower((string)($d['fsStatus'] ?? '')) === 'mounted') {
                $mp = trim((string)($d['fsMountpoint'] ?? ''));
                $mu = ($mp !== '') ? self::mountUsage($mp) : null;
                if ($mu !== null) {
                    $fsSize = $mu['size'];
                    $fsUsed = $mu['used'];
                    $fsFree = $mu['free'];
                }
            }

            $rawSize = (int)($d['size'] ?? 0) * 1024;

            $devPath = (string)($d['device'] ?? '');
            $notInstalled = ($devPath === '' && $rawSize <= 0);
            $spun    = !($notInstalled || $isGreyColor || $spundownFlag || $standbyStatus);
            $speed   = $spun ? self::diskSpeed($devPath) : self::NO_SPEED;

            $power = ($showPower && strpos(preg_replace('@^/dev/@', '', $devPath), 'nvme') === 0)
                ? self::nvmePower($devPath) : 0.0;

            $isArrayMember     = ($cls['kind'] === 'array');
            $isMultiPoolMember = ($cls['kind'] === 'pool' && (($memberCount[$cls['group']] ?? 0) >= 2));
            $isBoot            = ($cls['kind'] === 'boot');
            $isNvmeDisk        = (strpos(preg_replace('@^/dev/@', '', $devPath), 'nvme') === 0);

            $fsType = $fsOf[$key] ?? '';

            if ($notInstalled && !$showMissing) continue;
            $spinDisabled      = ($isArrayMember || $isMultiPoolMember || $notInstalled || $isBoot || $isNvmeDisk);

            $tt = self::$light ? ['warning' => 0, 'critical' => 0] : self::diskTempThresholds($d);

            $ut = self::diskUtilThresholds($d, self::nativeUtilThresholds());

            $devNode = self::parentDiskName(basename($devPath));

            $tileErrors = (int)($d['numErrors'] ?? 0);
            [$poolFsType, $poolMount] = $poolFs[$cls['group']] ?? ['', ''];
            if ($poolFsType === 'btrfs' || $poolFsType === 'zfs') {
                $bootPool = ($cls['kind'] === 'boot') ? (string)($cls['boot_pool'] ?? '') : '';
                $poolErrs = ($bootPool !== '')
                    ? self::poolDeviceErrors($bootPool, $poolFsType, $poolMount)
                    : self::poolDeviceErrors($cls['group'], $poolFsType);
                $tileErrors += (int)($poolErrs[$devNode] ?? 0);
            }

            $devices[] = [
                'name'          => $name,
                'activity'      => $busy($devNode),
                'rotational'    => (string)($d['rotational'] ?? ''),

                'display_name'  => ($cls['kind'] === 'boot' ? 'Boot Device' : null),
                'name_msg'      => ($cls['kind'] === 'boot' ? ['Boot Device'] : null),
                'device'        => $devPath,
                'kind'          => $cls['kind'],
                'group'         => $cls['group'],
                'boot_pool'     => ($cls['boot_pool'] ?? ''),
                'page'          => $isBoot ? (is_file('/usr/local/emhttp/plugins/dynamix/Boot.page') ? 'Boot' : 'Flash') : 'Device',
                'status'        => $status,
                'spun'          => $spun,
                'temp'          => $temp,
                'power'         => $power,
                'temp_warning'  => $tt['warning'],
                'temp_critical' => $tt['critical'],
                'temp_lines'    => $tt['lines'] ?? null,
                'temp_sev'      => self::tempSeverity($temp, $tt['warning'], $tt['critical']),
                'space_warning'  => $ut['warning'],
                'space_critical' => $ut['critical'],
                'smart'         => self::$light ? 'unknown' : self::smartHealth($d),
                'size'          => $fsSize ?: $rawSize,
                'raw_size'      => $rawSize,

                'ident_id'      => (trim((string)($d['id'] ?? '')) !== '')
                                     ? trim((string)$d['id'])
                                     : trim((string)($d['idSb'] ?? '')),
                'dev_short'     => ($devPath !== '' ? basename($devPath) : ''),
                'used'          => $fsUsed,
                'free'          => $fsFree,
                'pct'           => self::usedPct($fsUsed, $fsFree),
                'no_capacity'   => $fsSize === 0,

                'fs'            => $fsType,
                'speed_bps'     => $speed['bps'],
                'speed_dir'     => $speed['dir'],
                'read_bps'      => $speed['read'],
                'write_bps'     => $speed['write'],
                'errors'        => $tileErrors,
                'is_summary'    => false,
                'is_parity'     => $cls['is_parity'],
                'spin_disabled' => $spinDisabled,
                'is_nvme'       => $isNvmeDisk,
                'byid'          => self::byId($devPath),
                'not_installed' => $notInstalled,
            ];
        }

        if ($cfg['show_unassigned']) {
            foreach (self::parseUnassigned() as $ud) {
                $devices[] = $ud + ['activity' => $busy($ud['dev_short']), 'power' => $showPower ? self::nvmePower($ud['device']) : 0.0];
            }
        }

        return $cache[$ck] = $devices;
    }

    private static function smartAcked(string $name): bool
    {
        return $name !== '' && !empty(self::cachedIniRead(self::MONITOR_INI, true)['smart'][str_replace('~', '__', $name) . '.ack']);
    }

    private static function unraidSmart(array $d): ?string
    {
        $name = (string)($d['name'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_~-]+$/', $name)) return null;
        $lines = @file(self::SMART_STATE_DIR . '/' . $name, FILE_IGNORE_NEW_LINES);
        if (!is_array($lines)) return null;

        foreach ($lines as $line) {
            if (!preg_match('/^SMART.+: \K[A-Z]+/', $line, $m)) continue;
            if ($m[0] === 'FAILED' || $m[0] === 'NOK') return 'critical';
            break;
        }

        if (self::smartAcked($name)) return 'healthy';

        $all    = self::cachedIniRead(self::SMART_ALL_FILE) + self::cachedIniRead(self::VAR_INI);
        $select = !empty($all['smSelect']);
        $level  = (float)($all['smLevel'] ?? 1);
        $events = explode('|', (string)($d['smEvents'] ?? $all['smEvents'] ?? '5|187|197|198|199'));
        foreach (array_slice($lines, 7) as $line) {
            $f = preg_split('/\s+/', trim($line));
            if (!isset($f[0][0]) || !ctype_digit($f[0][0])) continue;
            $failing = strpos((string)($f[8] ?? ''), 'FAILING_NOW') !== false;
            if (!$failing && !in_array($f[0], $events)) continue;
            $thres = (float)($f[5] ?? 0);
            if ($failing || ($select ? $thres > 0 && (float)($f[3] ?? 0) <= $thres * $level : ($f[9] ?? '') > 0)) return 'warning';
        }
        return 'healthy';
    }

    private static function smartHealth(array $d): string
    {
        $status = (string)($d['status'] ?? '');
        $color  = strtolower((string)($d['color'] ?? ''));
        if ($status === 'DISK_DSBL' || $status === 'DISK_DSBL_NEW' || strpos($color, 'red') !== false) {
            return 'critical';
        }
        $smart = self::unraidSmart(self::smartOne($d));
        if ($smart === 'critical' || $smart === 'warning') return $smart;
        if ($status === 'DISK_INVALID' || strpos($color, 'yellow') !== false) return 'warning';
        return ($smart === null && $color === '') ? 'unknown' : 'healthy';
    }

    public static function buildModel(): array
    {
        $cfg      = self::config();
        $devices  = self::devices();
        $hideList = $cfg['hidden_devices'];

        if (empty($cfg['space_severity_enabled'])) {
            $warn = 101;
            $crit = 101;
        } else {
            $warn = $cfg['warning_pct'];
            $crit = $cfg['critical_pct'];
        }

        $byGroup = [];
        $missingDevices = 0;
        foreach ($devices as $d) {
            $g = $d['group'];
            if (!isset($byGroup[$g])) $byGroup[$g] = [];
            $byGroup[$g][] = $d;
        }

        $sections = [];
        $critNames = [];
        $warnNames = [];
        $totalDevices = 0;

        $makeSummary = function(string $label, array $tiles, ?array $capOverride = null) use ($warn, $crit): array {
            $data  = array_filter($tiles, static fn(array $t): bool => !$t['is_parity']);
            $fs    = array_filter($data, static fn(array $t): bool => !$t['no_capacity']);
            $total = array_sum(array_column($fs ?: $data, 'size'));
            $used  = array_sum(array_column($fs, 'used'));
            $free  = array_sum(array_column($fs, 'free'));
            $smartWorst = 'healthy';
            $rank = ['unknown' => 0, 'healthy' => 1, 'warning' => 2, 'critical' => 3];
            $anySpun = false;

            $sumR = 0; $sumW = 0;
            foreach ($tiles as $t) {
                $sumR += $t['read_bps'];
                $sumW += $t['write_bps'];
                if (!empty($t['spun'])) $anySpun = true;
                if (($rank[$t['smart']] ?? 0) > ($rank[$smartWorst] ?? 0)) {
                    $smartWorst = $t['smart'];
                }
            }

            if ($capOverride !== null) {
                $total = (int)$capOverride['size'];
                $used  = (int)$capOverride['used'];
                $free  = (int)$capOverride['free'];
            }
            $pct = self::usedPct($used, $free);
            $severity = $capOverride['severity'] ?? self::spaceSeverity($pct, $warn, $crit);
            $totalSpeed = $sumR + $sumW;
            return [
                'name'       => $label,
                'kind'       => 'summary',
                'group'      => $tiles[0]['group'] ?? '',
                'size'       => $total,
                'used'       => $used,
                'free'       => $free,
                'pct'        => $pct,
                'no_capacity' => !$fs,
                'smart'      => $smartWorst,
                'severity'   => $severity,
                'spun'       => $anySpun,
                'temp'       => '*',
                'speed_bps'  => $totalSpeed,
                'speed_dir'  => $totalSpeed > 0 ? ($sumR >= $sumW ? 'r' : 'w') : '',
                'errors'     => 0,
                'is_summary' => true,
                'is_parity'  => false,
            ];
        };

        $spaceMode = $cfg['space_severity_mode'] ?? 'inherit';
        $useTileThresholds = in_array($spaceMode, ['inherit', 'free'], true)
                          && !empty($cfg['space_severity_enabled']);
        $freeMode = $spaceMode === 'free';
        $freeWarn = (int)($cfg['free_warning_gb']  ?? 150) * 1000000000;
        $freeCrit = (int)($cfg['free_critical_gb'] ?? 75)  * 1000000000;
        $classify = function(array $t) use ($warn, $crit, $useTileThresholds, $freeMode, $freeWarn, $freeCrit): array {
            if ($freeMode && ($t['kind'] ?? '') === 'array' && empty($t['is_parity'])) {
                $free = (int)($t['free'] ?? 0);
                $t['by_free']  = true;
                $t['severity'] = $free + (int)($t['used'] ?? 0) <= 0 ? 'ok'
                               : ($free < $freeCrit ? 'critical' : ($free < $freeWarn ? 'warning' : 'ok'));
                return $t;
            }
            $t['severity'] = $useTileThresholds
                ? self::spaceSeverity((float)$t['pct'], (int)$t['space_warning'], (int)$t['space_critical'])
                : self::spaceSeverity((float)$t['pct'], $warn, $crit);
            return $t;
        };

        if (!empty($byGroup['array']) && $cfg['show_array']) {
            $arrTiles = array_map($classify, $byGroup['array']);

            $summary = $makeSummary('ARRAY', $arrTiles);
            $summary['name_msg'] = ['ARRAY'];
            if ($freeMode) $summary['severity'] = 'ok';

            $parities = [];
            $data     = [];
            foreach ($arrTiles as $t) {
                if ($t['is_parity']) $parities[] = $t;
                else $data[] = $t;
            }
            usort($parities, fn($a, $b) => strnatcasecmp($a['name'], $b['name']));
            usort($data,     fn($a, $b) => strnatcasecmp($a['name'], $b['name']));

            $fsSet = [];
            foreach ($data as $t) {
                $fs = strtolower(trim((string)($t['fs'] ?? '')));
                if ($fs !== '' && $fs !== '-') $fsSet[$fs] = true;
            }
            if (count($fsSet) === 1) {
                $summary['fs'] = array_key_first($fsSet);
            } elseif (count($fsSet) > 1) {
                $summary['fs'] = 'mixed';
            } else {
                $summary['fs'] = '';
            }

            $tiles = array_merge([$summary], $parities, $data);

            foreach ($parities as $t) {
                $totalDevices++;
                if ($t['severity'] === 'critical') $critNames[] = $t['name'];
                elseif ($t['severity'] === 'warning') $warnNames[] = $t['name'];
            }
            foreach ($data as $t) {
                $totalDevices++;
                if ($t['severity'] === 'critical') $critNames[] = $t['name'];
                elseif ($t['severity'] === 'warning') $warnNames[] = $t['name'];
            }
            $sections[] = [
                'id'     => 'array',
                'label'  => 'ARRAY',
                'count'  => count($parities) + count($data),
                'raid'   => self::arrayRaidProfile(count($parities)),
                'tiles'  => $tiles,
            ];
        }

        unset($byGroup['array']);

        $cacheTargets = self::cacheTargetPools();
        $multiCache   = [];
        $multiPool    = [];
        $singleAll    = [];
        foreach ($byGroup as $group => $tiles) {

            if ($group === 'unassigned' || $group === 'boot') continue;
            $tiles = array_map($classify, $tiles);
            $isCache = in_array(strtolower($group), $cacheTargets, true);
            if (count($tiles) >= 2) {
                if ($isCache) $multiCache[$group] = $tiles;
                else          $multiPool[$group]  = $tiles;
            } else {
                $bid = (string)($tiles[0]['byid'] ?? '');
                if ($bid !== '' && in_array($bid, $hideList, true)) continue;
                $singleAll[$group] = $tiles[0];
            }
        }

        $emitMultiSection = function(string $group, array $tiles) use ($makeSummary, &$totalDevices, &$critNames, &$warnNames, &$sections) {
            $label = strtoupper($group);

            $capOverride = null;
            foreach ($tiles as $ct) {
                $cfs = strtolower(trim((string)($ct['fs'] ?? '')));
                if ($cfs !== '' && $cfs !== '-' && !$ct['no_capacity']) {
                    if ($capOverride === null || (int)$ct['size'] > (int)$capOverride['size']) {
                        $capOverride = [
                            'size' => (int)$ct['size'],
                            'used' => (int)$ct['used'],
                            'free' => (int)$ct['free'],
                            'severity' => $ct['severity'],
                        ];
                    }
                }
            }
            $summary = $makeSummary($group, $tiles, $capOverride);
            $summary['name'] = $group;

            $idx = 1;
            foreach ($tiles as &$t) {
                $t['is_pool_member'] = true;
                $t['display_name']   = 'Device ' . $idx;
                $t['name_msg']       = ['Device {number}', ['number' => $idx]];

                if (!empty($t['raw_size'])) $t['size'] = (int)$t['raw_size'];
                $idx++;
            }
            unset($t);

            $fsSet = [];
            foreach ($tiles as $t) {
                $fs = strtolower(trim((string)($t['fs'] ?? '')));
                if ($fs !== '' && $fs !== '-') $fsSet[$fs] = true;
            }
            if (count($fsSet) === 1) {
                $summary['fs'] = array_key_first($fsSet);
            } elseif (count($fsSet) > 1) {
                $summary['fs'] = 'mixed';
            } else {
                $summary['fs'] = '';
            }

            $poolFs   = $summary['fs'];
            $raidLabel = ($poolFs !== '' && $poolFs !== 'mixed')
                ? self::poolRaidProfile($group, $poolFs)
                : '';
            $sectionTiles = array_merge([$summary], $tiles);
            foreach ($tiles as $t) {
                $totalDevices++;
                if ($t['severity'] === 'critical') $critNames[] = $t['name'];
                elseif ($t['severity'] === 'warning') $warnNames[] = $t['name'];
            }
            $sections[] = [
                'id'    => 'pool_' . $group,
                'label' => $label,
                'count' => count($tiles),
                'raid'  => $raidLabel,
                'tiles' => $sectionTiles,
            ];
        };

        if ($cfg['show_cache']) {
            foreach ($multiCache as $group => $tiles) {
                $emitMultiSection($group, $tiles);
            }
            foreach ($multiPool as $group => $tiles) {
                $emitMultiSection($group, $tiles);
            }
        }

        if (!empty($singleAll) && $cfg['show_pools']) {
            $tiles = array_values($singleAll);
            foreach ($tiles as $t) {
                $totalDevices++;
                if ($t['severity'] === 'critical') $critNames[] = $t['name'];
                elseif ($t['severity'] === 'warning') $warnNames[] = $t['name'];
            }
            $sections[] = [
                'id'    => 'pools',
                'label' => 'POOL',
                'count' => count($tiles),
                'tiles' => $tiles,
            ];
        }

        if (!empty($byGroup['unassigned']) && $cfg['show_unassigned']) {
            $tiles = [];
            foreach (array_map($classify, $byGroup['unassigned']) as $t) {
                $bid = (string)($t['byid'] ?? '');
                if ($bid !== '' && in_array($bid, $hideList, true)) continue;
                $tiles[] = $t;
            }
            foreach ($tiles as $t) {
                $totalDevices++;
                if ($t['severity'] === 'critical') $critNames[] = $t['name'];
                elseif ($t['severity'] === 'warning') $warnNames[] = $t['name'];
            }
            if (!empty($tiles)) {
                $sections[] = [
                    'id'    => 'unassigned',
                    'label' => 'UNASSIGNED',
                    'count' => count($tiles),
                    'tiles' => $tiles,
                ];
            }
        }

        if (!empty($byGroup['boot']) && $cfg['show_boot_device']) {
            $tiles = array_map($classify, $byGroup['boot']);

            if (count($tiles) >= 2) {
                $bootName = '';
                foreach ($tiles as $bt) {
                    if (($bt['boot_pool'] ?? '') !== '') { $bootName = $bt['boot_pool']; break; }
                }

                $capOverride = null;
                foreach ($tiles as $ct) {
                    $cfs = strtolower(trim((string)($ct['fs'] ?? '')));
                    if ($cfs !== '' && $cfs !== '-' && !$ct['no_capacity']) {
                        $capOverride = ['size' => (int)$ct['size'], 'used' => (int)$ct['used'], 'free' => (int)$ct['free'], 'severity' => $ct['severity']];
                        break;
                    }
                }
                $summary = $makeSummary('BOOT', $tiles, $capOverride);
                $summary['name']      = 'BOOT';
                $summary['name_msg']  = ['BOOT'];
                $summary['boot_pool'] = $bootName;

                $idx = 1;
                foreach ($tiles as &$t) {
                    $t['is_pool_member'] = true;
                    $t['display_name']   = 'Device ' . $idx;
                    $t['name_msg']       = ['Device {number}', ['number' => $idx]];
                    if (!empty($t['raw_size'])) $t['size'] = (int)$t['raw_size'];
                    $idx++;
                }
                unset($t);

                $fsSet = [];
                foreach ($tiles as $t) {
                    $fs = strtolower(trim((string)($t['fs'] ?? '')));
                    if ($fs !== '' && $fs !== '-') $fsSet[$fs] = true;
                }
                if (count($fsSet) > 1 && isset($fsSet['vfat'])) unset($fsSet['vfat']);
                if (count($fsSet) === 1)   $summary['fs'] = array_key_first($fsSet);
                elseif (count($fsSet) > 1) $summary['fs'] = 'mixed';
                else                       $summary['fs'] = '';

                $poolFs    = $summary['fs'];
                $raidLabel = ($bootName !== '' && $poolFs !== '' && $poolFs !== 'mixed')
                    ? self::poolRaidProfile($bootName, $poolFs, '/boot')
                    : '';

                foreach ($tiles as $t) {
                    $totalDevices++;
                    if ($t['severity'] === 'critical') $critNames[] = $t['name'];
                    elseif ($t['severity'] === 'warning') $warnNames[] = $t['name'];
                }
                $sections[] = [
                    'id'    => 'boot',
                    'label' => 'BOOT',
                    'count' => count($tiles),
                    'raid'  => $raidLabel,
                    'tiles' => array_merge([$summary], $tiles),
                ];
            } else {
                foreach ($tiles as $t) {
                    $totalDevices++;
                    if ($t['severity'] === 'critical') $critNames[] = $t['name'];
                    elseif ($t['severity'] === 'warning') $warnNames[] = $t['name'];
                }
                $sections[] = [
                    'id'    => 'boot',
                    'label' => 'BOOT',
                    'count' => count($tiles),
                    'tiles' => $tiles,
                ];
            }
        }

        $rank = ['ok' => 0, 'warning' => 1, 'critical' => 2];
        $tempSeverity = 'ok';

        $tempBlink = false;
        foreach ($sections as $sec) {
            foreach ($sec['tiles'] as $t) {
                if (!empty($t['is_summary'])) continue;
                $sev = (string)($t['temp_sev'] ?? 'ok');
                if (!isset($rank[$sev])) continue;
                if ($rank[$sev] > $rank[$tempSeverity]) $tempSeverity = $sev;
                $tCrit = (int)($t['temp_critical'] ?? 0);
                if ($sev === 'critical' && $tCrit > 0 && (int)$t['temp'] >= $tCrit * 1.10) $tempBlink = true;

                if ($tempSeverity === 'critical' && $tempBlink) break 2;
            }
        }

        $healthSeverity = 'ok';
        foreach ($sections as $sec) {
            foreach ($sec['tiles'] as $t) {
                if (!empty($t['is_summary'])) continue;
                $smart = (string)($t['smart'] ?? 'unknown');
                $sev = ($smart === 'critical') ? 'critical'
                     : (($smart === 'warning') ? 'warning' : 'ok');
                if ($rank[$sev] > $rank[$healthSeverity]) {
                    $healthSeverity = $sev;
                    if ($healthSeverity === 'critical') break 2;
                }
            }
        }

        $utilSeverity = 'ok';
        foreach ($sections as $sec) {
            foreach ($sec['tiles'] as $t) {
                if (!empty($t['is_summary'])) continue;
                $sev = (string)($t['severity'] ?? 'ok');
                if (!isset($rank[$sev])) continue;
                if ($rank[$sev] > $rank[$utilSeverity]) {
                    $utilSeverity = $sev;
                    if ($utilSeverity === 'critical') break 2;
                }
            }
        }

        $errorsSeverity = 'ok';
        foreach ($sections as $sec) {
            foreach ($sec['tiles'] as $t) {
                if (!empty($t['is_summary'])) continue;
                if (((int)($t['errors'] ?? 0)) > 0) {
                    $errorsSeverity = 'warning';
                    break 2;
                }
            }
        }

        $issuesRaw = [];
        $axisRank  = ['health' => 0, 'errors' => 1, 'temp' => 2, 'used' => 3];
        $sevRank   = ['critical' => 0, 'warning' => 1];

        foreach ($sections as $sec) {
            foreach ($sec['tiles'] as $t) {
                if (!empty($t['is_summary'])) continue;
                if (!empty($t['not_installed'])) $missingDevices++;
                $name = (string)($t['display_name'] ?? $t['name'] ?? '?');
                $pool = !empty($t['is_pool_member']) ? (string)$t['group'] : '';
                $who  = $owner = ['name' => $name, 'name_msg' => $t['name_msg'] ?? null];
                if ($pool === 'boot') {
                    $who   = ['name' => $pool . ' ' . $name, 'name_msg' => ['Boot Device {number}', $t['name_msg'][1]]];
                    $owner = ['name' => $pool, 'name_msg' => ['BOOT']];
                } elseif ($pool !== '') {
                    $who   = ['name' => $pool . ' ' . $name, 'name_msg' => ['{pool} Device {number}', ['pool' => $pool] + $t['name_msg'][1]]];
                    $owner = ['name' => $pool];
                }

                $smart = (string)($t['smart'] ?? 'unknown');
                if ($smart === 'critical') {
                    $label = !empty($t['not_installed']) ? 'NOT INSTALLED or MISSING'
                           : (strncmp((string)($t['status'] ?? ''), 'DISK_DSBL', 9) === 0 ? 'DISABLED' : 'FAILED');
                    $issuesRaw[] = $who + ['axis' => 'health', 'severity' => 'critical', 'label' => $label];
                } elseif ($smart === 'warning') {
                    $issuesRaw[] = $who + ['axis' => 'health', 'severity' => 'warning', 'label' => 'WARNING'];
                }

                $errCount = (int)($t['errors'] ?? 0);
                if ($errCount > 0) {
                    $issuesRaw[] = $who + [
                        'axis'      => 'errors',
                        'severity'  => 'warning',
                        'label'     => $errCount . ' error' . ($errCount === 1 ? '' : 's'),
                        'label_msg' => [$errCount === 1 ? '{count} error' : '{count} errors', ['count' => $errCount]],
                    ];
                }

                $tempSev = (string)($t['temp_sev'] ?? 'ok');
                if ($tempSev === 'critical' || $tempSev === 'warning') {
                    $issuesRaw[] = $who + ['axis' => 'temp', 'severity' => $tempSev, 'label' => self::fmtTemp((int)$t['temp'])];
                }

                if (($t['severity'] ?? 'ok') === 'critical' || ($t['severity'] ?? 'ok') === 'warning') {
                    $byFree = !empty($t['by_free']);
                    $freeGb = intdiv((int)($t['free'] ?? 0), 1000000000) . ' GB';
                    $issuesRaw[] = $owner + [
                        'axis'     => 'used',
                        'severity' => $t['severity'],
                        'label'    => $byFree ? $freeGb . ' free' : (int)round((float)$t['pct']) . '%',
                    ] + ($byFree ? ['by_free' => true, 'label_msg' => ['{size} free', ['size' => $freeGb]]] : []);
                }
            }
        }

        usort($issuesRaw, static function ($a, $b) use ($axisRank, $sevRank) {
            $da = ($axisRank[$a['axis']]    ?? 99) - ($axisRank[$b['axis']]    ?? 99);
            if ($da !== 0) return $da;
            $ds = ($sevRank[$a['severity']] ?? 9)  - ($sevRank[$b['severity']] ?? 9);
            if ($ds !== 0) return $ds;
            return strnatcasecmp($a['name'], $b['name']);
        });
        $diskIssues = $issuesRaw;

        return [
            'ts'            => time(),
            'total_devices' => $totalDevices,
            'missing_devices' => $missingDevices,
            'critical_count'=> count($critNames),
            'warning_count' => count($warnNames),
            'critical_names'=> array_values($critNames),
            'warning_names' => array_values($warnNames),
            'disk_issues'   => $diskIssues,
            'temp_severity'    => $tempSeverity,
            'temp_blink'       => $tempBlink,
            'health_severity'  => $healthSeverity,
            'util_severity'    => $utilSeverity,
            'errors_severity'  => $errorsSeverity,
            'sections'      => $sections,
            'cfg'           => [
                'warning_pct'             => $cfg['warning_pct'],
                'critical_pct'            => $cfg['critical_pct'],
                'space_severity_enabled'  => $cfg['space_severity_enabled'],
                'temp_warning'            => $cfg['temp_warning'],
                'temp_critical'           => $cfg['temp_critical'],
                'temp_unit'               => $cfg['temp_unit'],
                'refresh_enabled'         => $cfg['refresh_enabled'],
                'refresh_interval'        => $cfg['refresh_interval'] * 1000,
                'drag_step_rows'          => $cfg['drag_step_rows'],
                'default_expand_rows'     => $cfg['default_expand_rows'],
                'enable_spin_button'      => $cfg['enable_spin_button'],
                'pool_highlight_used'     => $cfg['pool_highlight_used'],
                'show_fs_badge'           => $cfg['show_fs_badge'],
                'show_section_indicators' => $cfg['show_section_indicators'],
                'show_used_column'        => $cfg['show_used_column'],
                'show_decimal_pct'        => $cfg['show_decimal_pct'],
                'show_id_tooltip'         => $cfg['show_id_tooltip'],
                'show_power'              => $cfg['show_power'],
                'show_activity'           => $cfg['show_activity'],
                'activity_warning'        => $cfg['activity_warning'],
                'activity_critical'       => $cfg['activity_critical'],
                'font_size'               => $cfg['font_size'],
            ],
        ];
    }

    private static function headerPayload(array $m): array
    {
        $sev = static fn($v): string => ($v === 'warning' || $v === 'critical') ? $v : 'ok';
        return [
            'count'           => max(0, (int)($m['critical_count'] ?? 0)),
            'names'           => array_values(array_filter((array)($m['critical_names'] ?? []), 'is_string')),
            'temp_severity'   => $sev($m['temp_severity'] ?? ''),
            'temp_blink'      => !empty($m['temp_blink']),
            'health_severity' => $sev($m['health_severity'] ?? ''),
            'util_severity'   => $sev($m['util_severity'] ?? ''),
            'errors_severity' => $sev($m['errors_severity'] ?? ''),
            'disk_issues'     => array_values(array_filter((array)($m['disk_issues'] ?? []), 'is_array')),
        ];
    }

    public static function writeHeaderCache(array $model): void
    {
        $keys = ['critical_count', 'critical_names', 'temp_severity', 'temp_blink', 'health_severity', 'util_severity', 'errors_severity', 'disk_issues'];
        self::atomicWrite(self::HEADER_CACHE_FILE, self::json(array_intersect_key($model, array_flip($keys))));
    }

    public static function dropHeaderCache(): void
    {
        @unlink(self::HEADER_CACHE_FILE);
    }

    public static function headerState(): array
    {
        $age   = abs(time() - (int)@filemtime(self::HEADER_CACHE_FILE));
        $state = $age < self::HEADER_CACHE_TTL ? json_decode((string)@file_get_contents(self::HEADER_CACHE_FILE), true) : null;
        if (!is_array($state)) {
            $state = self::ownerModel();
            self::writeHeaderCache($state);
        }
        return self::headerPayload($state);
    }

    private static function writesUnit(string $name): int
    {
        $n = strtolower($name);
        if ($n === 'total_lbas_written' || $n === 'total_host_sector_writes') return 512;
        if ($n === 'host_writes_32mib') return 32 * 1048576;
        if (preg_match('/^(host|total|lifetime)_writes_(gib|gb|mib)$/', $n, $m)) {
            return $m[2] === 'gib' ? 1073741824 : ($m[2] === 'gb' ? 1000000000 : 1048576);
        }
        return 0;
    }

    private static function smartctlTarget(string $dev): string
    {
        $disk = [];
        foreach (self::parseDisksIni() as $d) {
            if (is_array($d) && ($d['device'] ?? '') === $dev) { $disk = self::smartOne($d); break; }
        }
        if (!$disk) $disk = self::smartOne(['id' => (string)(self::udDevsInfo()[$dev]['id'] ?? '')]);

        $own  = (string)($disk['smDevice'] ?? '');
        $type = trim((string)($disk['smType'] ?? '-1'));
        if ($type === '-1') $type = trim((string)(self::cachedIniRead(self::SMART_ALL_FILE)['smType'] ?? ''));
        $opt = '';
        if (preg_match('/^-d ([a-z0-9]+)$/', $type, $m) && in_array($m[1], self::SMART_TYPES, true)) {
            $ports = [];
            foreach (['smPort1', 'smPort2', 'smPort3'] as $k) {
                if (preg_match('/^\d{1,3}$/', (string)($disk[$k] ?? ''))) $ports[] = $disk[$k];
            }
            $opt = ' -d ' . escapeshellarg($m[1] . ($ports ? ',' . implode(($disk['smGlue'] ?? '') === '/' ? '/' : ',', $ports) : ''));
        }
        return $opt . ' ' . escapeshellarg('/dev/' . (preg_match('#^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)?$#', $own) ? $own : $dev));
    }

    private static function parseSmartctl(string $device): ?array
    {
        $dev = self::parentDiskName(basename($device));
        if (!preg_match('/^[A-Za-z0-9_-]+$/', $dev)) return null;
        $out = self::shell(self::bin('smartctl') . ' -n standby -A -i' . self::smartctlTarget($dev) . ' 2>/dev/null', 3);
        if ($out === '') return null;

        $attrs = ['age_hours' => null, 'realloc' => null, 'pending' => null, 'crc' => null, 'wear_pct' => null, 'temp' => null,
                  'written' => null, 'link_cur' => null, 'link_max' => null, 'link_ok' => true];

        if (stripos($out, 'Percentage Used') !== false || stripos($out, 'Power On Hours') !== false) {
            if (preg_match('/Power On Hours:\s*([\d,]+)/i', $out, $m)) {
                $attrs['age_hours'] = (int)str_replace(',', '', $m[1]);
            }
            if (preg_match('/Percentage Used:\s*(\d+)%/i', $out, $m)) {
                $attrs['wear_pct'] = (int)$m[1];
            }
            if (preg_match('/Media and Data Integrity Errors:\s*([\d,]+)/i', $out, $m)) {
                $attrs['pending'] = (int)str_replace(',', '', $m[1]);
            }
            if (preg_match('/Temperature:\s*(\d+)\s*Celsius/i', $out, $m)) {
                $attrs['temp'] = (int)$m[1];
            }
            if (preg_match('/Data Units Written:\s*([\d,]+)/i', $out, $m)) {
                $attrs['written'] = (int)str_replace(',', '', $m[1]) * 512000;
            }
            $pcie = self::nvmePcieLink($dev);
            if ($pcie !== null) {
                $attrs['link_cur'] = $pcie['cur'];
                $attrs['link_max'] = $pcie['max'];
                $attrs['link_ok']  = $pcie['ok'];
            }
            return $attrs;
        }

        $rawById  = [];
        $nameById = [];
        foreach (preg_split('/\r?\n/', $out) as $line) {
            if (!preg_match('/^\s*(\d+)\s+(\S+)\s+0x[0-9a-f]+\s+.*?(\d[\d,]*)(?:h\+\S*|\s*\(.*\))?\s*$/i', $line, $m)) continue;
            $rawById[(int)$m[1]]  = (int)str_replace(',', '', $m[3]);
            $nameById[(int)$m[1]] = $m[2];
        }
        if (isset($rawById[9]))   $attrs['age_hours'] = $rawById[9];
        if (isset($rawById[5]))   $attrs['realloc']   = $rawById[5];
        if (isset($rawById[197])) $attrs['pending']   = $rawById[197];
        if (isset($rawById[199])) $attrs['crc']       = $rawById[199];
        foreach ([241, 246, 225] as $id) {
            if (!isset($rawById[$id])) continue;
            $unit = self::writesUnit($nameById[$id] ?? '');
            if ($unit === 0) continue;
            $wr = $rawById[$id] * $unit;
            if ($wr > 0 && $wr < 5.0e15) $attrs['written'] = $wr;
            break;
        }

        if (preg_match('/^SATA Version is:.*?([\d.]+)\s*Gb\/s(?:\s*\(current:\s*([\d.]+)\s*Gb\/s\))?/mi', $out, $lm)) {
            $max = $lm[1];
            $cur = (isset($lm[2]) && $lm[2] !== '') ? $lm[2] : $max;
            $attrs['link_max'] = $max;
            $attrs['link_cur'] = $cur;
            $attrs['link_ok']  = ((float)$cur >= (float)$max);
        }

        if (preg_match('/^\s*(?:194|190)\s+.*?\s-\s+(\d+)/im', $out, $mt)) {
            $attrs['temp'] = (int)$mt[1];
        }

        if ($attrs['age_hours'] === null && $attrs['realloc'] === null
            && $attrs['pending'] === null && $attrs['crc'] === null
            && $attrs['temp'] === null && $attrs['written'] === null
            && $attrs['link_cur'] === null) {
            return null;
        }
        return $attrs;
    }

    private static function nvmePcieLink(string $devShort): ?array
    {
        $ctrl = preg_replace('/n\d+$/', '', $devShort);
        if ($ctrl === '' || strpos($ctrl, 'nvme') !== 0) return null;
        $base = '/sys/class/nvme/' . $ctrl . '/device/';
        $curS = trim((string)@file_get_contents($base . 'current_link_speed'));
        $maxS = trim((string)@file_get_contents($base . 'max_link_speed'));
        $curW = trim((string)@file_get_contents($base . 'current_link_width'));
        $maxW = trim((string)@file_get_contents($base . 'max_link_width'));
        if ($curS === '' || $curW === '') return null;

        $gen = static function (string $s): array {
            $gt = (float)$s;
            $map = ['2.5' => 'G1', '5' => 'G2', '8' => 'G3', '16' => 'G4', '32' => 'G5', '64' => 'G6'];
            $key = rtrim(rtrim(sprintf('%.1f', $gt), '0'), '.');
            return [$gt, $map[$key] ?? ($gt > 0 ? $key . 'GT' : '?')];
        };
        [$curGt, $curGen] = $gen($curS);
        [$maxGt, $maxGen] = ($maxS !== '') ? $gen($maxS) : [$curGt, $curGen];
        if ($maxW === '') $maxW = $curW;

        $ok = ($curGt >= $maxGt) && ((int)$curW >= (int)$maxW);
        return [
            'cur' => $curGen . ' x' . (int)$curW,
            'max' => $maxGen . ' x' . (int)$maxW,
            'ok'  => $ok,
        ];
    }

    private static function scrubScheduleForPools(array $pools): array
    {
        if (empty($pools)) return [];
        $now  = time();
        $for  = [array_keys($pools), (int)@filemtime('/etc/cron.d/root')];
        $last = json_decode((string)@file_get_contents(self::SCRUB_SCHED_CACHE), true);
        if (is_array($last['map'] ?? null) && ($last['for'] ?? null) === $for
            && ($now - (int)($last['ts'] ?? 0)) < self::SCRUB_SCHED_TTL) {
            return array_map('intval', $last['map']);
        }

        $cronText = '';
        foreach ((glob('/etc/cron.d/*') ?: []) as $f) {
            if (is_file($f)) { $c = @file_get_contents($f); if (is_string($c)) $cronText .= "\n" . $c; }
        }
        foreach (['/var/spool/cron/crontabs/root', '/etc/crontab'] as $f) {
            if (!is_file($f)) continue;
            $c = @file_get_contents($f);
            if (!is_string($c)) continue;
            foreach (preg_split('/\r?\n/', $c) as $ln) {
                if (stripos($ln, 'dynamix/scripts/') !== false && stripos($ln, 'scrub') !== false) continue;
                $cronText .= "\n" . $ln;
            }
        }

        $alias = [];
        foreach ($pools as $name => [$fs, $pool, $mount]) {
            foreach ([$name, $pool, trim($mount, '/'), $fs === 'zfs' ? self::zpoolName($pool, $mount) : ''] as $a) {
                if ($a !== '') $alias[strtolower((string)$a)] = $name;
            }
        }

        $sched = [];
        foreach (preg_split('/\r?\n/', $cronText) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#') continue;

            if (!preg_match('/^(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.+)$/', $line, $m)) continue;
            $fields = [$m[1], $m[2], $m[3], $m[4], $m[5]];
            $cmd    = $m[6];

            $targets = self::scrubTargetsFromCommand($cmd, $alias);
            if (empty($targets)) continue;
            $next = self::cronNextTs($fields, $now);
            if ($next === null) continue;
            foreach ($targets as $pool) {
                if (!isset($sched[$pool]) || $next < $sched[$pool]) $sched[$pool] = $next;
            }
        }

        self::atomicWrite(self::SCRUB_SCHED_CACHE, self::json(['ts' => $now, 'for' => $for, 'map' => $sched]));
        return $sched;
    }

    private static function scrubTargetsFromCommand(string $cmd, array $alias): array
    {
        $found = [];
        $scan = function (string $text) use (&$found, $alias) {
            $text = (string)preg_replace([
                '/(?<!\S)#.*$/m',
                '/(?:&|(?<!\S)\d)?>>?\s*&?[^\s;&|]+/',
                '/\bscrub\s+(?:status|cancel|-[sp])\b[^\n;&|]*/i',
            ], ' ', $text);

            $canon = function (string $cand) use ($alias) {
                $cand = trim($cand, " \t\"'");
                if (stripos($cand, '/mnt/') === 0) $cand = substr($cand, 5);
                return $alias[strtolower(trim($cand, '/'))] ?? null;
            };

            if (preg_match_all('#(?:zfs|btrfs)_scrub\s+start\s+([^\s;&|]+)#i', $text, $mm)) {
                foreach ($mm[1] as $p) { $c = $canon($p); if ($c !== null) $found[$c] = true; }
            }

            if (preg_match_all('/zpool\s+scrub\s+(?:-\S+\s+)*([^\s;&|]+)/i', $text, $mm)) {
                foreach ($mm[1] as $p) { $c = $canon($p); if ($c !== null) $found[$c] = true; }
            }

            if (preg_match_all('#btrfs\s+scrub\s+start[^\n;&|]*?/mnt/([^\s/;&|]+)#i', $text, $mm)) {
                foreach ($mm[1] as $p) { $c = $canon($p); if ($c !== null) $found[$c] = true; }
            }

            if (stripos($text, 'scrub') !== false
                && preg_match_all('#/mnt/([A-Za-z0-9_.\-]+)/?(?=[\s"\';&|)]|$)#', $text, $mm)) {
                foreach ($mm[1] as $p) { $c = $canon($p); if ($c !== null) $found[$c] = true; }
            }
        };

        $scan($cmd);

        if (stripos($cmd, 'user.scripts') !== false
            && preg_match('#(/boot/config/plugins/user\.scripts/scripts/[^\s"\']+/script)#', $cmd, $sm)) {
            $sf = $sm[1];
            if (is_file($sf)) { $body = @file_get_contents($sf); if (is_string($body)) $scan($body); }
        }

        return array_keys($found);
    }

    private static function cronNextTs(array $fields, int $from): ?int
    {
        if (count($fields) !== 5) return null;
        $min  = self::cronField($fields[0], 0, 59);
        $hour = self::cronField($fields[1], 0, 23);
        $dom  = self::cronField($fields[2], 1, 31);
        $mon  = self::cronField($fields[3], 1, 12);
        $dowF = $fields[4];
        $dow  = self::cronField($dowF, 0, 7);
        if ($min === null || $hour === null || $dom === null || $mon === null || $dow === null) return null;
        if (isset($dow[7])) { $dow[0] = true; }
        $domRestricted = (trim($fields[2]) !== '*');
        $dowRestricted = (trim($dowF) !== '*');

        $t = (intdiv($from, 60) + 1) * 60;
        $limit = $from + 366 * 86400;
        while ($t <= $limit) {
            [$mo, $dm, $dw, $hr, $mn] = array_map('intval', explode(' ', date('n j w G i', $t)));

            $domOk = isset($dom[$dm]);
            $dowOk = isset($dow[$dw]);
            $dayOk = ($domRestricted && $dowRestricted) ? ($domOk || $dowOk)
                   : (($domRestricted ? $domOk : true) && ($dowRestricted ? $dowOk : true));

            if (!isset($mon[$mo]) || !$dayOk) {
                $t = mktime(0, 0, 0, $mo, $dm + 1, (int)date('Y', $t));
                continue;
            }
            if (!isset($hour[$hr])) { $t += 3600 - ($mn * 60); continue; }
            if (!isset($min[$mn]))  { $t += 60; continue; }
            return $t;
        }
        return null;
    }

    private static function cronField(string $f, int $lo, int $hi): ?array
    {
        $f = trim($f);
        if ($f === '') return null;
        $set = [];
        foreach (explode(',', $f) as $part) {
            $part = trim($part);
            if ($part === '') continue;
            $step = 1;
            if (strpos($part, '/') !== false) {
                [$part, $stepStr] = explode('/', $part, 2);
                $step = (int)$stepStr;
                if ($step < 1) return null;
            }
            if ($part === '*' || $part === '') {
                $start = $lo; $end = $hi;
            } elseif (strpos($part, '-') !== false) {
                [$a, $b] = explode('-', $part, 2);
                if (!is_numeric($a) || !is_numeric($b)) return null;
                $start = (int)$a; $end = (int)$b;
            } else {
                if (!is_numeric($part)) return null;
                $start = $end = (int)$part;
            }
            if ($start > $end) return null;
            for ($v = $start; $v <= $end; $v += $step) {
                if ($v >= $lo && $v <= $hi) $set[$v] = true;
            }
        }
        return $set ?: null;
    }

    private static function smartAttrsForDevices(array $devices, array $awake = []): array
    {
        $now = time();
        $awakeMap = array_fill_keys($awake, true);
        $cache = [];
        $raw = @file_get_contents(self::SMART_ATTRS_CACHE);
        $fromFlash = !is_string($raw) || $raw === '';
        if ($fromFlash) $raw = @file_get_contents(self::SMART_ATTRS_FLASH);
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded) && isset($decoded['d']) && is_array($decoded['d'])) {
                $cache = $decoded['d'];
                if ($fromFlash) {
                    foreach (array_keys($cache) as $k) {
                        if (strncmp((string)$k, 'id:', 3) !== 0) unset($cache[$k]);
                    }
                }
                if ((int)($decoded['_ver'] ?? 0) !== self::SMART_ATTRS_VER) {
                    foreach ($cache as &$e) { if (is_array($e)) $e = ['ts' => 0, 'read' => $e['read'] ?? $e['ts'] ?? 0] + $e; }
                    unset($e);
                }
            }
        }

        $result  = [];
        $dirty   = false;
        $learned = false;
        $view = static function (array $e): ?array {
            if (!is_array($e['attrs'] ?? null) || empty($e['stale'])) return $e['attrs'] ?? null;
            return ['temp' => null, 'read' => empty($e['asleep']) ? (int)($e['read'] ?? $e['ts']) : null] + $e['attrs'];
        };
        foreach (array_unique($devices) as $dev) {
            if ($dev === '') continue;
            $id  = self::byId($dev);
            $key = $id !== '' ? 'id:' . $id : 'dev:' . $dev;
            if (isset($cache[$dev])) {
                if (!isset($cache[$key])) $cache[$key] = $cache[$dev];
                unset($cache[$dev]);
                $dirty = true;
            }
            $entry = $cache[$key] ?? null;
            $ttl   = (is_array($entry) && !empty($entry['miss'])) ? self::SMART_MISS_TTL : self::SMART_ATTRS_TTL;
            if (isset($awakeMap[$dev]) && is_array($entry) && (!empty($entry['asleep']) || !empty($entry['stale']))) $ttl = 60;
            if (is_array($entry) && isset($entry['ts']) && ($now - (int)$entry['ts']) < $ttl) {
                $result[$dev] = $view($entry);
                continue;
            }
            $prev  = (is_array($entry) && isset($entry['attrs']) && is_array($entry['attrs'])) ? $entry['attrs'] : null;
            $attrs = self::parseSmartctl($dev);
            $sleep = isset($awakeMap[$dev]) ? [] : ['asleep' => true];
            if ($attrs !== null) {
                if ($prev === null) $learned = true;
                $cache[$key] = ['ts' => $now, 'attrs' => $attrs];
            } elseif ($prev !== null) {
                $cache[$key] = ['ts' => $now, 'read' => $entry['read'] ?? $entry['ts'] ?? 0, 'attrs' => $prev, 'stale' => true] + $sleep;
            } else {
                $cache[$key] = ['ts' => $now, 'attrs' => null, 'miss' => true] + $sleep;
            }
            $result[$dev] = $view($cache[$key]);
            $dirty = true;
        }

        if ($dirty || ($fromFlash && $cache)) {
            foreach ($cache as $dev => $entry) {
                if (!is_array($entry) || ($now - (int)($entry['ts'] ?? 0)) > 2592000) unset($cache[$dev]);
            }
            $payload = self::json(['_ver' => self::SMART_ATTRS_VER, 'd' => $cache]);
            if ($payload !== '' && ($fromFlash || $payload !== $raw)) {
                self::atomicWrite(self::SMART_ATTRS_CACHE, $payload);
                if ($learned) self::flushSmartCache();
            }
        }
        return $result;
    }

    public static function flushSmartCache(): void
    {
        $ram = @file_get_contents(self::SMART_ATTRS_CACHE);
        if (!is_string($ram) || $ram === '') return;
        if ($ram === @file_get_contents(self::SMART_ATTRS_FLASH)) return;
        self::atomicWrite(self::SMART_ATTRS_FLASH, $ram);
    }

    private static function isFlash(array $d): bool
    {
        return ($d['kind'] ?? '') === 'boot' && ($d['boot_pool'] ?? '') === '';
    }

    public static function collectSmart(): void
    {
        $awake = [];
        foreach ([false, true] as $tool) {
            self::$toolMode = $tool;
            foreach (self::devices() as $d) {
                if (!empty($d['spun']) && !empty($d['device']) && empty($d['not_installed']) && !self::isFlash($d)) $awake[] = (string)$d['device'];
            }
        }
        self::$toolMode = false;
        if ($awake) self::smartAttrsForDevices($awake, $awake);
    }

    private static function smartVerdict(?array $a, bool $acked = false): array
    {
        if (!is_array($a)) return ['', 'na'];
        $age  = $a['age_hours'];
        $rea  = $a['realloc'];
        $pen  = $a['pending'];
        $crc  = $a['crc'];
        $wear = $a['wear_pct'];

        if ($pen !== null && $pen > 0)     return ['Replace soon', 'critical'];
        if ($rea !== null && $rea > 10)    return ['Replace soon', 'critical'];
        if ($rea !== null && $rea > 0)     return ['Aging', 'warning'];
        if ($wear !== null && $wear >= 90) return ['Replace soon', 'critical'];
        if ($wear !== null && $wear >= 75) return ['Aging', 'warning'];
        if ($crc !== null && $crc > 100 && !$acked) return ['Check cable', 'warning'];
        if ($age !== null && $age > 43800) return ['Aging', 'warning'];
        if ($age === null && $rea === null && $pen === null && $crc === null) return ['', 'na'];
        return ['Healthy', 'ok'];
    }

    private static function unraidDateFormat(): string
    {
        static $cached = null;
        if ($cached !== null) return $cached;

        $cfg = @parse_ini_file('/boot/config/plugins/dynamix/dynamix.cfg', true);
        $fmt = is_array($cfg) ? (string)($cfg['display']['date'] ?? '') : '';
        if ($fmt === '') return $cached = 'Y/m/d';

        if (strpos($fmt, '%') !== false) {

            $fmt = strtr($fmt, [
                '%Y' => 'Y', '%y' => 'y',
                '%m' => 'm', '%-m' => 'n',
                '%d' => 'd', '%-d' => 'j', '%e' => 'j',
                '%B' => 'M', '%b' => 'M', '%h' => 'M',
                '%A' => '', '%a' => '',
                '%j' => '', '%u' => '', '%w' => '',
            ]);
            $fmt = preg_replace('/%-?\w/', '', $fmt);
        } else {

            $fmt = strtr((string)preg_replace('/[lDNw]/', '', $fmt), 'F', 'M');
        }

        $fmt = trim($fmt);
        $fmt = preg_replace('/^[\s,\/.\-]+/', '', $fmt);
        $fmt = preg_replace('/[\s,]+$/', '', $fmt);

        if ($fmt === '' || !preg_match('/[dejmnYy]/', $fmt)) return $cached = 'Y/m/d';
        return $cached = $fmt;
    }

    private static function scrubStatusForPools(array $pools): array
    {
        $now = time();
        $cache = [];
        $raw = @file_get_contents(self::SCRUB_CACHE);
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) $cache = $decoded;
        }

        $result = [];
        $dirty = false;
        foreach ($pools as $name => [$fs, $pool, $mount]) {
            $key = $name . '|' . $fs;
            $entry = $cache[$key] ?? null;
            if (is_array($entry) && isset($entry['ts']) && ($now - (int)$entry['ts']) < self::SCRUB_TTL) {
                $result[$name] = $entry['data'] ?? null;
                continue;
            }
            $data = self::scrubStatus($pool, $fs, $mount);
            $cache[$key] = ['ts' => $now, 'data' => $data];
            $result[$name] = $data;
            $dirty = true;
        }

        if ($dirty) {
            self::atomicWrite(self::SCRUB_CACHE, self::json($cache));
        }
        return $result;
    }

    public static function ownerModel(): array
    {
        $prev = self::$toolMode;
        self::$toolMode = !DiskViewerOwner::widget();
        $model = self::buildModel();
        self::$toolMode = $prev;
        return $model;
    }

    public static function spinDisk(string $name, string $id, string $direction): string
    {

        $debug = is_file('/boot/config/plugins/diskviewer/debug');
        $LOG = function (string $msg) use ($debug) {
            if (!$debug) return;
            @mkdir(self::CACHE_DIR, 0755, true);
            @file_put_contents(
                self::CACHE_DIR . '/spin.log',
                date('Y-m-d H:i:s') . ' ' . substr((string)preg_replace('/[^\x20-\x7e]/', '?', $msg), 0, 300) . "\n",
                FILE_APPEND
            );
        };

        if (!in_array($direction, ['up','down'], true)) {
            $LOG("FAIL invalid direction");
            return 'invalid direction';
        }

        self::$lsblkTtl = 0;
        $found = array_values(array_filter(self::devices(), static fn(array $d): bool => $d['name'] === $name && $d['ident_id'] === $id));
        if (count($found) !== 1) {
            $LOG('FAIL ' . count($found) . ' devices with the requested name and id');
            return 'disk not found, reload the page';
        }
        $match = $found[0];
        $LOG("ENTER name={$name} direction={$direction}");

        if (!empty($match['spin_disabled'])) {
            $LOG("FAIL spin_disabled name={$name} kind={$match['kind']} group={$match['group']}");
            return 'not available for this disk';
        }

        $devPath = (string)$match['device'];
        if ($devPath === '') {
            $LOG("FAIL empty devPath name={$name}");
            return 'no device';
        }
        $LOG("MATCH name={$name} kind={$match['kind']} group={$match['group']} device={$devPath}");

        if (!preg_match('#^/dev/[a-zA-Z0-9]+$#', $devPath)
            && !preg_match('#^[a-zA-Z0-9]+$#', $devPath)) {
            $LOG("FAIL devPath sanitize devPath={$devPath}");
            return 'invalid device';
        }
        if (strpos($devPath, '/dev/') !== 0) $devPath = '/dev/' . $devPath;

        $target = ($match['kind'] === 'unassigned') ? (string)($match['main_dev'] ?? '') : $name;
        if ($target === '') {
            $LOG("FAIL no emhttp name for name={$name}");
            return 'Unraid has no name for this disk';
        }

        $action  = $direction === 'up' ? 'up' : 'down';
        $emCmd   = 'cmdSpin' . $action . '=' . $target;
        $cmd     = '/usr/local/sbin/emcmd ' . escapeshellarg($emCmd);
        $LOG("EXEC emcmd cmd={$cmd}");
        @exec($cmd . ' >/dev/null 2>/dev/null', $o, $rc);
        $ok = ($rc === 0);
        $LOG("RESULT emcmd rc={$rc} ok=" . ($ok ? '1' : '0'));
        $LOG("EXIT name={$name} ok=" . ($ok ? '1' : '0'));
        return $ok ? '' : 'Unraid did not take the command';
    }

    public static function hideableDevices(bool $tool = false): array
    {
        $prev = self::$toolMode;
        self::$toolMode = $tool;
        $devices = self::devices();
        self::$toolMode = $prev;
        $count   = [];
        foreach ($devices as $d) { $g = (string)($d['group'] ?? ''); $count[$g] = ($count[$g] ?? 0) + 1; }
        $out = [];
        foreach ($devices as $d) {
            $byid = (string)($d['byid'] ?? '');
            if ($byid === '') continue;
            $kind  = (string)($d['kind'] ?? '');
            $group = (string)($d['group'] ?? '');
            if ($kind === 'unassigned') {
                $cat = 'unassigned';
            } elseif ($kind === 'pool' && ($count[$group] ?? 0) < 2) {
                $cat = 'pool';
            } else {
                continue;
            }
            $size = (int)($d['size'] ?? 0);
            $out[] = [
                'byid'   => $byid,
                'name'   => (string)($d['name'] ?? ''),
                'size_h' => self::humanBytes($size),
                'cat'    => $cat,
            ];
        }
        usort($out, function($a, $b) {
            if ($a['cat'] !== $b['cat']) return $a['cat'] === 'unassigned' ? -1 : 1;
            return strnatcasecmp($a['name'], $b['name']);
        });
        return $out;
    }

    public function run(): void
    {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-cache, no-store, must-revalidate');

        $tool = self::param($_GET, 'tool') === '1';
        try {
            switch (self::param($_GET, 'action', 'state')) {
                case 'state':
                    $model = self::buildModel();
                    if (DiskViewerOwner::widget()) self::writeHeaderCache($model);
                    echo self::json($model);
                    return;

                case 'tool_overview':

                    self::$toolMode = self::$power = true;
                    $model = self::buildModel();
                    self::$toolMode = self::$power = false;
                    if (!DiskViewerOwner::widget()) self::writeHeaderCache($model);

                    $devList   = [];
                    $awakeList = [];
                    $poolMap   = [];
                    foreach (($model['sections'] ?? []) as $sec) {
                        $array = ($sec['id'] ?? '') === 'array';
                        $boot  = ($sec['id'] ?? '') === 'boot';
                        foreach (($sec['tiles'] ?? []) as $t) {
                            $fs = strtolower((string)($t['fs'] ?? ''));
                            if (!$array && ($fs === 'btrfs' || $fs === 'zfs') && !empty($t['name'])
                                && (!empty($t['is_summary']) || (empty($t['is_parity']) && empty($t['is_pool_member'])))) {
                                $pool = ($boot && ($t['boot_pool'] ?? '') !== '') ? (string)$t['boot_pool'] : (string)$t['name'];
                                $poolMap[(string)$t['name']] = [$fs, $pool, $boot ? '/boot' : ''];
                            }
                            if (!empty($t['is_summary'])) continue;

                            $dev = (string)($t['device'] ?? '');
                            if ($dev !== '' && !self::isFlash($t)) {
                                $devList[] = $dev;
                                if (!empty($t['spun'])) $awakeList[] = $dev;
                            }
                        }
                    }
                    $smartMap = self::smartAttrsForDevices($devList, $awakeList);
                    $scrubMap = self::scrubStatusForPools($poolMap);
                    $schedMap = self::scrubScheduleForPools($poolMap);

                    $dateFmt  = self::unraidDateFormat();

                    if (!empty($model['sections']) && is_array($model['sections'])) {
                        foreach ($model['sections'] as &$secRef) {
                            if (empty($secRef['tiles']) || !is_array($secRef['tiles'])) continue;
                            foreach ($secRef['tiles'] as &$tRef) {

                                $scrub = $scrubMap[(string)($tRef['name'] ?? '')] ?? null;
                                $tRef['scrub_last_ts'] = $scrub['last_ts'] ?? null;
                                $tRef['scrub_last_fmt'] = !empty($scrub['last_ts'])
                                    ? date($dateFmt, (int)$scrub['last_ts']) : null;
                                $tRef['scrub_frag']    = $scrub['frag'] ?? null;
                                $tRef['scrub_next_ts'] = $schedMap[(string)($tRef['name'] ?? '')] ?? null;

                                if (!empty($tRef['is_summary'])) {
                                    $tRef['smart_attrs'] = null;
                                    $tRef['verdict'] = '';
                                    $tRef['verdict_sev'] = 'na';
                                    continue;
                                }
                                $dev = (string)($tRef['device'] ?? '');
                                $attrs = $smartMap[$dev] ?? null;
                                $tRef['smart_attrs'] = $attrs;
                                $tRef['crc_ack'] = self::smartAcked((string)(($tRef['kind'] ?? '') === 'unassigned' ? ($tRef['main_dev'] ?? '') : ($tRef['name'] ?? '')));
                                [$vLabel, $vSev] = self::smartVerdict($attrs, $tRef['crc_ack']);
                                $tRef['verdict'] = $vLabel;
                                $tRef['verdict_sev'] = $vSev;
                                $read = $attrs['read'] ?? null;
                                $tRef['smart_old'] = ($read !== null && !empty($tRef['spun']) && time() - $read > self::SMART_OLD_AFTER)
                                    ? date($dateFmt, $read) : null;
                            }
                            unset($tRef);
                        }
                        unset($secRef);
                    }

                    $totalSize = 0; $totalUsed = 0; $totalFree = 0;
                    $healthy = 0; $warning = 0; $critical = 0;
                    $hotTemp = -999; $hotName = '';
                    $rank = ['ok' => 0, 'warning' => 1, 'critical' => 2];

                    foreach (($model['sections'] ?? []) as $sec) {
                        $tiles = $sec['tiles'] ?? [];

                        $summary = null;
                        foreach ($tiles as $t) {
                            if (!empty($t['is_summary'])) { $summary = $t; break; }
                        }
                        foreach ($summary ? [$summary] : $tiles as $t) {
                            if (!empty($t['is_parity']) || !empty($t['is_pool_member']) || !empty($t['no_capacity'])) continue;
                            $totalSize += (int)($t['size'] ?? 0);
                            $totalUsed += (int)($t['used'] ?? 0);
                            $totalFree += (int)($t['free'] ?? 0);
                        }

                        foreach ($tiles as $t) {
                            if (!empty($t['is_summary'])) continue;
                            $smart = (string)($t['smart'] ?? 'unknown');
                            if ($smart === 'critical')      $critical++;
                            elseif ($smart === 'warning')   $warning++;
                            elseif ($smart === 'healthy')   $healthy++;

                            $rawT = $t['temp'] ?? '';
                            if ($rawT !== '' && $rawT !== '*' && $rawT !== '-') {
                                $n = (int)$rawT;
                                if ($n > $hotTemp) { $hotTemp = $n; $hotName = (string)($t['display_name'] ?? $t['name'] ?? ''); }
                            }
                        }
                    }

                    $model['overview'] = [
                        'total_size'    => $totalSize,
                        'total_used'    => $totalUsed,
                        'total_free'    => $totalFree,
                        'used_pct'      => round(self::usedPct($totalUsed, $totalFree), 1),
                        'healthy'       => $healthy,
                        'warning'       => $warning,
                        'critical'      => $critical,
                        'hottest_temp'  => $hotTemp > -999 ? $hotTemp : null,
                        'hottest_name'  => $hotName,
                        'device_count'  => (int)($model['total_devices'] ?? 0),
                        'missing_count' => (int)($model['missing_devices'] ?? 0),
                        'temp_unit'     => $model['cfg']['temp_unit'] ?? 'C',
                    ];
                    echo self::json($model);
                    return;

                case 'speeds':

                    self::$toolMode     = $tool;
                    self::$activityLive = $tool || self::param($_GET, 'act') === '1';
                    self::$light = true;
                    $devs = self::devices();
                    self::$toolMode = false; self::$activityLive = false; self::$light = false;
                    $out = [];
                    foreach ($devs as $d) {
                        $out[] = [
                            'name'       => (string)($d['name'] ?? ''),
                            'speed_bps'  => (int)($d['speed_bps'] ?? 0),
                            'speed_dir'  => (string)($d['speed_dir'] ?? ''),
                            'read_bps'   => (int)($d['read_bps'] ?? 0),
                            'write_bps'  => (int)($d['write_bps'] ?? 0),
                            'spun'       => (bool)($d['spun'] ?? false),
                            'errors'     => (int)($d['errors'] ?? 0),
                            'is_parity'  => (bool)($d['is_parity'] ?? false),
                            'activity'   => $d['activity'] ?? null,
                            'rotational' => (string)($d['rotational'] ?? ''),
                        ];
                    }
                    echo self::json($out);
                    return;

                case 'spin':

                    if (!self::validateCsrf()) {
                        http_response_code(403);
                        echo json_encode(['ok' => false, 'error' => 'bad csrf token']);
                        return;
                    }
                    self::$toolMode = $tool;
                    $cfgAll = self::config();
                    if (empty($cfgAll['enable_spin_button'])) {
                        echo json_encode(['ok' => false, 'error' => 'spin button disabled in settings']);
                        return;
                    }
                    $dir = self::param($_POST, 'direction');
                    if (!in_array($dir, ['up','down'], true)) {
                        echo json_encode(['ok' => false, 'error' => 'invalid direction']);
                        return;
                    }
                    $err = self::spinDisk(self::param($_POST, 'name'), self::param($_POST, 'id'), $dir);
                    echo json_encode($err === '' ? ['ok' => true] : ['ok' => false, 'error' => $err]);
                    return;

                case 'hideable':
                    echo self::json(self::hideableDevices($tool));
                    return;

                default:
                    http_response_code(400);
                    echo json_encode(['error' => 'unknown action']);
            }
        } catch (\Throwable $e) {

            error_log('[diskviewer] ' . $e::class . ': ' . $e->getMessage()
                . ' @ ' . $e->getFile() . ':' . $e->getLine());
            http_response_code(500);
            echo json_encode(['error' => 'internal error']);
        }
    }
}

if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === 'diskviewer_api.php') {
    (new DiskViewerEndpoint())->run();
}
