package com.urbansecurity.repository;

import com.urbansecurity.dto.UnitRatingStat;
import com.urbansecurity.entity.IncidentReview;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface IncidentReviewRepository extends JpaRepository<IncidentReview, Long> {
    @Override
    @EntityGraph(attributePaths = {"incident", "dispatch", "dispatch.unit", "reviewer"})
    List<IncidentReview> findAll();

    @EntityGraph(attributePaths = {"incident", "dispatch", "dispatch.unit", "reviewer"})
    List<IncidentReview> findByIncidentIdOrderByCreatedAtDesc(Long incidentId);
    void deleteByIncidentId(Long incidentId);
    boolean existsByIncidentIdAndDispatchIdAndReviewerId(Long incidentId, Long dispatchId, Long reviewerId);
    boolean existsByIncidentIdAndDispatchIsNullAndReviewerId(Long incidentId, Long reviewerId);

    @Query("""
            SELECT new com.urbansecurity.dto.UnitRatingStat(
                u.id,
                u.name,
                u.agencyType,
                COUNT(r.id),
                AVG(r.rating),
                AVG(r.responseSpeedRating),
                AVG(r.professionalismRating)
            )
            FROM IncidentReview r
            JOIN r.dispatch d
            JOIN d.unit u
            GROUP BY u.id, u.name, u.agencyType
            ORDER BY AVG(r.rating) DESC
            """)
    List<UnitRatingStat> findUnitRatingStats();
}
