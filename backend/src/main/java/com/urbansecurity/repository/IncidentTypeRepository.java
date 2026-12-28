package com.urbansecurity.repository;

import com.urbansecurity.entity.IncidentType;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IncidentTypeRepository extends JpaRepository<IncidentType, Integer> {
    boolean existsByCode(String code);
}
