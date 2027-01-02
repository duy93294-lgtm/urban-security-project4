package com.urbansecurity.dto;

import com.urbansecurity.entity.Role;
import com.urbansecurity.entity.enums.PermissionCode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.LinkedHashSet;
import java.util.Set;

public final class RoleDto {
    private RoleDto() {}

    public record Request(
            @NotBlank @Size(max = 30) String code,
            @NotBlank @Size(max = 100) String name,
            @Size(max = 255) String description,
            @Size(max = 120) String scope,
            Set<String> permissions
    ) {}

    public record UpdatePermissionsRequest(
            @NotNull Set<String> permissions
    ) {}

    public record PermissionMeta(
            String code,
            String label,
            String module
    ) {
        public static PermissionMeta from(PermissionCode p) {
            return new PermissionMeta(p.name(), p.getLabel(), p.getModule());
        }
    }

    public record Response(
            Integer id,
            String code,
            String name,
            String description,
            String scope,
            Set<String> permissions
    ) {
        public static Response from(Role r) {
            Set<String> perms = r.getPermissions() != null
                    ? new LinkedHashSet<>(r.getPermissions())
                    : new LinkedHashSet<>();
            if ("admin".equalsIgnoreCase(r.getCode()) && perms.isEmpty()) {
                perms = PermissionCode.allCodes();
            }
            return new Response(
                    r.getId(),
                    r.getCode(),
                    r.getName(),
                    r.getDescription(),
                    r.getScope(),
                    perms
            );
        }
    }
}
