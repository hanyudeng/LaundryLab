package com.laundrylab;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:laundrytest;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.sql.init.mode=always", "app.signal-key=test-secret"
})
class SignalFlowTest {
    @Autowired SignalController signals;
    @Autowired MachineController machines;
    @Autowired JdbcTemplate db;
    @Autowired CycleCompletionJob completion;

    @Test
    void startRetryPendingAndComplete() {
        var start = new SignalController.SignalRequest("event-1", 1, "START", "TEST_PAGE");
        var first = signals.receive("test-secret", start);
        assertThat(first.processStatus()).isEqualTo("ACCEPTED");
        assertThat(signals.receive("test-secret", start).cycleId()).isEqualTo(first.cycleId());
        assertThat(db.queryForObject("SELECT COUNT(*) FROM wash_cycle", Integer.class)).isEqualTo(1);
        assertThat(signals.receive("test-secret", new SignalController.SignalRequest("event-2", 1, "START", "TEST_PAGE")).reason())
            .isEqualTo("CYCLE_ALREADY_ACTIVE");
        assertThat(machines.machine(1).status()).isEqualTo("RUNNING");
        db.update("UPDATE wash_cycle SET estimated_end_at = TIMESTAMP '2020-01-01 00:00:00' WHERE cycle_id = ?", first.cycleId());
        completion.completeDueCycles();
        assertThat(machines.machine(1).status()).isEqualTo("AVAILABLE");
        assertThat(db.queryForObject("SELECT cycle_status FROM wash_cycle WHERE cycle_id = ?", String.class, first.cycleId())).isEqualTo("COMPLETED");
        assertThat(machines.machine(1).status()).isEqualTo("AVAILABLE");
        assertThat(signals.receive("test-secret", new SignalController.SignalRequest("event-3", 1, "COMPLETE", "TEST_PAGE")).reason())
            .isEqualTo("NO_ACTIVE_CYCLE");
    }
    @Test
    void unresolvedReportBlocksNewCycleAndTakesPriorityInStatus() {
        db.update("INSERT INTO machine (machine_id, room_id, machine_code, management_status, signal_source, default_cycle_seconds, is_active) VALUES (99, 1, 'T99', 'NORMAL', 'TEST_PAGE', 1800, TRUE)");
        db.update("INSERT INTO issue_report (reporter_id, machine_id, issue_type, description, status) VALUES (1, 99, 'FAULT', '測試故障', 'OPEN')");
        var blocked = signals.receive("test-secret", new SignalController.SignalRequest("reported-1", 99, "START", "TEST_PAGE"));
        assertThat(blocked.processStatus()).isEqualTo("REJECTED");
        assertThat(blocked.reason()).isEqualTo("OPEN_ISSUE_REPORT");
        assertThat(machines.machine(99).status()).isEqualTo("REPORTED");
        assertThat(db.queryForObject("SELECT COUNT(*) FROM wash_cycle WHERE machine_id = 99", Integer.class)).isZero();
        db.update("UPDATE issue_report SET status = 'RESOLVED' WHERE machine_id = 99");
        assertThat(signals.receive("test-secret", new SignalController.SignalRequest("reported-2", 99, "START", "TEST_PAGE")).processStatus()).isEqualTo("ACCEPTED");
        db.update("UPDATE issue_report SET status = 'OPEN' WHERE machine_id = 99");
        assertThat(machines.machine(99).status()).isEqualTo("REPORTED");
        assertThat(signals.receive("test-secret", new SignalController.SignalRequest("reported-3", 99, "COMPLETE", "TEST_PAGE")).processStatus()).isEqualTo("ACCEPTED");
    }

}
