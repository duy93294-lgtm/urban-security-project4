package com.urbansecurity.repository;

import com.urbansecurity.entity.IncidentDispatch;
import com.urbansecurity.entity.enums.DispatchStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IncidentDispatchRepository extends JpaRepository<IncidentDispatch, Long> {
    List<IncidentDispatch> findByIncidentIdOrderByAssignedAtAsc(Long incidentId);
    List<IncidentDispatch> findByAssigneeIdOrderByAssignedAtDesc(Long assigneeId);
    List<IncidentDispatch> findByStatusOrderByAssignedAtDesc(DispatchStatus status);
    void deleteByIncidentId(Long incidentId);
}
