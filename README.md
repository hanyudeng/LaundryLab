# LaundryLab

## 本機啟動與停止

在專案目錄執行 `./start-secure.sh`，將啟動時顯示的 HTTPS 網址提供給組員；網站仍在本機執行，電腦必須保持開機和連網。`./start.sh` 只供本機開發，網址是 `http://127.0.0.1:5173/`。結束時執行 `./stop.sh`。啟動腳本會從 macOS 鑰匙圈讀取 MySQL 密碼，確認資料庫有目前版本的 17 張資料表，再啟動 Spring Boot API（8080）。安全模式會建置前端，透過 ngrok HTTPS 提供網站與 API，後端和開發伺服器只監聽本機。

ESP32 demo 可執行 `./prepare-esp32-demo.sh`，輸入 Wi-Fi 與後端電腦的區域 IP，產生 `.local-run/esp32-button-demo/esp32-button-demo.ino`，再用 Arduino IDE 上傳。`./start.sh` 會重用 `.local-run/signal-api-key`，因此重啟後端後 ESP32 不必更換金鑰。產生的程式包含 Wi-Fi 密碼與訊號金鑰，不要提交到 Git。換 Wi-Fi 或電腦 IP 時，重新產生並上傳程式。

執行紀錄在 `.local-run/backend.log` 和 `.local-run/frontend.log`。腳本只會停止它自己啟動的程序，也不會匯入示範資料。需要其他連線設定時，可在執行前設定 `DB_HOST`、`DB_PORT`、`DB_NAME`、`DB_USER` 和 `KEYCHAIN_SERVICE`。跨電腦註冊只需開啟組員的 HTTPS 網址，驗證信會連回同一網址；寄信憑證只須存在主機鑰匙圈。ngrok 網址可能在重新啟動後改變，請以最新啟動輸出為準。

驗證信由 `sdsd51116@gmail.com` 透過 Gmail SMTP 寄出。先在 Google 帳戶建立供 LaundryLab 使用的應用程式密碼，再執行 `./setup-gmail.sh`，依提示貼到 Terminal；腳本會將它存入 macOS 鑰匙圈的 `LaundryLab Gmail SMTP` 項目，密碼不會寫入程式碼。重啟後端時使用 `./stop.sh`、`./start.sh`。若鑰匙圈尚無此項目，網站仍可啟動，但新帳號的驗證信無法寄送。Gmail 帳戶需啟用兩步驟驗證，才可建立應用程式密碼。

LINE 提醒使用「My Laundry Lab」官方帳號。執行 `./setup-line.sh`，依提示將 Channel secret 與 channel access token 存入 macOS 鑰匙圈。`./start-secure.sh` 會共用 HTTPS 入口給網站與 LINE Webhook，並同步網址到 LINE Developers Console；Webhook 仍由後端驗證 LINE 簽章。LINE 後台的 Use webhook 必須保持啟用。`./stop.sh` 會先關閉公開入口再停止前後端。

學生在「個人設定 → 通知設定」取得 10 分鐘綁定碼後，將頁面的 `link ...` 傳給官方帳號並按「重新檢查」。顯示「已綁定並追蹤」後，可在使用中的機台按鈴鐺訂閱提醒。本機已驗證 A01 的「預計完成前五分鐘」提醒由 LINE API 接受且送達手機。這個 ngrok 入口適合本機測試；正式使用應部署固定的 HTTPS 後端網址。

Dormitory washing machine status prototype. The selected design uses machine signals to start and complete cycles, and LINE Bot for reminders. See [plan alignment](docs/plan-alignment.md) for the implementation target and current gaps.

- `backend/`: Spring Boot API, MySQL schema, demo data, tests, and [setup/API instructions](backend/README.md).
- `frontend/`: Vue client with student, supervisor, and administrator routes.

The frontend calls backend APIs for equipment, accounts, reports, management, and reminders. LINE notifications require server configuration and live integration testing. Existing databases require a reviewed migration before use.
