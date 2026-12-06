#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-laundrylab}"
DB_USER="${DB_USER:-root}"
KEYCHAIN_SERVICE="${KEYCHAIN_SERVICE:-Mysql@localhost:3306}"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/.local-run/db-backups}"
db_password="${DB_PASSWORD:-}"
if [[ -z "$db_password" ]]; then
  db_password="$(security find-generic-password -s "$KEYCHAIN_SERVICE" -a "$DB_USER" -w)" || {
    echo "無法讀取資料庫密碼；尚未修改資料庫。" >&2; exit 1;
  }
fi
export MYSQL_PWD="$db_password"
mysql_args=(--protocol=TCP --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" --database="$DB_NAME" --batch --skip-column-names)
query() { mysql "${mysql_args[@]}" --execute="$1"; }

current_count="$(query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()")"
if [[ "$current_count" != "16" && "$current_count" != "17" ]]; then
  echo "預期目前版本有 16 或 17 張表，實際為 $current_count；拒絕遷移。" >&2; exit 1
fi
for table in user_account login_session machine wash_cycle machine_signal_log reminder_subscription notification_log line_account_link line_webhook_event_log issue_report audit_log; do
  [[ "$(query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = '$table'")" == "1" ]] || {
    echo "缺少 $table；拒絕遷移。" >&2; exit 1;
  }
done
for pair in 'machine signal_source' 'machine layout_x' 'wash_cycle started_at' 'notification_log line_retry_key' 'line_account_link follow_status'; do
  read -r table column <<< "$pair"
  [[ "$(query "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = '$table' AND column_name = '$column'")" == "1" ]] || {
    echo "資料庫版本不符：缺少 $table.$column；拒絕遷移。" >&2; exit 1;
  }
done
if [[ "$current_count" == "17" ]]; then
  [[ "$(query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'login_attempt'")" == "1" ]] || {
    echo "第 17 張表不是 login_attempt；拒絕遷移。" >&2; exit 1;
  }
  echo "login_attempt 已存在；無須遷移。"
  exit 0
fi
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
backup="$BACKUP_DIR/${DB_NAME}_before_login_attempt_$(date +%Y%m%d_%H%M%S).sql"
umask 077
mysqldump --protocol=TCP --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" \
  --single-transaction --routines --triggers "$DB_NAME" > "$backup"
[[ -s "$backup" ]] || { echo "備份失敗；尚未修改資料庫。" >&2; exit 1; }
mysql "${mysql_args[@]}" < "$ROOT/backend/sql/005_login_attempt.sql"
[[ "$(query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'login_attempt'")" == "1" ]] || {
  echo "遷移後驗證失敗；備份位於 $backup" >&2; exit 1;
}
echo "遷移完成：新增 login_attempt；備份位於 $backup"
