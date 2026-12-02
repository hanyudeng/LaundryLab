package com.laundrylab;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin/facilities")
public class FacilityAdminController {
    private final JdbcTemplate db;
    public FacilityAdminController(JdbcTemplate db) { this.db = db; }
    public record Facility(String name, String location, Long dormitoryId, Long roomId,
                           String code, Integer defaultCycleSeconds, Boolean isActive,
                           String entranceSide, Integer layoutX, Integer layoutY, String reason) {}

    @GetMapping
    public Map<String, Object> list() {
        return Map.of(
            "dormitories", db.queryForList("SELECT dormitory_id AS id, name, is_active AS isActive FROM dormitory ORDER BY dormitory_id"),
            "rooms", db.queryForList("SELECT room_id AS id, dormitory_id AS dormitoryId, name, location, entrance_side AS entranceSide, is_active AS isActive FROM laundry_room ORDER BY room_id"),
            "machines", db.queryForList("""
                SELECT m.machine_id AS id, m.room_id AS roomId, m.machine_code AS code,
                       m.layout_x AS layoutX, m.layout_y AS layoutY,
                       m.default_cycle_seconds AS defaultCycleSeconds, m.is_active AS isActive,
                       CASE WHEN m.management_status = 'MAINTENANCE' THEN 'MAINTENANCE'
                            WHEN EXISTS (SELECT 1 FROM issue_report i WHERE i.machine_id = m.machine_id
                                         AND i.status IN ('OPEN','IN_PROGRESS')) THEN 'REPORTED'
                            WHEN EXISTS (SELECT 1 FROM wash_cycle c WHERE c.machine_id = m.machine_id
                                         AND c.cycle_status IN ('RUNNING','PENDING_CONFIRMATION')) THEN 'RUNNING'
                            ELSE 'AVAILABLE' END AS operationStatus
                FROM machine m ORDER BY m.machine_id
                """)
        );
    }

    @PostMapping("/{type}")
    @Transactional
    public Map<String, String> create(@PathVariable String type, @RequestBody Facility input, HttpServletRequest request) {
        switch (type) {
            case "dormitories" -> db.update("INSERT INTO dormitory (name) VALUES (?)", name(input.name()));
            case "rooms" -> {
                if (input.dormitoryId() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
                db.update("INSERT INTO laundry_room (dormitory_id, name, location, entrance_side) VALUES (?, ?, ?, ?)", input.dormitoryId(), name(input.name()), input.location(), entrance(input.entranceSide()));
            }
            case "machines" -> {
                if (input.roomId() == null || input.defaultCycleSeconds() == null || input.defaultCycleSeconds() <= 0)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
                db.update("INSERT INTO machine (room_id, machine_code, default_cycle_seconds, layout_x, layout_y) VALUES (?, ?, ?, ?, ?)", input.roomId(), name(input.code()), input.defaultCycleSeconds(), coordinate(input.layoutX()), coordinate(input.layoutY()));
            }
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        Long id = db.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        audit(request, type, id, "CREATE_FACILITY", input.reason());
        return Map.of("status", "CREATED");
    }

    @PutMapping("/{type}/{id}")
    @Transactional
    public Map<String, String> update(@PathVariable String type, @PathVariable long id, @RequestBody Facility input, HttpServletRequest request) {
        requireReason(input.reason());
        int changed;
        switch (type) {
            case "dormitories" -> changed = db.update("UPDATE dormitory SET name = COALESCE(?, name), is_active = COALESCE(?, is_active) WHERE dormitory_id = ?",
                input.name() == null ? null : name(input.name()), input.isActive(), id);
            case "rooms" -> changed = db.update("UPDATE laundry_room SET name = COALESCE(?, name), location = COALESCE(?, location), entrance_side = COALESCE(?, entrance_side), is_active = COALESCE(?, is_active) WHERE room_id = ?",
                input.name() == null ? null : name(input.name()), input.location(), input.entranceSide() == null ? null : entrance(input.entranceSide()), input.isActive(), id);
            case "machines" -> {
                if (input.defaultCycleSeconds() != null && input.defaultCycleSeconds() <= 0)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
                changed = db.update("UPDATE machine SET machine_code = COALESCE(?, machine_code), default_cycle_seconds = COALESCE(?, default_cycle_seconds), layout_x = COALESCE(?, layout_x), layout_y = COALESCE(?, layout_y), is_active = COALESCE(?, is_active) WHERE machine_id = ?",
                    input.code() == null ? null : name(input.code()), input.defaultCycleSeconds(), coordinate(input.layoutX()), coordinate(input.layoutY()), input.isActive(), id);
            }
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        audit(request, type, id, "UPDATE_FACILITY", input.reason());
        return Map.of("status", "UPDATED");
    }

    private void requireReason(String reason) {
        if (reason == null || reason.isBlank() || reason.length() > 500)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reason required");
    }
    private void audit(HttpServletRequest request, String type, long id, String action, String reason) {
        long actor = ((AuthController.User) request.getAttribute("authUser")).id();
        db.update("INSERT INTO audit_log (actor_id, target_type, target_id, action, reason) VALUES (?, ?, ?, ?, ?)",
            actor, type.toUpperCase(), id, action, reason == null || reason.isBlank() ? null : reason.trim());
    }
    private String name(String value) {
        if (value == null || value.isBlank() || value.length() > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid name");
        return value.trim();
    }
    private String entrance(String value) {
        if (value == null) return "RIGHT";
        if (!List.of("LEFT", "RIGHT", "TOP", "BOTTOM").contains(value))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid entrance side");
        return value;
    }
    private Integer coordinate(Integer value) {
        if (value != null && (value < 10 || value > 90))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Layout position must be 10–90");
        return value;
    }
}
