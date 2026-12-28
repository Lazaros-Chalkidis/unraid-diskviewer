#!/bin/bash
# ============================================================================
# DISK VIEWER
# Copyright (C) 2026-27 Lazaros Chalkidis
# License: GPLv3
# =========================================================================

set -euo pipefail
cd "$(dirname "$0")"

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
    cat << 'USAGE'
Usage: ./build.sh [suffix] [stage] [local]

  ./build.sh                 release build, today's date, main branch
  ./build.sh a               letter suffix: 2026.01.15a
  ./build.sh a dev           dev build, dev branch
  ./build.sh "" local        local build, the .txz travels inside the .plg
  ./build.sh a dev local     dev and local

Output: packages/diskviewer-<version>.txz and diskviewer.plg
USAGE
    exit 0
fi

PLUGIN_NAME="diskviewer"
AUTHOR="Lazaros Chalkidis"
GIT_URL="https://github.com/Lazaros-Chalkidis/unraid-diskviewer"
PACKAGE_DIR_FINAL="packages"
PACKAGE_DIR_TEMP="package-temp"

if [[ ! -d source ]]; then
    echo "No source folder next to build.sh, nothing to build."
    exit 1
fi

BASE_VERSION=$(date +'%Y.%m.%d')
LETTER_SUFFIX="${1:-}"
STAGE_INPUT="${2:-}"
LOCAL_INSTALL="${3:-}"

if [[ "$STAGE_INPUT" == "local" ]]; then
    LOCAL_INSTALL="local"
    STAGE_INPUT=""
fi

STAGE_SUFFIX=""
if [[ -n "$STAGE_INPUT" && "$STAGE_INPUT" != "release" ]]; then
    STAGE_SUFFIX="-${STAGE_INPUT}"
fi
VERSION="${BASE_VERSION}${LETTER_SUFFIX}${STAGE_SUFFIX}"

if [[ "$LOCAL_INSTALL" == "local" ]]; then
    BRANCH="local"
    PLUGIN_URL_STRUCTURE=""
elif [[ "$STAGE_INPUT" == "dev" ]]; then
    BRANCH="dev"
    PLUGIN_URL_STRUCTURE="&gitURL;/raw/&branch;/packages/&name;-&version;.txz"
else
    BRANCH="main"
    PLUGIN_URL_STRUCTURE="&gitURL;/releases/download/&version;/&name;-&version;.txz"
fi

if [[ -f CHANGELOG.md ]]; then
    CHANGELOG_TITLE="$(grep -m1 '^# ' CHANGELOG.md | sed -E 's/^#[[:space:]]+//; s/[[:space:]]+$//' || true)"
    if [[ "$CHANGELOG_TITLE" != "Disk Viewer" ]]; then
        echo "CHANGELOG.md title is ${CHANGELOG_TITLE:-missing}, this build is Disk Viewer. Nothing was built."
        exit 1
    fi
    CHANGELOG_TOP="$(grep -m1 '^## ' CHANGELOG.md | sed -E 's/^## Version[[:space:]]+//; s/[[:space:]]+$//' || true)"
    if [[ "$BRANCH" == "main" && "$CHANGELOG_TOP" != "$VERSION" ]]; then
        echo "CHANGELOG.md top entry is ${CHANGELOG_TOP:-missing}, this build is ${VERSION}. Nothing was built."
        exit 1
    fi
    CHANGES_BLOCK="$(sed 's/]]>/]]\&gt;/g' CHANGELOG.md)"
else
    CHANGES_BLOCK="### ${VERSION}"
fi

echo "=============================================="
echo " DiskViewer build"
echo " Version : ${VERSION}"
echo " Branch  : ${BRANCH}"
echo "=============================================="

echo "Removing ${PACKAGE_DIR_TEMP} and ${PACKAGE_DIR_FINAL} in $(pwd)"
rm -rf "${PACKAGE_DIR_TEMP}" "${PACKAGE_DIR_FINAL}"
mkdir -p "${PACKAGE_DIR_TEMP}" "${PACKAGE_DIR_FINAL}"

