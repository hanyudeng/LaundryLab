#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_DIR="$ROOT/.local-run"
KEY_FILE="$RUN_DIR/signal-api-key"
SOURCE="$ROOT/esp32-button/esp32-button.ino"
OUTPUT_DIR="$RUN_DIR/esp32-button-demo"

if [[ ! -s "$KEY_FILE" ]]; then
  echo "找不到訊號金鑰。請先執行 ./start.sh。" >&2
  exit 1
fi

read -r -p "Demo Wi-Fi 名稱：" wifi_ssid
read -r -s -p "Demo Wi-Fi 密碼：" wifi_password
printf '\n'
read -r -p "執行後端電腦的區域 IP（例如 192.168.1.100）：" backend_ip

if [[ -z "$wifi_ssid" || -z "$wifi_password" || ! "$backend_ip" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
  echo "Wi-Fi 名稱、密碼與有效的 IPv4 位址都必須提供。" >&2
  exit 1
fi

mkdir -p "$OUTPUT_DIR"
chmod 700 "$RUN_DIR" "$OUTPUT_DIR"
WIFI_SSID="$wifi_ssid" WIFI_PASSWORD="$wifi_password" BACKEND_IP="$backend_ip" \
  python3 - "$SOURCE" "$OUTPUT_DIR/esp32-button-demo.ino" "$KEY_FILE" <<'PY'
import json
import os
from pathlib import Path
import sys

source, output, key_file = map(Path, sys.argv[1:])
text = source.read_text()
values = {
    'WIFI_SSID': os.environ['WIFI_SSID'],
    'WIFI_PASSWORD': os.environ['WIFI_PASSWORD'],
    'SIGNAL_URL': f"http://{os.environ['BACKEND_IP']}:8080/api/signals",
    'SIGNAL_KEY': key_file.read_text().strip(),
}
for name, value in values.items():
    marker = {
        'WIFI_SSID': 'YOUR_WIFI_NAME',
        'WIFI_PASSWORD': 'YOUR_WIFI_PASSWORD',
        'SIGNAL_URL': 'http://192.168.1.100:8080/api/signals',
        'SIGNAL_KEY': 'YOUR_SIGNAL_API_KEY',
    }[name]
    text = text.replace(json.dumps(marker), json.dumps(value, ensure_ascii=False), 1)
output.write_text(text)
output.chmod(0o600)
PY
unset wifi_password
echo "已產生 $OUTPUT_DIR/esp32-button-demo.ino"
echo "此檔含 Wi-Fi 密碼與訊號金鑰；只在 Arduino IDE 開啟，勿提交到 Git。"
