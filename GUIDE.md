# Disk Viewer, a short guide

Disk Viewer shows every disk of the server in one list: the array, the pools,
unassigned devices and the boot device. The list is a tile on the Dashboard,
and a wider table under Tools adds the SMART and scrub columns. This walks
through the parts that are not obvious the first time. The tables in the
middle say what each column and each number means.

## Finding it

The tile needs no finding, it is on the Dashboard once the plugin is
installed. The drive icon in its header opens the full page and the cog opens
the settings.

**Tools > Viewers Suite > Disk Viewer** is the full page.

Settings live separately, under **Settings > Disk Viewer Settings**, in two
tabs: Widget for the tile and Tool for the full page. The two share nothing.
A group you hide from the tile stays on the Tools page until you hide it
there as well. Each tab is a stack of sections, click a heading to open it.
Nothing is saved until you press **Apply**, and Apply saves the tab you are
on, so apply one tab before you move to the other. **Reset to Defaults** only
touches the tab you are on, and it waits for Apply too.

![Tools, Viewers Suite, Disk Viewer](mockups/01-where-it-lives.svg)

## The tile

Disks are listed in the groups Unraid keeps them in. Each group has a heading
with its name, the number of devices and the kind of redundancy:

- **ARRAY**. RAID 4 stands for one parity disk and RAID 6 for two. An array
  without parity has no such label.
- A group for every pool that has two or more devices, under the pool's own
  name, with the profile btrfs or ZFS reports: RAID 1, MIRROR, RAIDZ1 and so
  on.
- **POOL**, which gathers the pools that have a single device.
- **UNASSIGNED** and **BOOT**, both off until you turn them on in the
  settings.

![The Dashboard tile](mockups/02-the-tile.svg)

In ARRAY and in a pool of several disks the first row is the total: the size,
the free and the used space of the whole group, its speeds added together and
the worst thumb among its disks. The disks follow. In a pool they are called
Device 1, Device 2 and so on. Parity disks and the members of a pool show no
Free or Used of their own, the space belongs to the group. A disk without a
mounted filesystem, for example one that Unraid calls unmountable, shows only
its size and is left out of the total. POOL and UNASSIGNED have no total,
each disk there stands on its own.

The icon in front of a name says what the row is. A bolt is a disk that can
spin down, lit while it spins and grey while it sleeps. A chip is an NVMe
drive. A stack marks a total row and the boot device. A disk that is missing
has no icon.

Hover a disk name for its identification, the model and serial number with
the device name, as in the Identification column of Unraid's Main page. The
cog at the end of a row opens that disk's page in Unraid.

The handle under the list makes it shorter. Drag it up and the list keeps its
first rows in view and scrolls for the rest, drag it down to get them back.
With the keyboard, Tab goes to the handle and the up and down arrows move it.
**Drag step size (disks)** sets how many rows one step takes, and the height
is remembered in that browser.

On a narrow screen the tile drops columns to fit, in this order: Speed, FS,
Temp, then Free and the thumb.

The tile refreshes by itself, every 20 seconds unless you set another
interval from 5 to 100. The speeds move every 2 seconds. Everything stops
while the browser tab is in the background and while the tile is closed, and
catches up the moment you come back. With **Automatic refresh** off the tile
updates only when you press the refresh icon in its header or come back to
the browser tab.

If the server stops answering, the line under the title says so, for example
"No response since 14:02", and the rows keep their last values.

## The status bar and the header icon

Under the buttons of the tile, and in the same place on the Tools page, a bar
holds four symbols: disk errors, temperature, SMART and used space. They are
dimmed while all is well. When a disk crosses a limit its symbol lights up,
amber for a warning and red for critical, with the number of disks behind
it. Hover it for the list. A disk of a pool is listed with the pool in front,
as in "CACHE DEVICE 1", and the used space of a pool once, under the name of
the pool. Disk errors count as a warning there, whatever their number.

![The status bar and the header icon](mockups/03-status-bar-and-header-icon.svg)

The headings help in the same way. USED, TEMP and H in the tile take the
colour of the worst value under them, and on the Tools page so do Temp,
Health, Errors, Realloc, Pending, CRC and Link.

