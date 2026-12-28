package com.urbansecurity.repository;

import com.urbansecurity.entity.SystemAnnouncement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface SystemAnnouncementRepository extends JpaRepository<SystemAnnouncement, Long> {
    @Query("SELECT a FROM SystemAnnouncement a LEFT JOIN FETCH a.updatedBy WHERE a.isActive = true ORDER BY a.updatedAt DESC")
    List<SystemAnnouncement> findActiveOrderByUpdatedAtDesc();

    @Query("SELECT a FROM SystemAnnouncement a LEFT JOIN FETCH a.updatedBy ORDER BY a.updatedAt DESC")
    List<SystemAnnouncement> findAllOrderByUpdatedAtDesc();

    @Modifying
    @Query("UPDATE SystemAnnouncement a SET a.isActive = false WHERE a.isActive = true")
    void deactivateAll();

    default Optional<SystemAnnouncement> findCurrentActive() {
        return findActiveOrderByUpdatedAtDesc().stream().findFirst();
    }
}
