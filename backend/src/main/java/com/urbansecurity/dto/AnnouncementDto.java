package com.urbansecurity.dto;

import com.urbansecurity.entity.SystemAnnouncement;
import com.urbansecurity.entity.enums.AnnouncementLevel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class AnnouncementDto {
    private AnnouncementDto() {}

    public record SaveRequest(
            @NotBlank(message = "Nhập nội dung thông báo") @Size(max = 500) String message,
            AnnouncementLevel level,
            Boolean isActive
    ) {}

    public record Response(
            Long id,
            String message,
            AnnouncementLevel level,
            Boolean isActive,
            Long updatedById,
            String updatedByName,
            LocalDateTime updatedAt
    ) {
        public static Response from(SystemAnnouncement a) {
            return new Response(
                    a.getId(),
                    a.getMessage(),
                    a.getLevel(),
                    a.getIsActive(),
                    a.getUpdatedBy() != null ? a.getUpdatedBy().getId() : null,
                    a.getUpdatedBy() != null ? a.getUpdatedBy().getFullName() : null,
                    a.getUpdatedAt()
            );
        }
    }
}
