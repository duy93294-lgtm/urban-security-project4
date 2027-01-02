package com.urbansecurity.entity.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.stream.Collectors;

@Getter
@RequiredArgsConstructor
public enum PermissionCode {
    DATA_VIEW("Xem dữ liệu", "Dữ liệu cơ bản"),
    DATA_CREATE("Thêm dữ liệu", "Dữ liệu cơ bản"),
    DATA_EDIT("Chỉnh sửa dữ liệu", "Dữ liệu cơ bản"),
    DATA_DELETE("Xóa dữ liệu", "Dữ liệu cơ bản"),
    VERIFY_APPROVE("Xác minh và phê duyệt", "Nghiệp vụ sự cố & điều phối"),
    DISPATCH_MANAGE("Điều phối công việc", "Nghiệp vụ sự cố & điều phối"),
    TASK_ACCEPT("Tiếp nhận nhiệm vụ", "Nghiệp vụ sự cố & điều phối"),
    STATUS_UPDATE("Cập nhật trạng thái", "Nghiệp vụ sự cố & điều phối"),
    USER_MANAGE("Quản lý người dùng", "Quản trị & Hệ thống"),
    NOTIFICATION_MANAGE("Quản lý thông báo", "Quản trị & Hệ thống"),
    REPORT_VIEW("Xem báo cáo và thống kê", "Quản trị & Hệ thống"),
    SYSTEM_CONFIG("Quản lý cấu hình hệ thống", "Quản trị & Hệ thống");

    private final String label;
    private final String module;

    public static Set<String> allCodes() {
        return Arrays.stream(values()).map(Enum::name).collect(Collectors.toCollection(LinkedHashSet::new));
    }

    public static Set<String> defaultForRole(String roleCode) {
        if (roleCode == null) return Set.of(DATA_VIEW.name());
        return switch (roleCode.toLowerCase()) {
            case "admin" -> allCodes();
            case "dispatcher" -> new LinkedHashSet<>(Arrays.asList(
                    DATA_VIEW.name(), DATA_CREATE.name(), DATA_EDIT.name(),
                    VERIFY_APPROVE.name(), DISPATCH_MANAGE.name(), STATUS_UPDATE.name(),
                    NOTIFICATION_MANAGE.name(), REPORT_VIEW.name()
            ));
            case "firefighter", "medical", "traffic_police" -> new LinkedHashSet<>(Arrays.asList(
                    DATA_VIEW.name(), DATA_CREATE.name(),
                    TASK_ACCEPT.name(), STATUS_UPDATE.name(), REPORT_VIEW.name()
            ));
            default -> new LinkedHashSet<>(Arrays.asList(
                    DATA_VIEW.name(), DATA_CREATE.name(), DATA_EDIT.name()
            ));
        };
    }
}