PLUGIN_DEST="${PACKAGE_DIR_TEMP}/usr/local/emhttp/plugins/${PLUGIN_NAME}"
mkdir -p "${PLUGIN_DEST}"
cp -R source/* "${PLUGIN_DEST}/"
find "${PLUGIN_DEST}" \( -name '.DS_Store' -o -name '__MACOSX' -o -name '._*' \) -exec rm -rf {} +

echo "${VERSION}" > "${PLUGIN_DEST}/VERSION"

find "${PLUGIN_DEST}" -type d       -exec chmod 755 {} \;
find "${PLUGIN_DEST}" -type f       -exec chmod 644 {} \;
find "${PLUGIN_DEST}" -name "*.sh"  -exec chmod 755 {} \;
find "${PLUGIN_DEST}/event" -type f -exec chmod 755 {} \;

FILENAME="${PLUGIN_NAME}-${VERSION}"
PACKAGE_PATH="${PACKAGE_DIR_FINAL}/${FILENAME}.txz"

echo "Creating package: ${FILENAME}.txz ..."
if tar --version 2>/dev/null | grep -q GNU; then
    TAR_OWNER=(--owner=0 --group=0 --numeric-owner)
else
    TAR_OWNER=(--uid 0 --gid 0 --numeric-owner)
fi
tar "${TAR_OWNER[@]}" -C "${PACKAGE_DIR_TEMP}" -cJf "${PACKAGE_PATH}" usr
echo "Package: $(du -h "${PACKAGE_PATH}" | cut -f1)  ${PACKAGE_PATH}"

if command -v md5sum > /dev/null; then
    PACKAGE_MD5="$(md5sum "${PACKAGE_PATH}" | cut -d' ' -f1)"
elif command -v md5 > /dev/null; then
    PACKAGE_MD5="$(md5 -q "${PACKAGE_PATH}")"
else
    echo "Neither md5sum nor md5 found, cannot write the package checksum."
    exit 1
fi
echo "MD5: ${PACKAGE_MD5}"

DEFAULT_CFG=$(cat << 'CFGEOF'
DV_ACTIVE_TAB="widget"
REFRESH_ENABLED="1"
REFRESH_INTERVAL="20"
DRAG_STEP_ROWS="1"
ENABLE_SPIN_BUTTON="1"
SHOW_ARRAY="1"
SHOW_CACHE="1"
SHOW_POOLS="1"
SHOW_UNASSIGNED="0"
SHOW_BOOT_DEVICE="0"
SHOW_MISSING_DISKS="1"
SHOW_SECTION_INDICATORS="1"
SHOW_FS_BADGE="1"
SHOW_DECIMAL_PCT="1"
SHOW_USED_COLUMN="1"
SHOW_ID_TOOLTIP="1"
SHOW_ACTIVITY="1"
ACTIVITY_WARN_PCT="95"
ACTIVITY_CRIT_PCT="98"
POOL_HIGHLIGHT_USED="0"
FONT_SIZE="default"
SPACE_SEVERITY_MODE="inherit"
SPACE_WARNING_PCT="70"
SPACE_CRITICAL_PCT="90"
SPACE_WARNING_GB="150"
SPACE_CRITICAL_GB="75"
HIDDEN_DEVICES=""
HEADER_SHOW_BADGE="1"
HEADER_CLICK_ACTION="main"
TOOL_REFRESH_ENABLED="1"
TOOL_REFRESH_INTERVAL="10"
TOOL_ENABLE_SPIN_BUTTON="1"
TOOL_SHOW_ARRAY="1"
TOOL_SHOW_CACHE="1"
TOOL_SHOW_POOLS="1"
TOOL_SHOW_UNASSIGNED="0"
TOOL_SHOW_BOOT_DEVICE="0"
TOOL_SHOW_SECTION_INDICATORS="1"
TOOL_SHOW_MISSING_DISKS="1"
TOOL_SHOW_DECIMAL_PCT="1"
TOOL_SHOW_USED_COLUMN="1"
TOOL_SHOW_ID_TOOLTIP="1"
TOOL_SHOW_ACTIVITY="1"
TOOL_ACTIVITY_WARN_PCT="95"
TOOL_ACTIVITY_CRIT_PCT="98"
TOOL_FONT_SIZE="default"
TOOL_SPACE_SEVERITY_MODE="inherit"
TOOL_SPACE_WARNING_PCT="70"
TOOL_SPACE_CRITICAL_PCT="90"
TOOL_SPACE_WARNING_GB="150"
TOOL_SPACE_CRITICAL_GB="75"
TOOL_HIDDEN_DEVICES=""
TOOL_HEADER_SHOW_BADGE="1"
TOOL_HEADER_CLICK_ACTION="main"
CFGEOF
)

if [[ "$LOCAL_INSTALL" == "local" ]]; then
    if base64 --help 2>/dev/null | grep -q -- "-w"; then
        PACKAGE_B64="$(base64 -w 0 "${PACKAGE_PATH}")"
    else
        PACKAGE_B64="$(base64 < "${PACKAGE_PATH}" | tr -d '\n')"
    fi
    PLG_PACKAGE_TYPE=' Type="base64"'
    PLG_PACKAGE_SOURCE="<INLINE>${PACKAGE_B64}</INLINE>"
else
    PLG_PACKAGE_TYPE=''
    PLG_PACKAGE_SOURCE='<URL>&pluginURL;</URL>'
fi

echo "Generating ${PLUGIN_NAME}.plg (${BRANCH} target)..."

cat > "${PLUGIN_NAME}.plg" << EOF
<?xml version='1.0' standalone='yes'?>
<!DOCTYPE PLUGIN [
 <!ENTITY name      "${PLUGIN_NAME}">
 <!ENTITY author    "${AUTHOR}">
 <!ENTITY version   "${VERSION}">
 <!ENTITY branch    "${BRANCH}">
 <!ENTITY gitURL    "${GIT_URL}">
 <!ENTITY pluginURL "${PLUGIN_URL_STRUCTURE}">
 <!ENTITY selfURL   "&gitURL;/raw/&branch;/&name;.plg">
 <!ENTITY md5       "${PACKAGE_MD5}">
 <!ENTITY launch    "Settings/DiskViewerSettings">
]>

<PLUGIN name="&name;" Title="Disk Viewer" author="&author;" version="&version;"
        pluginURL="&selfURL;" launch="&launch;"
        icon="img/diskviewerplugin.png"
        min="7.2.0"
        support="https://github.com/Lazaros-Chalkidis/unraid-diskviewer/issues">

<DESCRIPTION>
<![CDATA[
A compact dashboard widget that replaces Unraid's per-pool disk widgets with a single grid of all array, pool, and unassigned devices. Adds a full-page Tools view with detailed SMART, temperature, and capacity columns. Ideal for servers with many disks.
]]>
</DESCRIPTION>

<CHANGES>
<![CDATA[
${CHANGES_BLOCK}
]]>
</CHANGES>

<FILE Name="/boot/config/plugins/&name;/&name;-&version;.txz"${PLG_PACKAGE_TYPE} Run="upgradepkg --reinstall --install-new">
  ${PLG_PACKAGE_SOURCE}
  <MD5>&md5;</MD5>
</FILE>

<FILE Run="/bin/bash">
<INLINE>
[ -f /var/lib/pkgtools/packages/&name;-&version; ] || exit 0
STAMP=\$(date +%Y-%m-%d,%T)
for pkg in /var/lib/pkgtools/packages/&name;-[0-9]*; do
  if [ ! -f "\$pkg" ] || [ "\${pkg##*/}" = "&name;-&version;" ]; then continue; fi
  mv "\$pkg" "\$pkg-upgraded-\$STAMP" || continue
  removepkg "\${pkg##*/}-upgraded-\$STAMP" | grep -v "Skipping\.\|Removing files:"
