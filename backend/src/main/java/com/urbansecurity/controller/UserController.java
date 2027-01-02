package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.UserDto;
import com.urbansecurity.entity.enums.DutyStatus;
import com.urbansecurity.exception.UnauthorizedException;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@Tag(name = "Users", description = "Quản lý người dùng và nhân sự lực lượng (lọc theo role & duty_status)")
public class UserController {
    private final UserService userService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<UserDto.Response>>> findAll(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Integer roleId,
            @RequestParam(required = false) String roleCode,
            @RequestParam(required = false) DutyStatus dutyStatus
    ) {
        List<UserDto.Response> users = userService.findAll(roleId, roleCode, dutyStatus);
        // Responders without management permissions only see operational staff (not citizen PII)
        if (principal != null
                && !principal.isAdmin()
                && !principal.hasPermission("USER_MANAGE")
                && !principal.hasPermission("DISPATCH_MANAGE")
                && !principal.hasPermission("NOTIFICATION_MANAGE")) {
            users = users.stream()
                    .filter(u -> !"user".equalsIgnoreCase(u.roleCode()))
                    .toList();
        }
        return ResponseEntity.ok(ApiResponse.ok(users));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<UserDto.Response>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(userService.findById(id)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<UserDto.Response>> create(@Valid @RequestBody UserDto.CreateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo người dùng thành công", userService.create(req)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<UserDto.Response>> update(@PathVariable Long id, @Valid @RequestBody UserDto.UpdateRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật người dùng thành công", userService.update(id, req)));
    }

    @PatchMapping("/me/duty")
    public ResponseEntity<ApiResponse<UserDto.Response>> updateMyDuty(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UserDto.DutyUpdateRequest req
    ) {
        if (principal == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để tiếp tục");
        }
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trạng thái trực & vị trí thành công",
                userService.updateMyDuty(principal.id(), req)));
    }

    @PatchMapping("/me/profile")
    public ResponseEntity<ApiResponse<UserDto.Response>> updateMyProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UserDto.ProfileUpdateRequest req
    ) {
        if (principal == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để tiếp tục");
        }
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật hồ sơ cá nhân thành công",
                userService.updateMyProfile(principal.id(), req)));
    }

    @PatchMapping("/me/password")
    public ResponseEntity<ApiResponse<Void>> changeMyPassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UserDto.ChangePasswordRequest req
    ) {
        if (principal == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để tiếp tục");
        }
        userService.changeMyPassword(principal.id(), req);
        return ResponseEntity.ok(ApiResponse.ok("Đổi mật khẩu thành công", null));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        userService.delete(id, principal != null ? principal.id() : null);
        return ResponseEntity.ok(ApiResponse.ok("Xóa người dùng thành công", null));
    }
}
