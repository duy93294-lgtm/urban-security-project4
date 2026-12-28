package com.urbansecurity.repository;

import com.urbansecurity.entity.Feedback;
import com.urbansecurity.entity.enums.FeedbackCategory;
import com.urbansecurity.entity.enums.FeedbackStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {
    @Query("""
            SELECT f FROM Feedback f
            JOIN FETCH f.user
            LEFT JOIN FETCH f.repliedBy
            WHERE (:userId IS NULL OR f.user.id = :userId)
              AND (:category IS NULL OR f.category = :category)
              AND (:status IS NULL OR f.status = :status)
            ORDER BY f.createdAt DESC
            """)
    List<Feedback> findByFilters(
            @Param("userId") Long userId,
            @Param("category") FeedbackCategory category,
            @Param("status") FeedbackStatus status
    );
}
