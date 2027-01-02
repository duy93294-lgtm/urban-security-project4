package com.urbansecurity.service;

import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.Incident;
import com.urbansecurity.entity.Notification;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.IncidentRepository;
import com.urbansecurity.repository.NotificationRepository;
import com.urbansecurity.repository.UserRepository;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class NotificationService {
    private static final List<String> FALLBACK_ADMIN_ROLES = List.of("admin", "dispatcher");

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final IncidentRepository incidentRepository;
    private final RealtimeEventService realtimeEventService;

    /**
     * Defense-in-depth category eligibility by actual permissions of the logged-in principal.
     * - Citizens: PERSONAL, CHAT, SYSTEM, SYSTEM_BROADCAST (never ADMIN or WORK)
     * - Responders: PERSONAL, WORK, CHAT, SYSTEM, SYSTEM_BROADCAST (never ADMIN)
     * - Admin / roles with management permissions: all 6 categories (still strictly scoped to own userId)
     */
    public Set<NotificationCategory> allowedCategoriesFor(UserPrincipal principal) {
        if (principal == null) {
            return EnumSet.allOf(NotificationCategory.class);
        }
        EnumSet<NotificationCategory> allowed = EnumSet.of(
                NotificationCategory.PERSONAL,
                NotificationCategory.CHAT,
                NotificationCategory.SYSTEM,
                NotificationCategory.SYSTEM_BROADCAST
        );
        boolean isManager = principal.isAdmin()
                || principal.hasPermission("VERIFY_APPROVE")
                || principal.hasPermission("DISPATCH_MANAGE")
                || principal.hasPermission("USER_MANAGE")
                || principal.hasPermission("NOTIFICATION_MANAGE")
                || principal.hasPermission("SYSTEM_CONFIG");
        boolean isWorker = isManager
                || principal.hasPermission("TASK_ACCEPT")
                || principal.hasPermission("STATUS_UPDATE");
        if (isWorker) {
            allowed.add(NotificationCategory.WORK);
        }
        if (isManager) {
            allowed.add(NotificationCategory.ADMIN);
        }
        return allowed;
    }

    @Transactional(readOnly = true)
    public List<SecondaryDtos.NotificationResponse> findByUser(Long userId, Boolean isRead) {
        List<Notification> list = isRead != null
                ? notificationRepository.findByUserIdAndIsReadOrderByCreatedAtDesc(userId, isRead)
                : notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return list.stream().map(SecondaryDtos.NotificationResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public SecondaryDtos.NotificationResponse findByIdForUser(Long id, UserPrincipal principal) {
        Notification notification = notificationRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        assertReceiverOnly(notification, principal);
        if (principal != null && !allowedCategoriesFor(principal).contains(notification.getCategory())) {
            throw new ForbiddenException("Vai trò của bạn không có quyền xem loại thông báo này");
        }
        return SecondaryDtos.NotificationResponse.from(notification);
    }

    @Transactional(readOnly = true)
    public List<SecondaryDtos.NotificationResponse> findFiltered(
            UserPrincipal principal,
            Long userId,
            String search,
            NotificationCategory category,
            NotificationType type,
            String moduleGroup,
            Boolean isRead,
            Severity priority,
            NotificationActionStatus actionStatus,
            Integer days
    ) {
        Long receiverId = principal != null ? principal.id() : userId;
        Set<NotificationCategory> allowed = allowedCategoriesFor(principal);
        if (category != null && !allowed.contains(category)) {
            return List.of();
        }
        LocalDateTime since = (days != null && days > 0) ? LocalDateTime.now().minusDays(days) : null;
        String cleanGroup = (moduleGroup != null && !moduleGroup.isBlank()) ? moduleGroup.trim().toUpperCase(Locale.ROOT) : null;
        List<Notification> list = notificationRepository.findByUserFiltered(
                receiverId, allowed, category, type, cleanGroup, isRead, priority, actionStatus, since
        );
        if (search != null && !search.isBlank()) {
            String q = search.trim().toLowerCase(Locale.ROOT);
            list = list.stream().filter(n ->
                    (n.getTitle() != null && n.getTitle().toLowerCase(Locale.ROOT).contains(q))
                    || (n.getBody() != null && n.getBody().toLowerCase(Locale.ROOT).contains(q))
                    || (n.getIncident() != null && n.getIncident().getCode() != null && n.getIncident().getCode().toLowerCase(Locale.ROOT).contains(q))
                    || (n.getSender() != null && n.getSender().getFullName() != null && n.getSender().getFullName().toLowerCase(Locale.ROOT).contains(q))
            ).toList();
        }
        return list.stream().map(SecondaryDtos.NotificationResponse::from).toList();
    }

    // Backwards-compatible overload for existing tests
    @Transactional(readOnly = true)
    public List<SecondaryDtos.NotificationResponse> findFiltered(
            Long userId,
            String search,
            NotificationType type,
            String moduleGroup,
            Boolean isRead,
            Severity priority,
            NotificationActionStatus actionStatus,
            Integer days
    ) {
        return findFiltered(null, userId, search, null, type, moduleGroup, isRead, priority, actionStatus, days);
    }

    @Transactional
    public Notification create(
            User recipient,
            User sender,
            Incident incident,
            String title,
            String body,
            NotificationType type,
            NotificationCategory category,
            String moduleGroup,
            Severity priority,
            NotificationActionStatus actionStatus
    ) {
        if (recipient == null) return null;
        NotificationCategory resolvedCat = category != null ? category : NotificationCategory.PERSONAL;
        String targetRole = recipient.getRole() != null ? recipient.getRole().getCode() : null;

        Notification saved = notificationRepository.save(Notification.builder()
                .user(recipient)
                .sender(sender)
                .incident(incident)
                .title(title)
                .body(body)
                .type(type != null ? type : NotificationType.SYSTEM)
                .category(resolvedCat)
                .targetRole(targetRole)
                .moduleGroup(moduleGroup != null ? moduleGroup : "SYSTEM")
                .priority(priority != null ? priority : Severity.MEDIUM)
                .actionStatus(actionStatus != null ? actionStatus : NotificationActionStatus.PENDING)
                .isRead(false)
                .build());

        // Deliver ONLY to the exact recipient's authenticated SSE channel (never global broadcast)
        realtimeEventService.sendToUser(recipient.getId(), "NOTIFICATION_CHANGED", Map.of(
                "userId", recipient.getId(),
                "notificationId", saved.getId(),
                "type", saved.getType().name(),
                "category", saved.getCategory().name()
        ));
        return saved;
    }

    // Overload defaulting to PERSONAL category
    @Transactional
    public Notification create(
            User recipient,
            User sender,
            Incident incident,
            String title,
            String body,
            NotificationType type,
            String moduleGroup,
            Severity priority,
            NotificationActionStatus actionStatus
    ) {
        return create(recipient, sender, incident, title, body, type, NotificationCategory.PERSONAL, moduleGroup, priority, actionStatus);
    }

    /**
     * Send an ADMIN-scoped operational notification strictly to active users whose role holds the required permission.
     * Creates independent rows per recipient so read states never interfere.
     */
    @Transactional
    public List<Long> notifyByPermission(
            String permissionCode,
            User sender,
            Incident incident,
            String title,
            String body,
            NotificationType type,
            NotificationCategory category,
            String moduleGroup,
            Severity priority
    ) {
        List<User> recipients = userRepository.findActiveByPermission(permissionCode);
        if (recipients.isEmpty()) {
            recipients = userRepository.findActiveByRoleCodes(FALLBACK_ADMIN_ROLES);
        }
        List<Long> notifiedIds = new ArrayList<>();
        Set<Long> seen = new LinkedHashSet<>();
        for (User recipient : recipients) {
            if (sender != null && recipient.getId().equals(sender.getId())) continue;
            if (!seen.add(recipient.getId())) continue;
            create(recipient, sender, incident, title, body, type, category, moduleGroup, priority, NotificationActionStatus.PENDING);
            notifiedIds.add(recipient.getId());
        }
        return notifiedIds;
    }

    @Transactional
    public void notifyAdmins(
            User sender,
            Incident incident,
            String title,
            String body,
            NotificationType type,
            String moduleGroup,
            Severity priority
    ) {
        notifyByPermission("VERIFY_APPROVE", sender, incident, title, body, type, NotificationCategory.ADMIN, moduleGroup, priority);
    }

    /**
     * Send a targeted notification to specific user IDs OR an explicit system-wide broadcast (requires confirmation).
     * Creates independent notification rows per recipient with independent isRead status.
     */
    @Transactional
    public List<SecondaryDtos.NotificationResponse> sendTargeted(
            UserPrincipal senderPrincipal,
            SecondaryDtos.SendNotificationRequest req
    ) {
        if (senderPrincipal == null || (!senderPrincipal.isAdmin() && !senderPrincipal.hasPermission("NOTIFICATION_MANAGE"))) {
            throw new ForbiddenException("Bạn không có quyền gửi thông báo quản trị hoặc thông báo hệ thống");
        }
        User sender = userRepository.findByIdWithRoleAndUnit(senderPrincipal.id())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người gửi"));
        Incident incident = req.incidentId() != null
                ? incidentRepository.findById(req.incidentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sự cố id=" + req.incidentId()))
                : null;

        NotificationCategory category = req.category() != null ? req.category() : NotificationCategory.PERSONAL;
        NotificationType type = req.type() != null ? req.type() : NotificationType.SYSTEM;
        Severity priority = req.priority() != null ? req.priority() : Severity.MEDIUM;

        List<User> recipients;
        if (category == NotificationCategory.SYSTEM_BROADCAST) {
            if (!Boolean.TRUE.equals(req.confirmSystemWide())) {
                throw new BadRequestException("Vui lòng xác nhận phạm vi gửi toàn hệ thống (confirmSystemWide=true)");
            }
            recipients = userRepository.findAllActiveWithRole();
        } else {
            if (req.recipientIds() == null || req.recipientIds().isEmpty()) {
                throw new BadRequestException("Vui lòng chọn ít nhất một tài khoản người nhận cụ thể");
            }
            recipients = userRepository.findActiveByIdsWithRole(req.recipientIds());
            if (recipients.isEmpty()) {
                throw new BadRequestException("Không tìm thấy tài khoản người nhận hợp lệ");
            }
            if (category == NotificationCategory.ADMIN) {
                for (User r : recipients) {
                    boolean isManager = "admin".equalsIgnoreCase(r.getRole().getCode())
                            || (r.getRole().getPermissions() != null && (
                            r.getRole().getPermissions().contains("VERIFY_APPROVE")
                                    || r.getRole().getPermissions().contains("DISPATCH_MANAGE")
                                    || r.getRole().getPermissions().contains("NOTIFICATION_MANAGE")
                                    || r.getRole().getPermissions().contains("USER_MANAGE")));
                    if (!isManager) {
                        throw new BadRequestException("Không thể gửi thông báo quản trị nội bộ tới tài khoản không có quyền quản trị: " + r.getFullName());
                    }
                }
            } else if (category == NotificationCategory.WORK) {
                for (User r : recipients) {
                    boolean isWorker = !"user".equalsIgnoreCase(r.getRole().getCode())
                            && ("admin".equalsIgnoreCase(r.getRole().getCode())
                            || (r.getRole().getPermissions() != null && (
                            r.getRole().getPermissions().contains("TASK_ACCEPT")
                                    || r.getRole().getPermissions().contains("STATUS_UPDATE")
                                    || r.getRole().getPermissions().contains("DISPATCH_MANAGE")
                                    || r.getRole().getPermissions().contains("VERIFY_APPROVE"))));
                    if (!isWorker) {
                        throw new BadRequestException("Không thể gửi thông báo công việc tới tài khoản Người dân: " + r.getFullName());
                    }
                }
            }
        }

        String moduleGroup = switch (category) {
            case ADMIN -> "ADMIN";
            case WORK -> "DISPATCH";
            case CHAT -> "SUPPORT";
            case SYSTEM, SYSTEM_BROADCAST -> "SYSTEM";
            case PERSONAL -> "PERSONAL";
        };

        List<SecondaryDtos.NotificationResponse> created = new ArrayList<>();
        Set<Long> seen = new LinkedHashSet<>();
        for (User recipient : recipients) {
            if (!seen.add(recipient.getId())) continue;
            Notification saved = create(
                    recipient,
                    sender,
                    incident,
                    req.title().trim(),
                    req.body().trim(),
                    type,
                    category,
                    moduleGroup,
                    priority,
                    NotificationActionStatus.PENDING
            );
            created.add(SecondaryDtos.NotificationResponse.from(saved));
        }
        return created;
    }

    @Transactional
    public SecondaryDtos.NotificationResponse markAsRead(Long id, UserPrincipal principal) {
        Notification notification = notificationRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        assertReceiverOnly(notification, principal);
        notification.setIsRead(true);
        return SecondaryDtos.NotificationResponse.from(notificationRepository.save(notification));
    }

    @Transactional
    public SecondaryDtos.NotificationResponse markAsRead(Long id) {
        return markAsRead(id, null);
    }

    @Transactional
    public SecondaryDtos.NotificationResponse updateActionStatus(
            Long id,
            NotificationActionStatus actionStatus,
            UserPrincipal principal
    ) {
        Notification notification = notificationRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        assertReceiverOnly(notification, principal);
        notification.setActionStatus(actionStatus);
        if (actionStatus == NotificationActionStatus.COMPLETED || actionStatus == NotificationActionStatus.ARCHIVED) {
            notification.setIsRead(true);
        }
        return SecondaryDtos.NotificationResponse.from(notificationRepository.save(notification));
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        List<Notification> unread = notificationRepository.findByUserIdAndIsReadOrderByCreatedAtDesc(userId, false);
        unread.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(unread);
        return unread.size();
    }

    @Transactional
    public void delete(Long id, UserPrincipal principal) {
        Notification notification = notificationRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        assertReceiverOnly(notification, principal);
        notificationRepository.delete(notification);
    }

    @Transactional
    public void delete(Long id) {
        delete(id, null);
    }

    /**
     * Strict owner-only enforcement: even Admin cannot read, mark-read, or delete
     * another user's private notification row (prevents cross-user read-state mutation).
     */
    private void assertReceiverOnly(Notification notification, UserPrincipal principal) {
        if (principal != null && !notification.getUser().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn chỉ có quyền truy cập và thao tác trên thông báo của chính mình");
        }
    }
}
