package com.urbansecurity.dto;

import com.urbansecurity.entity.enums.AgencyType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public final class UnitDto {
    private UnitDto() {}

    public record Request(
            @NotBlank @Size(max = 150) String name,
            @NotNull AgencyType agencyType,
            @Size(max = 20) String phone,
            @Size(max = 255) String address,
            BigDecimal lat,
            BigDecimal lng,
            Boolean isActive
    ) {}
}
