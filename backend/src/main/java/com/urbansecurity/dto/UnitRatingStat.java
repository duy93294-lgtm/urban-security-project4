package com.urbansecurity.dto;

import com.urbansecurity.entity.enums.AgencyType;

public record UnitRatingStat(
        Long unitId,
        String unitName,
        AgencyType agencyType,
        Long reviewCount,
        Double avgRating,
        Double avgResponseSpeedRating,
        Double avgProfessionalismRating
) {}
