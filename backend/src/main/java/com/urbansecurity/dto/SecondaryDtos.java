package com.urbansecurity.dto;

import com.urbansecurity.entity.IncidentLog;
import com.urbansecurity.entity.IncidentReview;
import com.urbansecurity.entity.MediaFile;
import com.urbansecurity.entity.Notification;
import com.urbansecurity.entity.enums.MediaStage;
import com.urbansecurity.entity.enums.MediaType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public final class SecondaryDtos {
    private SecondaryDtos() {}

    public record IncidentLogResponse(
            Long id,
            Long incidentId,
            Long dispatchId,
            Long actorId,
            String actorName,
            String action,
            String note,
            LocalDateTime createdAt
    ) {
        public static IncidentLogResponse from(IncidentLog l) {
            return new IncidentLogResponse(
                    l.getId(),
                    l.getIncident().getId(),
                    l.getDispatch() != null ? l.getDispatch().getId() : null,
                    l.getActor().getId(),
                    l.getActor().getFullName(),
                    l.getAction(),
                    l.getNote(),
                    l.getCreatedAt()
            );
        }
    }

    public record MediaFileResponse(
            Long id,
            Long incidentId,
            Long dispatchId,
            Long uploadedById,
            String uploadedByName,
            String fileUrl,
            String thumbnailUrl,
            MediaType mediaType,
            MediaStage stage,
            String caption,
            Integer fileSizeKb,
            LocalDateTime createdAt
    ) {
        public static MediaFileResponse from(MediaFile m) {
            return new MediaFileResponse(
                    m.getId(),
                    m.getIncident().getId(),
                    m.getDispatch() != null ? m.getDispatch().getId() : null,
                    m.getUploadedBy().getId(),
                    m.getUploadedBy().getFullName(),
                    m.getFileUrl(),
                    m.getThumbnailUrl(),
                    m.getMediaType(),
                    m.getStage(),
                    m.getCaption(),
                    m.getFileSizeKb(),
                    m.getCreatedAt()
            );
        }
    }

    public record ReviewRequest(
            @NotNull Long incidentId,
            Long dispatchId,
            @NotNull Long reviewerId,
            @NotNull @Min(1) @Max(5) Integer rating,
            @Min(1) @Max(5) Integer responseSpeedRating,
            @Min(1) @Max(5) Integer professionalismRating,
            String comment
    ) {}

    public record ReviewUpdateRequest(
            @NotNull @Min(1) @Max(5) Integer rating,
            @Min(1) @Max(5) Integer responseSpeedRating,
            @Min(1) @Max(5) Integer professionalismRating,
            String comment
    ) {}

    public record ReviewResponse(
            Long id,
            Long incidentId,
            String incidentCode,
            Long dispatchId,
            Long unitId,
            String unitName,
            Long reviewerId,
            String reviewerName,
            Integer rating,
            Integer responseSpeedRating,
            Integer professionalismRating,
            String comment,
            LocalDateTime createdAt
    ) {
        public static ReviewResponse from(IncidentReview r) {
            Long unitId = (r.getDispatch() != null && r.getDispatch().getUnit() != null)
                    ? r.getDispatch().getUnit().getId() : null;
            String unitName = (r.getDispatch() != null && r.getDispatch().getUnit() != null)
                    ? r.getDispatch().getUnit().getName() : null;
            return new ReviewResponse(
                    r.getId(),
                    r.getIncident().getId(),
                    r.getIncident().getCode(),
                    r.getDispatch() != null ? r.getDispatch().getId() : null,
                    unitId,
                    unitName,
                    r.getReviewer().getId(),
                    r.getReviewer().getFullName(),
                    r.getRating(),
                    r.getResponseSpeedRating(),
                    r.getProfessionalismRating(),
                    r.getComment(),
                    r.getCreatedAt()
            );
        }
    }

    public record NotificationResponse(
            Long id,
            Long userId,
            Long incidentId,
            String incidentCode,
            String title,
            String body,
            Boolean isRead,
            LocalDateTime createdAt
    ) {
        public static NotificationResponse from(Notification n) {
            return new NotificationResponse(
                    n.getId(),
                    n.getUser().getId(),
                    n.getIncident() != null ? n.getIncident().getId() : null,
                    n.getIncident() != null ? n.getIncident().getCode() : null,
                    n.getTitle(),
                    n.getBody(),
                    n.getIsRead(),
                    n.getCreatedAt()
            );
        }
    }
}
