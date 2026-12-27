<?php
/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

declare(strict_types=1);

final class DiskViewerOwner
{
    public const TILE_TITLE = 'Disk Viewer';

    public static function widget(): bool
    {
        static $open = null;
        if ($open !== null) return $open;
        $saved  = json_decode((string)@file_get_contents('/boot/config/dashboard_settings.json'), true);
        $closed = (is_array($saved) && is_string($saved['inactive_content'] ?? null)) ? explode(';', $saved['inactive_content']) : [];
        return $open = !in_array(md5(self::TILE_TITLE), $closed, true);
    }

    public static function theme(): string
    {
        $theme = $GLOBALS['display']['theme'] ?? '';
        return in_array($theme, ['black', 'white', 'azure', 'gray'], true) ? $theme : 'black';
    }

    public static function setting(string $key, string $default): string
    {
        static $cfg = null;
        if ($cfg === null) $cfg = @parse_ini_file('/boot/config/plugins/diskviewer/diskviewer.cfg') ?: [];
        $own = (self::widget() ? '' : 'TOOL_') . $key;
        return (string)($cfg[$own] ?? $cfg[$key] ?? $default);
    }
}
