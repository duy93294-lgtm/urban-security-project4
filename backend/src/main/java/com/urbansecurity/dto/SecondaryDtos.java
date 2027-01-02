package com.urbansecurity.dto;

import com.urbansecurity.entity.IncidentLog;
import com.urbansecurity.entity.IncidentReview;
import com.urbansecurity.entity.MediaFile;
import com.urbansecurity.entity.Notification;
import com.urbansecurity.entity.enums.MediaStage;
import com.urbansecurity.entity.enums.MediaType;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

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

    public record NotificationActionStatusRequest(
            @NotNull NotificationActionStatus actionStatus
    ) {}

    public record SendNotificationRequest(
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 4000) String body,
            NotificationCategory category,
            NotificationType type,
            Severity priority,
            List<Long> recipientIds,
            Boolean confirmSystemWide,
            Long incidentId
    ) {}

    public record NotificationResponse(
            Long id,
            Long userId,
            String receiverName,
            String receiverRoleName,
            Long senderId,
            String senderName,
            String senderRoleName,
            Long incidentId,
            String incidentCode,
            String incidentTitle,
            String title,
            String body,
            NotificationType type,
            NotificationCategory category,
            String targetRole,
            String moduleGroup,
            Severity priority,
            NotificationActionStatus actionStatus,
            Boolean isRead,
            LocalDateTime createdAt
    ) {
        public static NotificationResponse from(Notification n) {
            return new NotificationResponse(
                    n.getId(),
                    n.getUser().getId(),
                    n.getUser().getFullName(),
                    n.getUser().getRole() != null ? n.getUser().getRole().getName() : null,
                    n.getSender() != null ? n.getSender().getId() : null,
                    n.getSender() != null ? n.getSender().getFullName() : "Hệ thống tự động",
                    n.getSender() != null && n.getSender().getRole() != null ? n.getSender().getRole().getName() : "Hệ thống",
                    n.getIncident() != null ? n.getIncident().getId() : null,
                    n.getIncident() != null ? n.getIncident().getCode() : null,
                    n.getIncident() != null ? n.getIncident().getTitle() : null,
                    n.getTitle(),
                    n.getBody(),
                    n.getType(),
                    n.getCategory(),
                    n.getTargetRole(),
                    n.getModuleGroup(),
                    n.getPriority(),
                    n.getActionStatus(),
                    n.getIsRead(),
                    n.getCreatedAt()
            );
        }
    }
}
