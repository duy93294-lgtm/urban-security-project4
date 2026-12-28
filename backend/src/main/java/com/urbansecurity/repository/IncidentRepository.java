package com.urbansecurity.repository;

import com.urbansecurity.entity.Incident;
import com.urbansecurity.entity.enums.IncidentStatus;
import com.urbansecurity.entity.enums.Severity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface IncidentRepository extends JpaRepository<Incident, Long> {
    Optional<Incident> findTopByCodeStartingWithOrderByCodeDesc(String prefix);

    @Query("""
            SELECT i FROM Incident i
            JOIN FETCH i.incidentType
            LEFT JOIN FETCH i.reporter
            LEFT JOIN FETCH i.verifiedBy
            WHERE (:status IS NULL OR i.status = :status)
              AND (:severity IS NULL OR i.severity = :severity)
            ORDER BY i.createdAt DESC
            """)
    List<Incident> findByFilters(
            @Param("status") IncidentStatus status,
            @Param("severity") Severity severity
    );
}
