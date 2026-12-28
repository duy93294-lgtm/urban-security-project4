package com.urbansecurity.controller;

import com.urbansecurity.dto.AnnouncementDto;
import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.exception.UnauthorizedException;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.AnnouncementService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/announcements")
@RequiredArgsConstructor
@Tag(name = "System Announcements", description = "Thông báo lớn chạy ngang đầu trang toàn hệ thống (Admin quản lý)")
public class AnnouncementController {
    private final AnnouncementService announcementService;

    @GetMapping("/active")
    public ResponseEntity<ApiResponse<AnnouncementDto.Response>> getActive() {
        return ResponseEntity.ok(ApiResponse.ok(announcementService.getActive()));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<AnnouncementDto.Response>>> findAll() {
        return ResponseEntity.ok(ApiResponse.ok(announcementService.findAll()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<AnnouncementDto.Response>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AnnouncementDto.SaveRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Đã phát thông báo toàn hệ thống", announcementService.create(principal.id(), req)));
    }

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<ApiResponse<AnnouncementDto.Response>> toggle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestParam boolean active
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok(
                active ? "Đã bật thông báo" : "Đã tắt thông báo",
                announcementService.toggle(id, active, principal.id())
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        announcementService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa thông báo", null));
    }
}
