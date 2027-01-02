package com.urbansecurity.repository;

import com.urbansecurity.entity.Notification;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    @Query("""
            SELECT n FROM Notification n
            JOIN FETCH n.user u
            JOIN FETCH u.role
            LEFT JOIN FETCH n.sender s
            LEFT JOIN FETCH s.role
            LEFT JOIN FETCH n.incident
            WHERE n.id = :id
            """)
    Optional<Notification> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            SELECT n FROM Notification n
            JOIN FETCH n.user u
            JOIN FETCH u.role
            LEFT JOIN FETCH n.sender s
            LEFT JOIN FETCH s.role
            LEFT JOIN FETCH n.incident
            WHERE n.user.id = :userId
            ORDER BY n.createdAt DESC
            """)
    List<Notification> findByUserIdOrderByCreatedAtDesc(@Param("userId") Long userId);

    @Query("""
            SELECT n FROM Notification n
            JOIN FETCH n.user u
            JOIN FETCH u.role
            LEFT JOIN FETCH n.sender s
            LEFT JOIN FETCH s.role
            LEFT JOIN FETCH n.incident
            WHERE n.user.id = :userId AND n.isRead = :isRead
            ORDER BY n.createdAt DESC
            """)
    List<Notification> findByUserIdAndIsReadOrderByCreatedAtDesc(@Param("userId") Long userId, @Param("isRead") Boolean isRead);

    @Query("""
            SELECT n FROM Notification n
            JOIN FETCH n.user u
            JOIN FETCH u.role
            LEFT JOIN FETCH n.sender s
            LEFT JOIN FETCH s.role
            LEFT JOIN FETCH n.incident inc
            WHERE n.user.id = :userId
              AND n.category IN :allowedCategories
              AND (:category IS NULL OR n.category = :category)
              AND (:type IS NULL OR n.type = :type)
              AND (:moduleGroup IS NULL OR n.moduleGroup = :moduleGroup)
              AND (:isRead IS NULL OR n.isRead = :isRead)
              AND (:priority IS NULL OR n.priority = :priority)
              AND (:actionStatus IS NULL OR n.actionStatus = :actionStatus)
              AND (:since IS NULL OR n.createdAt >= :since)
            ORDER BY n.createdAt DESC
            """)
    List<Notification> findByUserFiltered(
            @Param("userId") Long userId,
            @Param("allowedCategories") Collection<NotificationCategory> allowedCategories,
            @Param("category") NotificationCategory category,
            @Param("type") NotificationType type,
            @Param("moduleGroup") String moduleGroup,
            @Param("isRead") Boolean isRead,
            @Param("priority") Severity priority,
            @Param("actionStatus") NotificationActionStatus actionStatus,
            @Param("since") LocalDateTime since
    );

    void deleteByIncidentId(Long incidentId);
}
