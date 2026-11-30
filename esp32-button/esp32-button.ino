#include <WiFi.h>
#include <HTTPClient.h>

// Replace these four values before uploading. Use the computer's LAN IP, not localhost.
const char *WIFI_SSID = "YOUR_WIFI_NAME";
const char *WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char *SIGNAL_URL = "http://192.168.1.100:8080/api/signals";
const char *SIGNAL_KEY = "YOUR_SIGNAL_API_KEY";
const long MACHINE_ID = 1;

const int BUTTON_PIN = 16;
const int LED_PIN = 4;
const unsigned long DEBOUNCE_MS = 50;
int lastReading = HIGH;
int stableState = HIGH;
unsigned long changedAt = 0;
unsigned long eventNumber = 0;

void sendStart() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Wi-Fi disconnected; reconnecting");
    WiFi.reconnect();
    return;
  }

  HTTPClient http;
  http.setTimeout(5000);
  if (!http.begin(SIGNAL_URL)) {
    Serial.println("Invalid signal URL");
    return;
  }
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Signal-Key", SIGNAL_KEY);

  // A different ID for every press; the backend rejects a second START while running.
  String eventId = "esp32-" + WiFi.macAddress() + "-" + String(esp_random(), HEX) + "-" + String(++eventNumber);
  String body = "{\"eventId\":\"" + eventId + "\",\"machineId\":" + String(MACHINE_ID)
      + ",\"type\":\"START\",\"sourceKind\":\"IOT_SWITCH\"}";
  int status = http.POST(body);
  Serial.printf("Signal HTTP %d: %s\n", status, http.getString().c_str());
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print('.');
  }
  Serial.println(" connected");
  Serial.println(WiFi.localIP());
  digitalWrite(LED_PIN, HIGH);
}

void loop() {
  digitalWrite(LED_PIN, WiFi.status() == WL_CONNECTED ? HIGH : LOW);
  int reading = digitalRead(BUTTON_PIN);
  if (reading != lastReading) changedAt = millis();
  if (millis() - changedAt >= DEBOUNCE_MS && reading != stableState) {
    stableState = reading;
    if (stableState == LOW) sendStart();
  }
  lastReading = reading;
  delay(5);
}
