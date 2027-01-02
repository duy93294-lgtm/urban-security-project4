package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.UnauthorizedException;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.NotificationService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications", description = "Thông báo phân quyền chặt theo tài khoản, vai trò và phạm vi nghiệp vụ")
public class NotificationController {
    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<SecondaryDtos.NotificationResponse>>> findMine(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) NotificationCategory category,
            @RequestParam(required = false) NotificationType type,
            @RequestParam(required = false) String moduleGroup,
            @RequestParam(required = false) Boolean isRead,
            @RequestParam(required = false) Severity priority,
            @RequestParam(required = false) NotificationActionStatus actionStatus,
            @RequestParam(required = false) Integer days
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        // Never trust client-supplied userId — reject any attempt to query another account's inbox
        if (userId != null && !userId.equals(principal.id())) {
            throw new ForbiddenException("Bạn chỉ có quyền xem thông báo thuộc về tài khoản đang đăng nhập");
        }
        return ResponseEntity.ok(ApiResponse.ok(notificationService.findFiltered(
                principal, principal.id(), search, category, type, moduleGroup, isRead, priority, actionStatus, days
        )));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<SecondaryDtos.NotificationResponse>> findById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok(notificationService.findByIdForUser(id, principal)));
    }

    @PostMapping("/send")
    public ResponseEntity<ApiResponse<List<SecondaryDtos.NotificationResponse>>> sendTargeted(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody SecondaryDtos.SendNotificationRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        List<SecondaryDtos.NotificationResponse> created = notificationService.sendTargeted(principal, req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Đã gửi thông báo tới " + created.size() + " người nhận", created));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<ApiResponse<SecondaryDtos.NotificationResponse>> markAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok("Đã đánh dấu đã đọc", notificationService.markAsRead(id, principal)));
    }

    @PatchMapping("/{id}/action-status")
    public ResponseEntity<ApiResponse<SecondaryDtos.NotificationResponse>> updateActionStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody SecondaryDtos.NotificationActionStatusRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok(
                "Đã cập nhật trạng thái xử lý thông báo",
                notificationService.updateActionStatus(id, req.actionStatus(), principal)
        ));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> markAllAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Long userId
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        if (userId != null && !userId.equals(principal.id())) {
            throw new ForbiddenException("Bạn chỉ có quyền thao tác trên thông báo của chính mình");
        }
        int updated = notificationService.markAllAsRead(principal.id());
        return ResponseEntity.ok(ApiResponse.ok("Đã đánh dấu tất cả thông báo là đã đọc", Map.of("updatedCount", updated)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        notificationService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa thông báo", null));
    }
}
