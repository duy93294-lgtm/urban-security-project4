package com.urbansecurity.dto;

import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.DutyStatus;
import com.urbansecurity.entity.enums.PermissionCode;
import com.urbansecurity.entity.enums.UserStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.Set;

public final class UserDto {
    private UserDto() {}

    public record CreateRequest(
            @NotNull Integer roleId,
            Long unitId,
            @NotBlank @Size(max = 120) String fullName,
            @Email @Size(max = 150) String email,
            @NotBlank @Size(max = 20) String phone,
            @NotBlank @Size(min = 6, max = 255) String password,
            @Size(max = 500) String avatarUrl,
            DutyStatus dutyStatus,
            BigDecimal currentLat,
            BigDecimal currentLng,
            UserStatus status
    ) {}

    public record UpdateRequest(
            @NotNull Integer roleId,
            Long unitId,
            @NotBlank @Size(max = 120) String fullName,
            @Email @Size(max = 150) String email,
            @NotBlank @Size(max = 20) String phone,
            @Size(min = 6, max = 255) String password,
            @Size(max = 500) String avatarUrl,
            DutyStatus dutyStatus,
            BigDecimal currentLat,
            BigDecimal currentLng,
            UserStatus status
    ) {}

    public record DutyUpdateRequest(
            DutyStatus dutyStatus,
            @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal currentLat,
            @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal currentLng
    ) {}

    public record ProfileUpdateRequest(
            @NotBlank @Size(max = 120) String fullName,
            @Email @Size(max = 150) String email,
            @NotBlank @Size(max = 20) String phone,
            @Size(max = 500) String avatarUrl
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 6, max = 255) String newPassword
    ) {}

    public record Response(
            Long id,
            Integer roleId,
            String roleCode,
            String roleName,
            Set<String> permissions,
            Long unitId,
            String unitName,
            String fullName,
            String email,
            String phone,
            String avatarUrl,
            DutyStatus dutyStatus,
            BigDecimal currentLat,
            BigDecimal currentLng,
            UserStatus status,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static Response from(User u) {
            Set<String> raw = u.getRole().getPermissions();
            Set<String> perms;
            if ("admin".equalsIgnoreCase(u.getRole().getCode()) && (raw == null || raw.isEmpty())) {
                perms = PermissionCode.allCodes();
            } else if (raw != null) {
                perms = new LinkedHashSet<>(raw);
            } else {
                perms = PermissionCode.defaultForRole(u.getRole().getCode());
            }
            return new Response(
                    u.getId(),
                    u.getRole().getId(),
                    u.getRole().getCode(),
                    u.getRole().getName(),
                    perms,
                    u.getUnit() != null ? u.getUnit().getId() : null,
                    u.getUnit() != null ? u.getUnit().getName() : null,
                    u.getFullName(),
                    u.getEmail(),
                    u.getPhone(),
                    u.getAvatarUrl(),
                    u.getDutyStatus(),
                    u.getCurrentLat(),
                    u.getCurrentLng(),
                    u.getStatus(),
                    u.getCreatedAt(),
                    u.getUpdatedAt()
            );
        }
    }
}