The icon in Unraid's header bar is the short form, in view from every page: a
small drive with a thermometer, a thumb and a percent sign around it. Each of
the three is green while its side is fine and turns amber or red with the
worst disk. The thumb points down for a critical state, the drive turns amber
when a disk has errors, and the thermometer blinks when a disk is 10% or more
above its critical temperature. Hover the icon for the list of what is wrong,
or for "All disks are OK". A click opens Main, the Dashboard, the Tools page
or the settings, whichever you chose under **Click action**. The icon is
refreshed every 30 seconds. When no answer comes, the thermometer, the thumb
and the percent sign turn grey and the tooltip says since when, as in "No
response since 14:02", with the last known list under it. The next answer
brings the colours back.

The header icon reports what the tile shows. A group you hid, or a device you
switched off under Device visibility, is left out of it. It belongs to the
Widget tab as long as the tile is on the Dashboard. Close the tile there and
the Tool tab takes over: its **Header indicator** and **Click action**
unlock, and the icon reports what the Tools page shows.

## The Tools page

The same disks, with room for what the tile leaves out. The table has twenty
columns and is about 1750 pixels wide. On a smaller window it scrolls
sideways, and its heading row stays in view while you scroll down. The first
drawing shows the left half and the second one the same rows further right.

![The Tools page, left half of the table](mockups/04-the-tools-page.svg)

![The SMART and scrub columns](mockups/05-smart-and-scrub-columns.svg)

The page refreshes every 10 seconds unless you set another interval, and the
speeds every 2. It rests while its browser tab is in the background. With
**Automatic refresh** off the speeds still move, and the rest of the table
stays as loaded until you reload the page.

## What the columns and the numbers mean

### On both pages

| Column | What it shows |
|--------|---------------|
| Disk | The name Unraid gives the disk. The members of a pool are numbered Device 1, Device 2 and so on. |
| FS | The filesystem, on total rows, single-disk pools and the boot device. "mixed" means the disks of the group do not all use the same one. |
| Size | Capacity in decimal units, so a disk sold as 8 TB reads 8 TB. A rounded figure has the exact one in a tooltip. |
| Free | Free space of the filesystem. |
| Used | Used space and its share of used and free space together, with a bar. |
| Speed | Data read and written per second, added together. The arrow follows the larger of the two: green and pointing up for reading, red and pointing down for writing. A total row compares all that its disks read with all that they write. |
| I/O % | The share of time the disk was busy since the previous reading, with a bar. At 100% it had work to do the whole time. Empty for a moment when the previous reading is more than five minutes old. |
| Temp | The temperature Unraid reports, in the unit set in Unraid's Display Settings. The limits that apply to the disk are in a tooltip. |
| Health, H in the tile | The thumb of Unraid's own SMART check. See Health and Verdict below. |
| Settings, S in the tile | The cog that opens the disk's page in Unraid. |

### What turns amber and what turns red

| Value | Green or plain | Amber | Red |
|-------|----------------|-------|-----|
| Used | below the warning percentage | from the warning percentage | from the critical percentage |
| Used and Free of an array disk, with **Custom free space (GB)** | from the warning figure up | under the warning figure | under the critical figure |
| I/O % of a spinning disk | up to 95 | above 95 | above 98 |
| I/O % of an SSD or NVMe drive | always blue | | |
| Temp | up to the warning limit | above the warning limit | above the critical limit |
| Errors | 0 | | any other number |
| Realloc | 0 | 1 to 10 | above 10 |
| Pending | 0 | 1 to 5 | above 5 |
| CRC | 0 to 100 | above 100, until acknowledged in Unraid | never |
| Link | the speed the drive supports | a lower speed | never |
| Wear % of an NVMe drive | below 75 | 75 to 89 | 90 and above |

Where the limits of Used, I/O % and Temp come from is under Colours and
limits.

### The SMART columns

These are on the Tools page only. For a SATA disk they are the raw values of
the SMART attributes named below, for an NVMe drive the values of its health
log.

