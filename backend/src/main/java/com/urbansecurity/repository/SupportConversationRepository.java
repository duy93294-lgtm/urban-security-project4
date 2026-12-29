package com.urbansecurity.repository;

import com.urbansecurity.entity.SupportConversation;
import com.urbansecurity.entity.enums.ConversationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SupportConversationRepository extends JpaRepository<SupportConversation, Long> {
    @Query("""
            SELECT c FROM SupportConversation c
            JOIN FETCH c.user u
            JOIN FETCH u.role
            LEFT JOIN FETCH c.assignedAdmin
            WHERE (:userId IS NULL OR u.id = :userId)
              AND (:status IS NULL OR c.status = :status)
            ORDER BY c.lastMessageAt DESC
            """)
    List<SupportConversation> findByFilters(
            @Param("userId") Long userId,
            @Param("status") ConversationStatus status
    );

    @Query("""
            SELECT c FROM SupportConversation c
            JOIN FETCH c.user u
            JOIN FETCH u.role
            LEFT JOIN FETCH c.assignedAdmin
            WHERE c.id = :id
            """)
    Optional<SupportConversation> findByIdWithUsers(@Param("id") Long id);

    Optional<SupportConversation> findFirstByUserIdAndStatusOrderByLastMessageAtDesc(Long userId, ConversationStatus status);
}
