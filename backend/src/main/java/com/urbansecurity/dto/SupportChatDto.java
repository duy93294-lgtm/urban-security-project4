package com.urbansecurity.dto;

import com.urbansecurity.entity.SupportConversation;
import com.urbansecurity.entity.SupportMessage;
import com.urbansecurity.entity.enums.ConversationStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class SupportChatDto {
    private SupportChatDto() {}

    public record CreateConversationRequest(
            @Size(max = 200) String subject
    ) {}

    public record SendMessageRequest(
            @NotBlank(message = "Nhập nội dung tin nhắn") @Size(max = 2000) String content
    ) {}

    public record UpdateStatusRequest(
            @NotNull ConversationStatus status
    ) {}

    public record ConversationResponse(
            Long id,
            Long userId,
            String userName,
            String userRoleCode,
            Long assignedAdminId,
            String assignedAdminName,
            String subject,
            ConversationStatus status,
            String lastMessage,
            long unreadCount,
            LocalDateTime lastMessageAt,
            LocalDateTime createdAt
    ) {
        public static ConversationResponse from(SupportConversation c, String lastMessage, long unreadCount) {
            return new ConversationResponse(
                    c.getId(),
                    c.getUser().getId(),
                    c.getUser().getFullName(),
                    c.getUser().getRole() != null ? c.getUser().getRole().getCode() : null,
                    c.getAssignedAdmin() != null ? c.getAssignedAdmin().getId() : null,
                    c.getAssignedAdmin() != null ? c.getAssignedAdmin().getFullName() : null,
                    c.getSubject(),
                    c.getStatus(),
                    lastMessage,
                    unreadCount,
                    c.getLastMessageAt(),
                    c.getCreatedAt()
            );
        }
    }

    public record MessageResponse(
            Long id,
            Long conversationId,
            Long senderId,
            String senderName,
            String senderRoleCode,
            String content,
            Boolean isRead,
            LocalDateTime createdAt
    ) {
        public static MessageResponse from(SupportMessage m) {
            return new MessageResponse(
                    m.getId(),
                    m.getConversation().getId(),
                    m.getSender().getId(),
                    m.getSender().getFullName(),
                    m.getSender().getRole() != null ? m.getSender().getRole().getCode() : null,
                    m.getContent(),
                    m.getIsRead(),
                    m.getCreatedAt()
            );
        }
    }
}