| Column | What is counted | How to read it |
|--------|-----------------|----------------|
| Written | All the data written to the drive in its life. | A figure to know, not one to judge by. Many hard disks do not report it and show n/a. |
| Errors | The count in the Errors column of Unraid's Main page. For a device of a btrfs or ZFS pool, the pool's own error counters for that device are added to it. | 0 is the only good value. Anything else means Unraid or the pool had trouble reading or writing that disk. |
| Age/Hours | Power-on hours (attribute 9), also as years of 8760 hours. "3.5 y / 30.500 h" is 30500 hours, the dot separates the thousands. | Not coloured. Past 43800 hours, five years, the verdict turns to Aging. |
| Realloc | Reallocated sectors (attribute 5): bad sectors the drive has replaced with spare ones. | 0 on a healthy disk. A count that keeps growing means the surface is failing. n/a on NVMe. |
| Pending | Sectors the drive could not read and has not replaced yet (attribute 197). On NVMe the column carries Media and Data Integrity Errors. | 0 on a healthy disk. Any other number is data the drive cannot read right now. |
| CRC | UDMA CRC errors (attribute 199): data that arrived damaged between the drive and the controller. | A matter of the cable or the port, not of the disk. The drive never resets the count, so a number that stands still is an old problem and one that grows is a present one. n/a on NVMe. |
| Link | The speed of the connection. "S 6 Gb/s" is SATA at 6 Gb/s. "G3 x4" is an NVMe drive on PCIe generation 3 with 4 lanes. | When the link runs below what the drive supports both figures are shown, as in "S 3/6 Gb/s" or "G3x2/G4x4". Look at the cable, the port or the slot. |
| Wear %, next to the thumb | NVMe only: Percentage Used, the share of the drive's rated endurance already spent. | It only counts up, and it can pass 100. |
| Watts, under the temperature | NVMe only, with **Enable NVME power monitoring** set to Yes in Unraid's Disk Settings: the rated draw of the power state the drive is in. | A figure to know. It is not a measurement. |

### The Verdict column

The verdict is the plugin's own reading of the numbers in that row. The first
rule that fits decides.

| Order | When | Verdict |
|-------|------|---------|
| 1 | Pending above 0 | Replace soon |
| 2 | Realloc above 10 | Replace soon |
| 3 | Realloc from 1 to 10 | Aging |
| 4 | Wear at 90% or more | Replace soon |
| 5 | Wear from 75% to 89% | Aging |
| 6 | CRC above 100 and not acknowledged in Unraid | Check cable |
| 7 | More than 43800 power-on hours | Aging |
| 8 | None of the above | Healthy |

Replace soon is red, Aging and Check cable are amber, Healthy is green. A row
without SMART readings has no verdict.

A disk can be awake and give no readings any more, behind a USB adapter for
example. Its row keeps the last ones. Once they are more than a day old their
green turns plain, and a line under the verdict says when they were taken, as
in "read 13-11-2026". Amber and red stay as they are.

### The scrub columns

A scrub belongs to a pool, so these three sit on the total row of a pool, or
on the row of a single-disk pool. They read n/a on the ARRAY row and where the
filesystem is not btrfs or ZFS, and they are empty on the rows of member
disks.

| Column | What it shows |
|--------|---------------|
| Last scrub | The day of the last scrub, in Unraid's date format, or "today". "no scrub" when the pool never had one. |
| Next scrub | The next run of a scheduled scrub: the schedule set for the pool in Unraid, or a cron job or user script of your own that scrubs it. "today" and "tomorrow" follow the calendar, then come "in 6 days" and, from 60 days on, "in 3 mo". "soon" when its time has come. "no schedule" when none was found: the job or script has to name the pool, or its folder under /mnt, in so many words. |
| Frag | ZFS only: the fragmentation of the pool, as `zpool list` reports it. |

### Words in place of a number

| Word | Meaning |
|------|---------|
| sleep | The disk is spun down. In a SMART column it also means that no reading of that disk has been stored yet. |
| idle | The disk spins and no data is moving. |
| n/a | The value does not exist for this disk: the drive does not report it, or the column does not apply to it. |
| NOT INSTALLED or MISSING | A disk that is assigned in Unraid and is not there. |
| WARNING | In the SMART list of the status bar and in the list of the header icon: the thumb of that disk is amber. |
| FAILED | In the same lists: its thumb is red, most often because its SMART health check failed. |
| DISABLED | In the same lists: Unraid has disabled the disk, so its thumb is red. |

## Health and Verdict

The thumb and the verdict can disagree, because they come from two places.

The thumb is Unraid's opinion, the one its own Dashboard shows. It is red and
points down when Unraid has disabled the disk or marks it with a red ball,
and when the drive's SMART health check fails. It is amber when Unraid marks
the disk with a yellow ball, as it does while parity is being built or a disk
is being rebuilt, and when one of the attributes Unraid monitors has a count
above 0. Unless you changed the list in Unraid, those are reallocated
sectors, reported uncorrectable errors, pending sectors, offline
uncorrectable sectors and CRC errors. An amber thumb of that second kind goes
back to green once you acknowledge the warning: on Unraid's Dashboard, click
the thumb of the disk and choose Acknowledge.

