package com.urbansecurity.dto;

import com.urbansecurity.entity.Incident;
import com.urbansecurity.entity.enums.IncidentSource;
import com.urbansecurity.entity.enums.IncidentStatus;
import com.urbansecurity.entity.enums.Severity;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class IncidentDto {
    private IncidentDto() {}

    public record CreateRequest(
            @NotNull Integer incidentTypeId,
            IncidentSource source,
            Long reporterId,
            @NotBlank @Size(max = 200) String title,
            String description,
            Severity severity,
            @Size(max = 255) String address,
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal lat,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal lng
    ) {}

    public record UpdateRequest(
            @NotNull Integer incidentTypeId,
            @NotBlank @Size(max = 200) String title,
            String description,
            Severity severity,
            @Size(max = 255) String address,
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal lat,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal lng
    ) {}

    public record ActionRequest(
            @NotNull Long actorId,
            Severity severity,
            String note
    ) {}

    public record Response(
            Long id,
            String code,
            Integer incidentTypeId,
            String incidentTypeCode,
            String incidentTypeName,
            IncidentSource source,
            Long reporterId,
            String reporterName,
            Long verifiedById,
            String verifiedByName,
            String title,
            String description,
            Severity severity,
            IncidentStatus status,
            String address,
            BigDecimal lat,
            BigDecimal lng,
            LocalDateTime createdAt,
            LocalDateTime verifiedAt,
            LocalDateTime resolvedAt
    ) {
        public static Response from(Incident i) {
            return new Response(
                    i.getId(),
                    i.getCode(),
                    i.getIncidentType().getId(),
                    i.getIncidentType().getCode(),
                    i.getIncidentType().getName(),
                    i.getSource(),
                    i.getReporter() != null ? i.getReporter().getId() : null,
                    i.getReporter() != null ? i.getReporter().getFullName() : null,
                    i.getVerifiedBy() != null ? i.getVerifiedBy().getId() : null,
                    i.getVerifiedBy() != null ? i.getVerifiedBy().getFullName() : null,
                    i.getTitle(),
                    i.getDescription(),
                    i.getSeverity(),
                    i.getStatus(),
                    i.getAddress(),
                    i.getLat(),
                    i.getLng(),
                    i.getCreatedAt(),
                    i.getVerifiedAt(),
                    i.getResolvedAt()
            );
        }
    }
}
