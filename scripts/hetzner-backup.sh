#!/usr/bin/env bash
# Nightly PostgreSQL backup script for Hetzner VPS (kollaborate database)
# Install cron (runs daily at 03:15 UTC):
#   chmod +x /opt/kollaboratev2/scripts/hetzner-backup.sh
#   (crontab -l 2>/dev/null; echo "15 3 * * * /opt/kollaboratev2/scripts/hetzner-backup.sh >> /var/log/kollaborate-backup.log 2>&1") | crontab -
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/kollaborate}"
DB_NAME="${DB_NAME:-kollaborate}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

echo "[$(date -u +%FT%TZ)] Starting pg_dump for ${DB_NAME} -> ${OUT_FILE}"
sudo -u postgres pg_dump --no-owner --no-privileges "${DB_NAME}" | gzip -9 > "${OUT_FILE}"
chmod 600 "${OUT_FILE}"

# Prune backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -type f -name "${DB_NAME}_*.sql.gz" -mtime "+${RETENTION_DAYS}" -delete

# Optional off-server upload if RCLONE_REMOTE is configured (e.g. RCLONE_REMOTE=r2:kollaborate-backups)
if [ -n "${RCLONE_REMOTE:-}" ] && command -v rclone >/dev/null 2>&1; then
  echo "[$(date -u +%FT%TZ)] Syncing to ${RCLONE_REMOTE}"
  rclone copy "${OUT_FILE}" "${RCLONE_REMOTE}"
fi

echo "[$(date -u +%FT%TZ)] Backup complete ($(du -h "${OUT_FILE}" | cut -f1))"
