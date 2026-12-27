<?php
/* ============================================================================
   DISK VIEWER
   Copyright (C) 2026-27 Lazaros Chalkidis
   License: GPLv3
   ========================================================================= */

declare(strict_types=1);

function dv_i18n_init(mixed $locale): void
{
    global $dv_i18n_file, $dv_i18n_messages;
    $dv_i18n_file     = '';
    $dv_i18n_messages = null;
    if (!is_string($locale) || !preg_match('/^[a-z]{2,3}_[A-Z]{2}$/D', $locale)) return;
    $file = dirname(__DIR__) . '/languages/' . $locale . '.js';
    if (is_readable($file)) $dv_i18n_file = $file;
}

function dv_i18n_messages(): array
{
    global $dv_i18n_file, $dv_i18n_messages;
    if (is_array($dv_i18n_messages)) return $dv_i18n_messages;
    $js   = empty($dv_i18n_file) ? '' : (string)@file_get_contents($dv_i18n_file);
    $from = strpos($js, '{');
    $to   = strrpos($js, '}');
    $all  = $from === false || $to === false ? null : json_decode(substr($js, $from, $to - $from + 1), true);
    return $dv_i18n_messages = is_array($all) ? array_filter($all, 'is_string') : [];
}

function dv_fill(string $text, array $params): string
{
    $fill = [];
    foreach ($params as $key => $value) $fill['{' . $key . '}'] = (string)$value;
    return $fill ? strtr($text, $fill) : $text;
}

function dv_t(string $message, array $params = []): string
{
    return dv_fill(dv_i18n_messages()[$message] ?? $message, $params);
}

function dv_e(string $message, array $params = []): string
{
    return htmlspecialchars(dv_t($message, $params), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function dv_h(string $message, array $html): string
{
    return dv_fill(dv_e($message), $html);
}

function dv_i18n_script(): string
{
    global $dv_i18n_file;
    static $printed = false;
    if ($printed) return '';
    $printed = true;
    $tag = static fn(string $path): string => '<script src="/plugins/diskviewer/' . $path . '?v=' . (int)@filemtime(dirname(__DIR__) . '/' . $path) . '"></script>';
    return (empty($dv_i18n_file) ? '' : $tag('languages/' . basename($dv_i18n_file))) . $tag('js/diskviewer-i18n.js');
}
