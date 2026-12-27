<?php
/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

header('Content-Type: application/json');
header('Cache-Control: no-cache');

require_once __DIR__ . '/diskviewer_api.php';

if (DiskViewerOwner::setting('HEADER_SHOW_BADGE', '1') === '0') {
    $state = [
        'count'           => 0,
        'names'           => [],
        'temp_severity'   => 'off',
        'temp_blink'      => false,
        'health_severity' => 'off',
        'util_severity'   => 'off',
        'errors_severity' => 'off',
        'disk_issues'     => [],
    ];
} else {
    $state = DiskViewerEndpoint::headerState();
}

$state['click_action'] = DiskViewerEndpoint::clampHeaderClickAction(DiskViewerOwner::setting('HEADER_CLICK_ACTION', 'main'));
echo DiskViewerEndpoint::json($state);
