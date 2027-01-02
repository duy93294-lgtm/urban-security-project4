package com.urbansecurity.repository;

import com.urbansecurity.entity.IncidentDispatch;
import com.urbansecurity.entity.enums.DispatchStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface IncidentDispatchRepository extends JpaRepository<IncidentDispatch, Long> {
    @Override
    @EntityGraph(attributePaths = {"incident", "unit", "assignee", "dispatchedBy"})
    List<IncidentDispatch> findAll();

    @EntityGraph(attributePaths = {"incident", "unit", "assignee", "dispatchedBy"})
    List<IncidentDispatch> findByIncidentIdOrderByAssignedAtAsc(Long incidentId);

    @EntityGraph(attributePaths = {"incident", "unit", "assignee", "dispatchedBy"})
    List<IncidentDispatch> findByAssigneeIdOrderByAssignedAtDesc(Long assigneeId);

    @EntityGraph(attributePaths = {"incident", "unit", "assignee", "dispatchedBy"})
    @Query("""
            SELECT d FROM IncidentDispatch d
            WHERE d.assignee.id = :userId
               OR (d.assignee IS NULL AND :unitId IS NOT NULL AND d.unit.id = :unitId)
            ORDER BY d.assignedAt DESC
            """)
    List<IncidentDispatch> findForResponder(@Param("userId") Long userId, @Param("unitId") Long unitId);

    @EntityGraph(attributePaths = {"incident", "unit", "assignee", "dispatchedBy"})
    List<IncidentDispatch> findByStatusOrderByAssignedAtDesc(DispatchStatus status);

    void deleteByIncidentId(Long incidentId);
}
