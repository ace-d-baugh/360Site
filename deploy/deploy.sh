#!/usr/bin/env bash
# Run on the VPS:  sudo ./deploy.sh site.zip /path/to/webroot
# Copies the new site over the old one. Nothing is deleted, so /lizvitation, /finecode
# and /fineart stay, and the whole old webroot is archived first.
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: $0 site.zip webroot" >&2; exit 1; }
zip=$(realpath "$1"); root=$(realpath "$2")
[ -f "$root/index.html" ] || [ -f "$root/index.php" ] || { echo "No site found in $root" >&2; exit 1; }

backup="$HOME/site-backup-$(date +%Y%m%d-%H%M%S).tar.gz"
tar -czf "$backup" -C "$root" .
echo "Backup: $backup"

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
unzip -q "$zip" -d "$tmp"
[ -f "$tmp/index.html" ] || { echo "Zip has no index.html" >&2; exit 1; }
chmod -R u=rwX,go=rX "$tmp"
cp -r "$tmp/." "$root/"
[ -f "$root/index.php" ] && echo "NOTE: $root/index.php exists. Make sure Nginx lists index.html first."
echo "Done. To undo: sudo tar -xzf $backup -C $root"
