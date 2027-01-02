package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.RoleDto;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.RoleService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/roles")
@RequiredArgsConstructor
@Tag(name = "Roles", description = "Quản lý 6 vai trò hệ thống và ma trận phân quyền chi tiết")
public class RoleController {
    private final RoleService roleService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<RoleDto.Response>>> findAll() {
        return ResponseEntity.ok(ApiResponse.ok(roleService.findAll()));
    }

    @GetMapping("/permissions")
    public ResponseEntity<ApiResponse<List<RoleDto.PermissionMeta>>> listPermissions() {
        return ResponseEntity.ok(ApiResponse.ok(roleService.listPermissionCatalog()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<RoleDto.Response>> findById(@PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok(roleService.findById(id)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<RoleDto.Response>> create(@Valid @RequestBody RoleDto.Request req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo vai trò thành công", roleService.create(req)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<RoleDto.Response>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Integer id,
            @Valid @RequestBody RoleDto.Request req
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật vai trò thành công", roleService.update(id, req, principal)));
    }

    @PutMapping("/{id}/permissions")
    public ResponseEntity<ApiResponse<RoleDto.Response>> updatePermissions(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Integer id,
            @Valid @RequestBody RoleDto.UpdatePermissionsRequest req
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Đã cập nhật cấu hình phân quyền cho vai trò",
                roleService.updatePermissions(id, req.permissions(), principal)
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Integer id) {
        roleService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa vai trò thành công", null));
    }
}
