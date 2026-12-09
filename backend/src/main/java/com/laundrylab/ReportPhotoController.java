package com.laundrylab;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/reports/{id}/photo")
public class ReportPhotoController {
    private final JdbcTemplate db;
    private final Path directory;

    public ReportPhotoController(JdbcTemplate db, @Value("${REPORT_PHOTO_DIR:./report-photos}") String directory) {
        this.db = db;
        this.directory = Path.of(directory).toAbsolutePath().normalize();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> upload(@PathVariable long id, @RequestParam("photo") MultipartFile photo,
            HttpServletRequest request) throws IOException {
        var user = (AuthController.User) request.getAttribute("authUser");
        if (!user.role().equals("STUDENT")) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        var rows = db.queryForList("SELECT reporter_id, photo_path FROM issue_report WHERE report_id = ?", id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if (((Number) rows.get(0).get("reporter_id")).longValue() != user.id()) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (rows.get(0).get("photo_path") != null) throw new ResponseStatusException(HttpStatus.CONFLICT, "Photo already uploaded");
        if (photo.isEmpty() || photo.getSize() > 3 * 1024 * 1024) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Photo must be 1–3 MB");
        byte[] bytes = photo.getBytes();
        String extension = imageType(bytes);
        if (extension != null && javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(bytes)) == null) extension = null;
        if (extension == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "JPEG or PNG required");
        Files.createDirectories(directory);
        String filename = UUID.randomUUID() + extension;
        Path target = directory.resolve(filename);
        Files.write(target, bytes);
        if (db.update("UPDATE issue_report SET photo_path = ? WHERE report_id = ? AND photo_path IS NULL", filename, id) == 0) {
            Files.deleteIfExists(target);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Photo already uploaded");
        }
        return Map.of("status", "UPLOADED");
    }

    @GetMapping
    public ResponseEntity<FileSystemResource> read(@PathVariable long id, HttpServletRequest request) {
        var user = (AuthController.User) request.getAttribute("authUser");
        var rows = db.queryForList("""
            SELECT i.reporter_id, i.photo_path, r.dormitory_id FROM issue_report i
            JOIN machine m ON m.machine_id = i.machine_id JOIN laundry_room r ON r.room_id = m.room_id
            WHERE i.report_id = ?
            """, id);
        if (rows.isEmpty() || rows.get(0).get("photo_path") == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var row = rows.get(0);
        if (user.role().equals("STUDENT") && ((Number) row.get("reporter_id")).longValue() != user.id())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (user.role().equals("SUPERVISOR")) {
            Integer assigned = db.queryForObject("SELECT COUNT(*) FROM dorm_supervisor_assignment WHERE supervisor_id = ? AND dormitory_id = ? AND is_active = TRUE", Integer.class, user.id(), row.get("dormitory_id"));
            if (assigned == 0) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        String filename = (String) row.get("photo_path");
        if (!filename.matches("[0-9a-fA-F-]{36}\\.(jpg|png)")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        Path target = directory.resolve(filename).normalize();
        if (!target.startsWith(directory) || !Files.isRegularFile(target)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        MediaType type = filename.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok().contentType(type).header(HttpHeaders.CACHE_CONTROL, "private, no-store")
            .body(new FileSystemResource(target));
    }

    private String imageType(byte[] bytes) {
        if (bytes.length >= 8 && (bytes[0] & 255) == 137 && bytes[1] == 80 && bytes[2] == 78 && bytes[3] == 71
                && bytes[4] == 13 && bytes[5] == 10 && bytes[6] == 26 && bytes[7] == 10) return ".png";
        if (bytes.length >= 4 && (bytes[0] & 255) == 255 && (bytes[1] & 255) == 216
                && (bytes[bytes.length - 2] & 255) == 255 && (bytes[bytes.length - 1] & 255) == 217) return ".jpg";
        return null;
    }
}
