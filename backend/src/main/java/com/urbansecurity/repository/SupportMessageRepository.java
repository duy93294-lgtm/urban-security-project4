package com.urbansecurity.repository;

import com.urbansecurity.entity.SupportMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SupportMessageRepository extends JpaRepository<SupportMessage, Long> {
    @Query("""
            SELECT m FROM SupportMessage m
            JOIN FETCH m.sender s
            JOIN FETCH s.role
            WHERE m.conversation.id = :conversationId
            ORDER BY m.createdAt ASC, m.id ASC
            """)
    List<SupportMessage> findByConversationIdWithSender(@Param("conversationId") Long conversationId);

    Optional<SupportMessage> findTopByConversationIdOrderByCreatedAtDescIdDesc(Long conversationId);

    long countByConversationIdAndIsReadFalseAndSenderIdNot(Long conversationId, Long viewerId);

    @Modifying
    @Query("UPDATE SupportMessage m SET m.isRead = true WHERE m.conversation.id = :conversationId AND m.sender.id <> :viewerId AND m.isRead = false")
    int markIncomingAsRead(@Param("conversationId") Long conversationId, @Param("viewerId") Long viewerId);
}