done
for txz in /boot/config/plugins/&name;/&name;-[0-9]*.txz; do
  if [ ! -f "\$txz" ] || [ "\${txz##*/}" = "&name;-&version;.txz" ]; then continue; fi
  if rm -f "\$txz"; then echo "Removed old package \${txz##*/}"; else echo "Could not remove old package \${txz##*/}"; fi
done
</INLINE>
</FILE>

<FILE Run="/bin/bash">
<INLINE>
CFG=/boot/config/plugins/&name;/&name;.cfg
if [ ! -f "\$CFG" ]; then
  mkdir -p /boot/config/plugins/&name;
  cat > "\$CFG.tmp" &lt;&lt; "CFGEOF"
${DEFAULT_CFG}
CFGEOF
  mv "\$CFG.tmp" "\$CFG"
fi
</INLINE>
</FILE>

<FILE Run="/bin/bash">
<INLINE>
chown root:root /usr /usr/local /usr/local/emhttp /usr/local/emhttp/plugins
chown -R root:root /usr/local/emhttp/plugins/&name;
find /usr/local/emhttp/plugins/&name; -type d -exec chmod 755 {} \;
find /usr/local/emhttp/plugins/&name; -type f -exec chmod 644 {} \;
find /usr/local/emhttp/plugins/&name; -name "*.sh"   -exec chmod 755 {} \;
find /usr/local/emhttp/plugins/&name;/event -type f -exec chmod 755 {} \; 2>/dev/null

