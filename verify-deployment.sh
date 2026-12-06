#!/usr/bin/env bash
set -euo pipefail

API_BASE_URL="${API_BASE_URL:-http://127.0.0.1:8080}"
WEB_BASE_URL="${WEB_BASE_URL:-http://127.0.0.1:5173}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-laundrylab}"
DB_USER="${DB_USER:-root}"
KEYCHAIN_SERVICE="${KEYCHAIN_SERVICE:-Mysql@localhost:3306}"
failed=0
check_http() {
  local label="$1" url="$2" expected="$3" actual
  actual="$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' "$url" 2>/dev/null)" || actual=000
  if [[ "$actual" == "$expected" ]]; then echo "PASS $label (HTTP $actual)"; else echo "FAIL $label (HTTP $actual; 預期 $expected)"; failed=1; fi
}
check_http "前端首頁" "$WEB_BASE_URL/" 200
check_http "未登入 API 被拒絕" "$API_BASE_URL/api/auth/me" 401
db_password="${DB_PASSWORD:-}"
if [[ -z "$db_password" ]]; then db_password="$(security find-generic-password -s "$KEYCHAIN_SERVICE" -a "$DB_USER" -w 2>/dev/null)" || true; fi
if [[ -z "$db_password" ]]; then
  echo "FAIL 無法讀取資料庫密碼"; failed=1
else
  result="$(MYSQL_PWD="$db_password" mysql --protocol=TCP --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" --database="$DB_NAME" --batch --skip-column-names --execute="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'login_attempt'" 2>/dev/null)" || result=""
  if [[ "$result" == 1 ]]; then echo "PASS MySQL 可連線且遷移已完成"; else echo "FAIL MySQL 連線或遷移檢查"; failed=1; fi
fi
exit "$failed"
