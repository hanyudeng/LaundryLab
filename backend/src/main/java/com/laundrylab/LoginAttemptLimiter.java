package com.laundrylab;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.HexFormat;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class LoginAttemptLimiter {
    private final JdbcTemplate db;

    public LoginAttemptLimiter(JdbcTemplate db) { this.db = db; }

    static String sourceKey(String email) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(email.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    public record AttemptState(int remainingAttempts, Instant lockedUntil) {
        public boolean locked() { return lockedUntil != null; }
    }

    public AttemptState state(String key) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        var rows = db.queryForList("SELECT failed_count, window_started_at, blocked_until FROM login_attempt WHERE attempt_key = ?", key);
        if (rows.isEmpty()) return new AttemptState(5, null);
        var row = rows.get(0);
        LocalDateTime until = asLocalDateTime(row.get("blocked_until"));
        if (until != null && until.isAfter(now)) return new AttemptState(0, until.toInstant(ZoneOffset.UTC));
        LocalDateTime started = asLocalDateTime(row.get("window_started_at"));
        if (!started.isAfter(now.minusMinutes(15))) return new AttemptState(5, null);
        return new AttemptState(Math.max(0, 5 - ((Number) row.get("failed_count")).intValue()), null);
    }

    public AttemptState fail(String key) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        // A failed attempt remains in the window for 15 minutes; five failures block for 15 minutes.
        db.update("INSERT IGNORE INTO login_attempt (attempt_key, failed_count, window_started_at) VALUES (?, 0, ?)", key, now);
        LocalDateTime cutoff = now.minusMinutes(15);
        db.update("""
            UPDATE login_attempt SET
              blocked_until = CASE WHEN window_started_at > ? AND failed_count >= 4 THEN ? ELSE NULL END,
              failed_count = CASE WHEN window_started_at <= ? THEN 1 ELSE failed_count + 1 END,
              window_started_at = CASE WHEN window_started_at <= ? THEN ? ELSE window_started_at END
            WHERE attempt_key = ?
            """, cutoff, now.plusMinutes(15), cutoff, cutoff, now, key);
        return state(key);
    }

    public void clear(String key) { db.update("DELETE FROM login_attempt WHERE attempt_key = ?", key); }

    private static LocalDateTime asLocalDateTime(Object value) {
        if (value == null) return null;
        return value instanceof LocalDateTime time ? time : ((Timestamp) value).toLocalDateTime();
    }
}
