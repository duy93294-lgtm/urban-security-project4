package com.urbansecurity.entity;

import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sender_id")
    private User sender;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "incident_id")
    private Incident incident;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String body;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 40)
    private NotificationType type = NotificationType.SYSTEM;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 30)
    private NotificationCategory category = NotificationCategory.PERSONAL;

    @Column(name = "target_role", length = 40)
    private String targetRole;

    @Builder.Default
    @Column(name = "module_group", nullable = false, length = 40)
    private String moduleGroup = "SYSTEM";

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false, length = 20)
    private Severity priority = Severity.MEDIUM;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "action_status", nullable = false, length = 30)
    private NotificationActionStatus actionStatus = NotificationActionStatus.PENDING;

    @Builder.Default
    @Column(name = "is_read")
    private Boolean isRead = false;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (isRead == null) isRead = false;
        if (type == null) type = NotificationType.SYSTEM;
        if (category == null) category = NotificationCategory.PERSONAL;
        if (moduleGroup == null) moduleGroup = "SYSTEM";
        if (priority == null) priority = Severity.MEDIUM;
        if (actionStatus == null) actionStatus = NotificationActionStatus.PENDING;
    }
}
