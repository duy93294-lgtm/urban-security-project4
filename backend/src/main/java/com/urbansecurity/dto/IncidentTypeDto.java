package com.urbansecurity.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class IncidentTypeDto {
    private IncidentTypeDto() {}

    public record Request(
            @NotBlank @Size(max = 50) String code,
            @NotBlank @Size(max = 100) String name,
            String defaultAgencies
    ) {}
}
