package com.urbansecurity.dto;

import com.urbansecurity.entity.IncidentDispatch;
import com.urbansecurity.entity.enums.DispatchAgencyType;
import com.urbansecurity.entity.enums.DispatchStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;
import java.util.List;

public final class DispatchDto {
    private DispatchDto() {}

    public record DispatchItem(
            @NotNull DispatchAgencyType agencyType,
            Long unitId,
            Long assigneeId,
            String instruction
    ) {}

    public record CreateBatchRequest(
            @NotNull Long incidentId,
            @NotNull Long dispatchedById,
            @NotEmpty @Valid List<DispatchItem> agencies
    ) {}

    public record UpdateRequest(
            Long unitId,
            Long assigneeId,
            String instruction,
            String resultNote
    ) {}

    public record UpdateStatusRequest(
            @NotNull DispatchStatus status,
            @NotNull Long actorId,
            String resultNote,
            String note
    ) {}

    public record Response(
            Long id,
            Long incidentId,
            String incidentCode,
            DispatchAgencyType agencyType,
            Long unitId,
            String unitName,
            Long assigneeId,
            String assigneeName,
            Long dispatchedById,
            String dispatchedByName,
            DispatchStatus status,
            String instruction,
            String resultNote,
            LocalDateTime assignedAt,
            LocalDateTime acceptedAt,
            LocalDateTime arrivedAt,
            LocalDateTime completedAt
    ) {
        public static Response from(IncidentDispatch d) {
            return new Response(
                    d.getId(),
                    d.getIncident().getId(),
                    d.getIncident().getCode(),
                    d.getAgencyType(),
                    d.getUnit() != null ? d.getUnit().getId() : null,
                    d.getUnit() != null ? d.getUnit().getName() : null,
                    d.getAssignee() != null ? d.getAssignee().getId() : null,
                    d.getAssignee() != null ? d.getAssignee().getFullName() : null,
                    d.getDispatchedBy().getId(),
                    d.getDispatchedBy().getFullName(),
                    d.getStatus(),
                    d.getInstruction(),
                    d.getResultNote(),
                    d.getAssignedAt(),
                    d.getAcceptedAt(),
                    d.getArrivedAt(),
                    d.getCompletedAt()
            );
        }
    }
}
