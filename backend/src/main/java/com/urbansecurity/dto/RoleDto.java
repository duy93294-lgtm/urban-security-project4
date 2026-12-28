package com.urbansecurity.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class RoleDto {
    private RoleDto() {}

    public record Request(
            @NotBlank @Size(max = 30) String code,
            @NotBlank @Size(max = 100) String name
    ) {}
}
