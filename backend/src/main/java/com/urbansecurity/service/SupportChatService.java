package com.urbansecurity.service;

import com.urbansecurity.dto.SupportChatDto;
import com.urbansecurity.entity.SupportConversation;
import com.urbansecurity.entity.SupportMessage;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.ConversationStatus;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.SupportConversationRepository;
import com.urbansecurity.repository.SupportMessageRepository;
import com.urbansecurity.repository.UserRepository;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class SupportChatService {
    private final SupportConversationRepository conversationRepository;
    private final SupportMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final RealtimeEventService realtimeEventService;

    @Transactional(readOnly = true)
    public List<SupportChatDto.ConversationResponse> listConversations(UserPrincipal principal, ConversationStatus status) {
        boolean canManageAll = principal.isAdmin() || principal.hasPermission("NOTIFICATION_MANAGE");
        Long scopeUserId = canManageAll ? null : principal.id();
        return conversationRepository.findByFilters(scopeUserId, status).stream()
                .map(c -> toConversationResponse(c, principal.id()))
                .toList();
    }

    @Transactional
    public SupportChatDto.ConversationResponse openOrGetConversation(UserPrincipal principal, SupportChatDto.CreateConversationRequest req) {
        var existingOpen = conversationRepository.findFirstByUserIdAndStatusOrderByLastMessageAtDesc(
                principal.id(), ConversationStatus.OPEN);
        if (existingOpen.isPresent()) {
            SupportConversation conv = conversationRepository.findByIdWithUsers(existingOpen.get().getId()).orElseThrow();
            return toConversationResponse(conv, principal.id());
        }

        User user = userRepository.findByIdWithRoleAndUnit(principal.id())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + principal.id()));
        String subject = (req != null && req.subject() != null && !req.subject().isBlank())
                ? req.subject().trim()
                : "Hỗ trợ trực tuyến";

        SupportConversation saved = conversationRepository.save(SupportConversation.builder()
                .user(user)
                .subject(subject)
                .status(ConversationStatus.OPEN)
                .lastMessageAt(LocalDateTime.now())
                .build());
        Set<Long> sseTargets = new LinkedHashSet<>();
        sseTargets.add(user.getId());
        userRepository.findActiveByPermission("NOTIFICATION_MANAGE").forEach(a -> sseTargets.add(a.getId()));
        realtimeEventService.sendToUsers(sseTargets, "SUPPORT_CHAT_CHANGED", Map.of("action", "CONVERSATION_OPENED", "conversationId", saved.getId()));
        return SupportChatDto.ConversationResponse.from(saved, null, 0);
    }

    @Transactional
    public List<SupportChatDto.MessageResponse> getMessages(Long conversationId, UserPrincipal principal) {
        SupportConversation conv = getConversationOrThrow(conversationId);
        assertCanAccess(conv, principal);
        messageRepository.markIncomingAsRead(conversationId, principal.id());
        return messageRepository.findByConversationIdWithSender(conversationId).stream()
                .map(SupportChatDto.MessageResponse::from)
                .toList();
    }

    @Transactional
    public SupportChatDto.MessageResponse sendMessage(Long conversationId, UserPrincipal principal, SupportChatDto.SendMessageRequest req) {
        SupportConversation conv = getConversationOrThrow(conversationId);
        assertCanAccess(conv, principal);
        if (conv.getStatus() == ConversationStatus.CLOSED) {
            throw new BadRequestException("Phiên hỗ trợ đã đóng, không thể gửi thêm tin nhắn");
        }

        User sender = userRepository.findByIdWithRoleAndUnit(principal.id())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người gửi id=" + principal.id()));

        if (principal.isAdmin() && conv.getAssignedAdmin() == null) {
            conv.setAssignedAdmin(sender);
        }
        conv.setLastMessageAt(LocalDateTime.now());
        conversationRepository.save(conv);

        SupportMessage saved = messageRepository.save(SupportMessage.builder()
                .conversation(conv)
                .sender(sender)
                .content(req.content().trim())
                .isRead(false)
                .build());

        Set<Long> sseTargets = new LinkedHashSet<>();
        sseTargets.add(conv.getUser().getId());
        sseTargets.add(sender.getId());
        if (conv.getAssignedAdmin() != null) sseTargets.add(conv.getAssignedAdmin().getId());

        // Deliver private CHAT notification strictly to conversation participants only
        if (sender.getId().equals(conv.getUser().getId())) {
            if (conv.getAssignedAdmin() != null && !conv.getAssignedAdmin().getId().equals(sender.getId())) {
                notificationService.create(
                        conv.getAssignedAdmin(),
                        sender,
                        null,
                        "Tin nhắn hỗ trợ mới từ " + sender.getFullName(),
                        saved.getContent(),
                        NotificationType.SUPPORT_CHAT,
                        NotificationCategory.CHAT,
                        "SUPPORT",
                        Severity.MEDIUM,
                        NotificationActionStatus.PENDING
                );
            } else {
                List<Long> managerIds = notificationService.notifyByPermission(
                        "NOTIFICATION_MANAGE",
                        sender,
                        null,
                        "Tin nhắn hỗ trợ mới từ " + sender.getFullName(),
                        saved.getContent(),
                        NotificationType.SUPPORT_CHAT,
                        NotificationCategory.CHAT,
                        "SUPPORT",
                        Severity.MEDIUM
                );
                sseTargets.addAll(managerIds);
            }
        } else {
            notificationService.create(
                    conv.getUser(),
                    sender,
                    null,
                    "Phản hồi hỗ trợ từ " + sender.getFullName(),
                    saved.getContent(),
                    NotificationType.SUPPORT_CHAT,
                    NotificationCategory.CHAT,
                    "SUPPORT",
                    Severity.MEDIUM,
                    NotificationActionStatus.PENDING
            );
        }

        realtimeEventService.sendToUsers(sseTargets, "SUPPORT_CHAT_CHANGED", Map.of(
                "action", "MESSAGE_SENT",
                "conversationId", conv.getId(),
                "senderId", sender.getId()
        ));
        return SupportChatDto.MessageResponse.from(saved);
    }

    @Transactional
    public SupportChatDto.ConversationResponse updateStatus(Long conversationId, UserPrincipal adminPrincipal, ConversationStatus status) {
        SupportConversation conv = getConversationOrThrow(conversationId);
        conv.setStatus(status);
        if (conv.getAssignedAdmin() == null) {
            userRepository.findByIdWithRoleAndUnit(adminPrincipal.id()).ifPresent(conv::setAssignedAdmin);
        }
        SupportConversation saved = conversationRepository.save(conv);
        Set<Long> sseTargets = new LinkedHashSet<>();
        sseTargets.add(conv.getUser().getId());
        sseTargets.add(adminPrincipal.id());
        if (conv.getAssignedAdmin() != null) sseTargets.add(conv.getAssignedAdmin().getId());
        realtimeEventService.sendToUsers(sseTargets, "SUPPORT_CHAT_CHANGED", Map.of(
                "action", "STATUS_" + status.name(),
                "conversationId", conv.getId()
        ));
        return toConversationResponse(saved, adminPrincipal.id());
    }

    private SupportConversation getConversationOrThrow(Long id) {
        return conversationRepository.findByIdWithUsers(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phiên hỗ trợ id=" + id));
    }

    private void assertCanAccess(SupportConversation conv, UserPrincipal principal) {
        boolean canManageAll = principal.isAdmin() || principal.hasPermission("NOTIFICATION_MANAGE");
        if (!canManageAll && !conv.getUser().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn không có quyền truy cập phiên chat hỗ trợ này");
        }
    }

    private SupportChatDto.ConversationResponse toConversationResponse(SupportConversation c, Long viewerId) {
        String lastMsg = messageRepository.findTopByConversationIdOrderByCreatedAtDescIdDesc(c.getId())
                .map(SupportMessage::getContent)
                .orElse(null);
        long unread = messageRepository.countByConversationIdAndIsReadFalseAndSenderIdNot(c.getId(), viewerId);
        return SupportChatDto.ConversationResponse.from(c, lastMsg, unread);
    }
}
