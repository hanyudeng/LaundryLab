package com.laundrylab;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class CycleCompletionJob {
    private final JdbcTemplate db;

    public CycleCompletionJob(JdbcTemplate db) { this.db = db; }

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void completeDueCycles() {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        var ids = db.queryForList("SELECT cycle_id FROM wash_cycle WHERE cycle_status IN ('RUNNING','PENDING_CONFIRMATION') AND estimated_end_at <= ?", Long.class, now);
        for (long id : ids) {
            if (db.update("UPDATE wash_cycle SET cycle_status = 'COMPLETED', completed_at = ? WHERE cycle_id = ? AND cycle_status IN ('RUNNING','PENDING_CONFIRMATION') AND estimated_end_at <= ?", now, id, now) == 0) continue;
            db.update("UPDATE reminder_subscription SET status = 'EXPIRED' WHERE cycle_id = ? AND status = 'ACTIVE'", id);
        }
    }
}