A disk that gives no SMART data keeps a green thumb, as it does on Unraid's
Dashboard. So green says that nothing bad was reported, not that the disk was
checked. The Tools page shows the difference: a disk without SMART data reads
n/a under Verdict.

The verdict is the plugin's opinion, worked out from the numbers of the row
with the rules in the table above. Acknowledging a disk in Unraid changes one
thing in it: a CRC count above 100 stops being amber and no longer gives
Check cable.

So a disk with 24 reallocated sectors that you acknowledged months ago has a
green thumb and still reads Replace soon. And an NVMe drive at 78% wear reads
Aging next to a green thumb, since its own health check still passes.

One case is different. An unassigned device that Unraid keeps no SMART state
for takes its thumb from the verdict. When it has no SMART data at all, the
thumb is grey.

## Spinning disks up and down

With **Allow spin actions** on, as it is at first, the bolt of some disks is
a button. Point at it: it gets a box, and the row says what a click will do,
"Spin down SCRATCH now" or "Spin up SCRATCH". A click does it at once, there
is no second question.

![Which disks have a spin button](mockups/06-spin-buttons.svg)

Only single-disk pools and unassigned devices have the button. Array disks
and the members of a multi-disk pool are left to Unraid, their bolt only
shows the state. NVMe drives and the boot device have no bolt at all.

The pair of buttons on the POOL heading does the same for every disk of that
group, one after the other: the first spins them up, the second down.

The plugin does not touch the disk itself, it asks Unraid to spin it. If that
fails, the row says "Spin failed" with the reason for a few seconds. After a
click on the POOL heading a message names the disks that failed, as in "Spin
down failed for 2 of 3: MEDIA, SCRATCH".

## Sleeping disks

Disk Viewer does not wake a disk to read its temperature or its SMART values.
A disk that is spun down shows "sleep" for its speed and its temperature, and
its SMART columns keep the readings taken while it was last awake.

Those readings are collected in two ways. The Tools page reads a disk that is
awake at most once an hour. And every 15 minutes a small job in the
background reads the disks of the tile and of the Tools page that happen to
be awake, so the columns fill up without the page ever being opened. A disk
that has been asleep ever since the plugin was installed shows "sleep" in its
SMART columns until something else wakes it.

The USB flash drive of the boot device has no SMART values and is never
asked. Any other drive that is awake and never gave any is asked again every
15 minutes. One that gave them and stopped is asked every minute while the
Tools page is open.

The readings are kept in memory and copied to the flash drive when the array
stops, so they are back after a reboot. Each one is stored under the disk's
own id, such as its WWN, and not under its drive letter, and a disk that is
gone is dropped after 30 days.

## Choosing what is shown

Under **Display** each tab has a switch for every group: **Array section**,
**RAID groups** for the pools with several devices, **Pool section** for the
single-disk pools, **Unassigned section** and **Boot device**. The last two
start off.

Unassigned devices are found without any other plugin, and each is listed
under the label of its filesystem, or under its model when it has none. If
another disk has that name too, the name Unraid gives the device goes in
front, as in "DEV 2 (ST3000DM001)". One that is not mounted shows its size
and no Free or Used. The Unassigned Devices plugin is the way to mount them.

The boot device is the USB flash drive, or the internal boot pool on a server
that has one.

**Missing disks** keeps a row for a disk that is assigned in Unraid and is
not there, marked "NOT INSTALLED or MISSING", and the line under the title
counts it, as in "1 Not installed". It counts as critical: the SMART symbol
of the status bar turns red and the thumb of the header icon points down.
With the switch off the row and the warnings go away, so leave it on unless a
slot is empty on purpose.

**Device visibility** hides single devices. Every single-disk pool has a
switch there, and so has every unassigned device once **Unassigned section**
is on and applied. A device is remembered by its id, so it stays hidden after
a reboot and after it is plugged in again. **Rescan** reads the list again,
for a device connected while the page was open. Array disks, the members of a
pool and the boot device are not in the list, hide their group instead.

![The settings page](mockups/07-settings.svg)

