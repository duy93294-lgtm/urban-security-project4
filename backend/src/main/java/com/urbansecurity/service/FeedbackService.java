package com.urbansecurity.service;

import com.urbansecurity.dto.FeedbackDto;
import com.urbansecurity.entity.Feedback;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.FeedbackCategory;
import com.urbansecurity.entity.enums.FeedbackStatus;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.FeedbackRepository;
import com.urbansecurity.repository.UserRepository;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class FeedbackService {
    private final FeedbackRepository feedbackRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final RealtimeEventService realtimeEventService;

    @Transactional(readOnly = true)
    public List<FeedbackDto.Response> findAll(UserPrincipal principal, FeedbackCategory category, FeedbackStatus status) {
        boolean canSeeAll = principal == null || principal.isAdmin() || principal.hasPermission("NOTIFICATION_MANAGE");
        Long scopeUserId = canSeeAll ? null : principal.id();
        return feedbackRepository.findByFilters(scopeUserId, category, status)
                .stream()
                .map(FeedbackDto.Response::from)
                .toList();
    }

    @Transactional
    public FeedbackDto.Response create(Long userId, FeedbackDto.CreateRequest req) {
        User user = userRepository.findByIdWithRoleAndUnit(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + userId));
        Feedback saved = feedbackRepository.save(Feedback.builder()
                .user(user)
                .category(req.category() != null ? req.category() : FeedbackCategory.SUGGESTION)
                .title(req.title().trim())
                .content(req.content().trim())
                .rating(req.rating())
                .status(FeedbackStatus.OPEN)
                .build());
        List<Long> notifiedAdmins = notificationService.notifyByPermission(
                "NOTIFICATION_MANAGE",
                user, null,
                "Góp ý mới từ " + user.getFullName() + ": " + saved.getTitle(),
                saved.getContent(),
                NotificationType.FEEDBACK,
                NotificationCategory.ADMIN,
                "FEEDBACK",
                Severity.LOW
        );
        java.util.Set<Long> sseTargets = new java.util.LinkedHashSet<>(notifiedAdmins);
        sseTargets.add(user.getId());
        realtimeEventService.sendToUsers(sseTargets, "FEEDBACK_CHANGED", Map.of("action", "CREATED", "id", saved.getId()));
        return FeedbackDto.Response.from(saved);
    }

    @Transactional
    public FeedbackDto.Response reply(Long id, Long adminId, FeedbackDto.ReplyRequest req) {
        Feedback feedback = feedbackRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy góp ý id=" + id));
        User admin = userRepository.findByIdWithRoleAndUnit(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy quản trị viên id=" + adminId));
        feedback.setStatus(req.status());
        feedback.setAdminReply(req.adminReply().trim());
        feedback.setRepliedBy(admin);
        feedback.setRepliedAt(LocalDateTime.now());
        Feedback saved = feedbackRepository.save(feedback);
        if (!feedback.getUser().getId().equals(admin.getId())) {
            notificationService.create(
                    feedback.getUser(),
                    admin,
                    null,
                    "Quản trị viên đã phản hồi góp ý: " + feedback.getTitle(),
                    saved.getAdminReply(),
                    NotificationType.FEEDBACK,
                    NotificationCategory.PERSONAL,
                    "FEEDBACK",
                    Severity.LOW,
                    NotificationActionStatus.COMPLETED
            );
        }
        realtimeEventService.sendToUsers(
                List.of(feedback.getUser().getId(), admin.getId()),
                "FEEDBACK_CHANGED",
                Map.of("action", "REPLIED", "id", id)
        );
        return FeedbackDto.Response.from(saved);
    }

    @Transactional
    public void delete(Long id, UserPrincipal principal) {
        Feedback feedback = feedbackRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy góp ý id=" + id));
        if (principal != null && !principal.isAdmin() && !feedback.getUser().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn chỉ có thể xóa góp ý của chính mình");
        }
        feedbackRepository.delete(feedback);
        realtimeEventService.broadcast("FEEDBACK_CHANGED", Map.of("action", "DELETED", "id", id));
    }
}