mkdir -p /tmp/diskviewer_cache
chmod 755 /tmp/diskviewer_cache
rm -f /tmp/diskviewer_cache/header_count /tmp/diskviewer_cache/header_names /tmp/diskviewer_cache/header_temp /tmp/diskviewer_cache/header_temp_blink /tmp/diskviewer_cache/header_health /tmp/diskviewer_cache/header_util /tmp/diskviewer_cache/header_errors /tmp/diskviewer_cache/header_issues
rm -f /tmp/diskviewer_cache/scrub_status.json /tmp/diskviewer_cache/scrub_sched.json

CFG=/boot/config/plugins/&name;/&name;.cfg
if [ -f "\$CFG" ]; then
    if [ "\$(stat -c %a "\$CFG" 2>/dev/null)" != "644" ]; then chmod 644 "\$CFG" 2>/dev/null; fi
fi

if grep -qs "mdState=\"STARTED\"" /var/local/emhttp/var.ini; then
    php -r "require_once '/usr/local/emhttp/plugins/&name;/include/diskviewer_api.php'; DiskViewerEndpoint::writeHeaderCache(DiskViewerEndpoint::ownerModel());" >/dev/null 2>/dev/null
fi

/usr/local/emhttp/plugins/&name;/scripts/cron_register.sh
JOB=\$?

echo ""
echo "----------------------------------------------------"
echo " &name; (&branch; build) installed successfully."
echo " Version : &version;"
echo " Settings: Settings > Disk Viewer Settings"
if [ "\$JOB" -ne 0 ]; then echo " Warning : background SMART job not registered, the next boot tries again"; fi
echo "----------------------------------------------------"
echo ""
</INLINE>
</FILE>

<FILE Run="/bin/bash" Method="remove">
<INLINE>
for pkg in /var/lib/pkgtools/packages/&name;-[0-9]*; do
  if [ -f "\$pkg" ]; then removepkg "\${pkg##*/}"; fi
done
rm -rf /usr/local/emhttp/plugins/&name;
rm -rf /tmp/diskviewer_cache

rm -f /boot/config/plugins/&name;/smart_attrs.json
rm -f /boot/config/plugins/&name;/&name;.cron
rm -f /boot/config/plugins/&name;/&name;.cfg.bak
rm -f /boot/config/plugins/&name;/&name;-*.txz
rm -f /boot/config/plugins/&name;/&name;-*.txz.b64

echo ""
echo "----------------------------------------------------"
echo " &name; has been removed."
echo " Your settings were kept at /boot/config/plugins/&name;"
echo "----------------------------------------------------"
echo ""
</INLINE>
</FILE>

</PLUGIN>
EOF

rm -rf "${PACKAGE_DIR_TEMP}"

if command -v xmllint > /dev/null; then
    xmllint --noout "${PLUGIN_NAME}.plg"
    echo "${PLUGIN_NAME}.plg is well-formed."
else
    echo "xmllint not found, ${PLUGIN_NAME}.plg was not checked."
fi

echo ""
echo "Build complete"
echo "   Package : ${PACKAGE_PATH}  ($(du -h "${PACKAGE_PATH}" | cut -f1))"
echo "   PLG     : ${PLUGIN_NAME}.plg"
echo "   MD5     : ${PACKAGE_MD5}"
echo "   Version : ${VERSION}"
echo "   Branch  : ${BRANCH}"
echo ""
