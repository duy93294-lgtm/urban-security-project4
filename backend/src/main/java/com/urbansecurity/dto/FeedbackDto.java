package com.urbansecurity.dto;

import com.urbansecurity.entity.Feedback;
import com.urbansecurity.entity.enums.FeedbackCategory;
import com.urbansecurity.entity.enums.FeedbackStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class FeedbackDto {
    private FeedbackDto() {}

    public record CreateRequest(
            FeedbackCategory category,
            @NotBlank(message = "Nhập tiêu đề góp ý") @Size(max = 200) String title,
            @NotBlank(message = "Nhập nội dung góp ý") String content,
            @Min(1) @Max(5) Integer rating
    ) {}

    public record ReplyRequest(
            @NotNull FeedbackStatus status,
            @NotBlank(message = "Nhập nội dung phản hồi") String adminReply
    ) {}

    public record Response(
            Long id,
            Long userId,
            String userName,
            String userRoleCode,
            FeedbackCategory category,
            String title,
            String content,
            Integer rating,
            FeedbackStatus status,
            String adminReply,
            Long repliedById,
            String repliedByName,
            LocalDateTime repliedAt,
            LocalDateTime createdAt
    ) {
        public static Response from(Feedback f) {
            return new Response(
                    f.getId(),
                    f.getUser().getId(),
                    f.getUser().getFullName(),
                    f.getUser().getRole() != null ? f.getUser().getRole().getCode() : null,
                    f.getCategory(),
                    f.getTitle(),
                    f.getContent(),
                    f.getRating(),
                    f.getStatus(),
                    f.getAdminReply(),
                    f.getRepliedBy() != null ? f.getRepliedBy().getId() : null,
                    f.getRepliedBy() != null ? f.getRepliedBy().getFullName() : null,
                    f.getRepliedAt(),
                    f.getCreatedAt()
            );
        }
    }
}
