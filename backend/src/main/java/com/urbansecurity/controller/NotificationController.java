package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.NotificationService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Boolean isRead
    ) {
        Long targetId = (principal != null && principal.isAdmin() && userId != null)
                ? userId : (principal != null ? principal.id() : userId);
        return ResponseEntity.ok(ApiResponse.ok(notificationService.findByUser(targetId, isRead)));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<ApiResponse<SecondaryDtos.NotificationResponse>> markAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã đánh dấu đã đọc", notificationService.markAsRead(id, principal)));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> markAllAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId
    ) {
        Long targetId = (principal != null && principal.isAdmin() && userId != null)
                ? userId : (principal != null ? principal.id() : userId);
        int updated = notificationService.markAllAsRead(targetId);
        return ResponseEntity.ok(ApiResponse.ok("Đã đánh dấu tất cả thông báo là đã đọc", Map.of("updatedCount", updated)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        notificationService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa thông báo", null));
    }
}
