#include <WiFi.h>
#include <HTTPClient.h>

// Replace these four values before uploading. Use the computer's LAN IP, not localhost.
const char *WIFI_SSID = "YOUR_WIFI_NAME";
const char *WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char *SIGNAL_URL = "http://192.168.1.100:8080/api/signals";
const char *SIGNAL_KEY = "YOUR_SIGNAL_API_KEY";
struct MachineButton {
  int pin;
  long machineId;
  int lastReading;
  int stableState;
  unsigned long changedAt;
};

MachineButton buttons[] = {
  {16, 1, HIGH, HIGH, 0}, // A01
  {17, 2, HIGH, HIGH, 0}, // A02
};
const int LED_PIN = 4;
const unsigned long DEBOUNCE_MS = 50;
unsigned long eventNumber = 0;

void sendStart(long machineId) {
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
  String body = "{\"eventId\":\"" + eventId + "\",\"machineId\":" + String(machineId)
      + ",\"type\":\"START\",\"sourceKind\":\"IOT_SWITCH\"}";
  int status = http.POST(body);
  Serial.printf("Machine %ld, Signal HTTP %d: %s\n", machineId, status, http.getString().c_str());
  http.end();
}

void setup() {
  Serial.begin(115200);
  for (MachineButton &button : buttons) pinMode(button.pin, INPUT_PULLUP);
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
  for (MachineButton &button : buttons) {
    int reading = digitalRead(button.pin);
    if (reading != button.lastReading) button.changedAt = millis();
    if (millis() - button.changedAt >= DEBOUNCE_MS && reading != button.stableState) {
      button.stableState = reading;
      if (button.stableState == LOW) sendStart(button.machineId);
    }
    button.lastReading = reading;
  }
  delay(5);
}
