package com.laundrylab;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/monitor")
public class AdminMonitorController {
    private final JdbcTemplate db;
    private final CycleCompletionJob completion;
    public AdminMonitorController(JdbcTemplate db, CycleCompletionJob completion) {
        this.db = db; this.completion = completion;
    }

    @GetMapping
    public Map<String, List<Map<String, Object>>> overview() {
        completion.completeDueCycles();
        var machines = db.queryForList("""
            SELECT m.machine_id AS id, m.machine_code AS code,
                   d.dormitory_id AS dormitoryId, d.name AS dormitory,
                   r.room_id AS roomId, r.name AS room, m.management_status AS managementStatus,
                   m.is_active AS active, c.cycle_status AS cycleStatus,
                   c.estimated_end_at AS estimatedEndAt,
                   (SELECT MAX(s.received_at) FROM machine_signal_log s WHERE s.machine_id = m.machine_id) AS lastSignalAt,
                   (SELECT COUNT(*) FROM issue_report i WHERE i.machine_id = m.machine_id AND i.status IN ('OPEN','IN_PROGRESS')) AS openReports
            FROM machine m JOIN laundry_room r ON r.room_id = m.room_id
            JOIN dormitory d ON d.dormitory_id = r.dormitory_id
            LEFT JOIN wash_cycle c ON c.machine_id = m.machine_id AND c.cycle_status IN ('RUNNING','PENDING_CONFIRMATION')
            ORDER BY d.dormitory_id, r.room_id, m.machine_id
            """);
        var signals = db.queryForList("""
            SELECT s.source_event_id AS eventId, m.machine_code AS code,
                   s.signal_type AS type, s.error_reason AS reason, s.received_at AS receivedAt
            FROM machine_signal_log s JOIN machine m ON m.machine_id = s.machine_id
            WHERE s.process_status = 'REJECTED' ORDER BY s.received_at DESC LIMIT 30
            """);
        var reports = db.queryForList("""
            SELECT i.report_id AS id, m.machine_code AS code, i.issue_type AS issueType,
                   i.status, i.description, i.created_at AS createdAt,
                   i.resolution, h.email AS handler, i.photo_path IS NOT NULL AS hasPhoto
            FROM issue_report i JOIN machine m ON m.machine_id = i.machine_id
            LEFT JOIN user_account h ON h.user_id = i.handler_id
            WHERE i.status IN ('OPEN','IN_PROGRESS') ORDER BY i.created_at DESC LIMIT 30
            """);
        var audits = db.queryForList("""
            SELECT a.audit_id AS id, u.email AS actor, a.target_type AS targetType,
                   a.target_id AS targetId, a.action, a.reason, a.created_at AS createdAt
            FROM audit_log a JOIN user_account u ON u.user_id = a.actor_id
            ORDER BY a.created_at DESC LIMIT 50
            """);
        return Map.of("machines", machines, "signals", signals, "reports", reports, "audits", audits);
    }
}
