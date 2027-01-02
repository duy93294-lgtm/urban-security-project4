package com.urbansecurity.entity.enums;

public enum DispatchStatus {
    ASSIGNED,      // 1. Chờ tiếp nhận
    ACCEPTED,      // 2. Đã tiếp nhận
    EN_ROUTE,      // 3. Đang di chuyển
    ON_SCENE,      // 4. Đã đến địa điểm
    IN_PROGRESS,   // 5. Đang xử lý
    COMPLETED,     // 6. Đã hoàn thành
    NEED_SUPPORT,  // 7. Không thể xử lý / Cần hỗ trợ
    CANCELLED      // Đã hủy
}