## Colours and limits

Amber is a warning and red is critical, everywhere. Where the limits come
from depends on the value.

Used space follows **Space severity highlighting**:

- **Inherit from Unraid (default)** uses Unraid's warning and critical
  utilization thresholds: the pair set on the disk's own page, and for a disk
  without one the defaults under Settings > Disk Settings.
- **Custom thresholds (%)** uses the two percentages you type under it, 70
  and 90 at first, for every disk.
- **Custom free space (GB)** looks at the space a data disk of the array has
  left, whatever its size: amber under **Warning below (GB free)** and red
  under **Critical below (GB free)**, 150 and 75 at first. The Free value
  takes the colour too, the ARRAY total stays plain, and the lists of the
  status bar and of the header icon read "64 GB free" in place of a
  percentage. Pools, unassigned devices and the boot device keep Unraid's
  thresholds, as with Inherit.
- **Disabled** switches the colours of used space off, and its symbol in the
  status bar and the header icon stays quiet. It is meant for arrays that are
  filled one disk at a time on purpose.

The percentage is rounded to a whole number before it is compared, as on
Unraid's Dashboard, so with a limit of 90 a disk at 89.50% is red already.
Total rows and the lists of the status bar and of the header icon go by the
same number. With Inherit the total of a pool with several disks follows the
pair set on the pool's own page, and the ARRAY total the defaults.

A word on choosing the two figures in GB. Unraid stops picking a disk for new
files once its free space is under the **Minimum free space** of the share,
and the last file may take it a little further. Limits above that figure stay
lit on every full disk. For full disks to stay plain, set both under it by
more than the size of your largest files.

Temperature follows Unraid: the limits on the disk's own page, then for an
NVMe drive the ones its controller reports, then the SSD defaults for a solid
state drive, then the general defaults under Settings > Disk Settings. When
the controller of an NVMe drive does not answer, Unraid shows no colour for
it. Here the SSD defaults apply. A limit you set to 0 switches that colour
off, as it does in Unraid. The two limits are picked one by one, so a disk
can have a warning of its own and a default critical. Hover a temperature, in
the tile or on the Tools page, for the two limits of that disk and where each
one comes from.

Disk activity has a pair of its own, **Activity warning %** and **Activity
critical %**, 95 and 98 at first. They colour the bar of spinning disks only.

On the Widget tab, **Highlight pool disks by used %** paints the whole row of
a single-disk pool or an unassigned device when its used space crosses a
limit.

## Appearance

Both places follow the Unraid theme, light on White and Azure and dark on the
rest.

They follow the language too, the one set under Settings > Display Settings.
The plugin comes in English, Chinese (Simplified and Traditional), French,
German, Greek, Italian, Portuguese (Brazil and Portugal), Russian, Spanish and
Swedish, and shows English for any other. The names of disks and pools, the
units and the SMART terms are the same in all of them. This guide uses the
English names of the settings.

**Font size** makes the disk rows of a page smaller or larger. Headings stay
as they are.

A few switches trim what a row shows. **Filesystem badge** removes the FS
column of the tile, **Used column** the size next to the used percentage,
**Decimal in used %** the two decimals, so that "65.43%" becomes "65%",
**Disk activity bar** the bar with its percentage, and **Identification
tooltip** the tooltip of the name. **Status bar** removes the four symbols.

## What it reads and what it writes

Disk Viewer only reads. It writes nothing to a disk, and the one thing it
ever asks of a disk is to spin up or down when you click a bolt.

Most of what it shows is Unraid's own picture of the server: the state Unraid
keeps in memory, its settings and the disk counters of the system. On top of
that it runs `smartctl`, with the option that leaves a sleeping disk asleep,
and the status commands of `btrfs`, `zpool` and `nvme`, which report and
change nothing.

What it writes is small:

- Settings go to `/boot/config/plugins/diskviewer/diskviewer.cfg` on the
  flash drive, when you press Apply with something changed.
- The SMART readings are copied to the same folder when the array stops, and
  the first time a disk is read. Nothing is written there on a schedule.
- The schedule of the background job is one more file in that folder,
  written when the plugin is installed and again only if an update changes
  it.
- Working files go to `/tmp/diskviewer_cache`, which is in memory and starts
  empty after a reboot.

Removing the plugin deletes the stored SMART readings and the schedule, and
leaves the settings file where it is.
