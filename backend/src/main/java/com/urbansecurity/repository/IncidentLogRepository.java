package com.urbansecurity.repository;

import com.urbansecurity.entity.IncidentLog;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IncidentLogRepository extends JpaRepository<IncidentLog, Long> {
    @EntityGraph(attributePaths = {"incident", "actor", "dispatch"})
    List<IncidentLog> findByIncidentIdOrderByCreatedAtAsc(Long incidentId);

    void deleteByIncidentId(Long incidentId);
}
