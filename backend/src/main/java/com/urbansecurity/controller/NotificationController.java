package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.service.NotificationService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications", description = "Thông báo theo người dùng và đánh dấu đã đọc")
public class NotificationController {
    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<SecondaryDtos.NotificationResponse>>> findByUser(
            @RequestParam Long userId,
            @RequestParam(required = false) Boolean isRead
    ) {
        return ResponseEntity.ok(ApiResponse.ok(notificationService.findByUser(userId, isRead)));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<ApiResponse<SecondaryDtos.NotificationResponse>> markAsRead(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Đã đánh dấu đã đọc", notificationService.markAsRead(id)));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> markAllAsRead(@RequestParam Long userId) {
        int updated = notificationService.markAllAsRead(userId);
        return ResponseEntity.ok(ApiResponse.ok("Đã đánh dấu tất cả thông báo là đã đọc", Map.of("updatedCount", updated)));
    }
}
