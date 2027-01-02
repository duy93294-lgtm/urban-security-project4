package com.urbansecurity.config;

import com.urbansecurity.entity.Role;
import com.urbansecurity.entity.enums.PermissionCode;
import com.urbansecurity.repository.RoleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

/**
 * Non-destructive schema upgrade for existing local MySQL databases created before
 * granular permissions, extended dispatch/incident statuses, and rich notifications.
 */
@Slf4j
@Component
@Profile("!test")
@RequiredArgsConstructor
public class SchemaMigrationRunner implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final RoleRepository roleRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        addColumnIfMissing("roles", "description", "VARCHAR(255) NULL");
        addColumnIfMissing("roles", "scope", "VARCHAR(120) NULL");

        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS role_permissions (
                    role_id TINYINT UNSIGNED NOT NULL,
                    permission_code VARCHAR(50) NOT NULL,
                    PRIMARY KEY (role_id, permission_code),
                    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
                )
                """);

        // Extend ENUMs safely without dropping rows
        execIgnore("ALTER TABLE incidents MODIFY COLUMN status ENUM('PENDING','NEEDS_INFO','VERIFIED','IN_PROGRESS','RESOLVED','REJECTED') NOT NULL DEFAULT 'PENDING'");
        execIgnore("ALTER TABLE incident_dispatches MODIFY COLUMN status ENUM('ASSIGNED','ACCEPTED','EN_ROUTE','ON_SCENE','IN_PROGRESS','COMPLETED','NEED_SUPPORT','CANCELLED') DEFAULT 'ASSIGNED'");

        // Extend notifications table
        addColumnIfMissing("notifications", "sender_id", "BIGINT UNSIGNED NULL");
        addColumnIfMissing("notifications", "type", "VARCHAR(40) NOT NULL DEFAULT 'SYSTEM'");
        addColumnIfMissing("notifications", "category", "VARCHAR(30) NOT NULL DEFAULT 'PERSONAL'");
        addColumnIfMissing("notifications", "target_role", "VARCHAR(40) NULL");
        addColumnIfMissing("notifications", "module_group", "VARCHAR(40) NOT NULL DEFAULT 'SYSTEM'");
        addColumnIfMissing("notifications", "priority", "VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'");
        addColumnIfMissing("notifications", "action_status", "VARCHAR(30) NOT NULL DEFAULT 'PENDING'");

        // Backfill rich notification metadata for legacy rows safely (never reassigns user_id)
        execIgnore("UPDATE notifications SET sender_id = 2, type = 'INCIDENT_REPORT', category = 'ADMIN', module_group = 'INCIDENT', priority = 'LOW', action_status = 'PENDING' WHERE id = 1 AND type = 'SYSTEM'");
        execIgnore("UPDATE notifications SET sender_id = 1, type = 'DISPATCH_REQUEST', category = 'WORK', module_group = 'DISPATCH', priority = 'HIGH', action_status = 'IN_PROGRESS' WHERE id IN (2, 3) AND type = 'SYSTEM'");
        execIgnore("UPDATE notifications SET sender_id = 1, type = 'VERIFICATION', category = 'PERSONAL', module_group = 'INCIDENT', priority = 'CRITICAL', action_status = 'COMPLETED' WHERE id = 4 AND type = 'SYSTEM'");
        execIgnore("UPDATE notifications SET category = 'ADMIN' WHERE type IN ('INCIDENT_REPORT','STAFF_STATUS') AND category = 'PERSONAL'");
        execIgnore("UPDATE notifications SET category = 'WORK' WHERE type IN ('DISPATCH_REQUEST') AND category = 'PERSONAL'");
        execIgnore("UPDATE notifications SET category = 'CHAT' WHERE type = 'SUPPORT_CHAT' AND category = 'PERSONAL'");
        execIgnore("UPDATE notifications n JOIN users u ON n.user_id = u.id JOIN roles r ON u.role_id = r.id SET n.target_role = r.code WHERE n.target_role IS NULL");

        // Performance index for notification sorting/filtering per user
        execIgnore("CREATE INDEX idx_notif_user_created ON notifications (user_id, created_at)");

        // Ensure 6th system role (dispatcher) exists and all roles have description/scope/default permissions
        ensureRole("user", "Người dân", "Gửi báo cáo sự cố, phát tín hiệu SOS, theo dõi tiến độ và đánh giá lực lượng.", "Cộng đồng / Cá nhân");
        ensureRole("admin", "Quản trị viên / Trung tâm điều hành", "Toàn quyền quản trị hệ thống, xác minh sự cố, điều phối đa lực lượng và phân quyền.", "Toàn hệ thống");
        ensureRole("firefighter", "Nhân viên cứu hỏa (PCCC)", "Tiếp nhận lệnh điều phối PCCC & CNCH, cập nhật tiến độ hiện trường và tải ảnh bằng chứng.", "Lực lượng PCCC");
        ensureRole("medical", "Nhân viên y tế (Cấp cứu 115)", "Tiếp nhận lệnh điều phối cấp cứu 115, cập nhật trạng thái ứng cứu và kết quả hiện trường.", "Lực lượng Y tế 115");
        ensureRole("traffic_police", "Cảnh sát giao thông (CSGT)", "Tiếp nhận lệnh điều phối phân luồng giao thông, cập nhật hiện trường và kết quả xử lý.", "Lực lượng CSGT");
        ensureRole("dispatcher", "Điều phối viên trung tâm", "Xác minh báo cáo sự cố, điều phối đa lực lượng, quản lý thông báo và theo dõi thống kê.", "Trung tâm Điều hành");

        List<Role> allRoles = roleRepository.findAll();
        for (Role r : allRoles) {
            if (r.getPermissions() == null || r.getPermissions().isEmpty()) {
                Set<String> defaults = PermissionCode.defaultForRole(r.getCode());
                r.setPermissions(defaults);
                roleRepository.save(r);
            }
        }
        log.info("SchemaMigrationRunner verified {} roles & granular permissions.", allRoles.size());
    }

    private void ensureRole(String code, String name, String desc, String scope) {
        Role role = roleRepository.findByCode(code).orElseGet(() -> Role.builder().code(code).name(name).build());
        boolean dirty = role.getId() == null;
        if (role.getDescription() == null || role.getDescription().isBlank()) {
            role.setDescription(desc);
            dirty = true;
        }
        if (role.getScope() == null || role.getScope().isBlank()) {
            role.setScope(scope);
            dirty = true;
        }
        if (dirty) {
            roleRepository.save(role);
        }
    }

    private void addColumnIfMissing(String table, String column, String definition) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                Integer.class, table, column
        );
        if (count != null && count == 0) {
            jdbc.execute("ALTER TABLE " + table + " ADD COLUMN " + column + " " + definition);
        }
    }

    private void execIgnore(String sql) {
        try {
            jdbc.execute(sql);
        } catch (Exception ex) {
            log.debug("Migration skipped ({}): {}", sql, ex.getMessage());
        }
    }
}
