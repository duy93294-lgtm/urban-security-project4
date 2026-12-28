package com.urbansecurity.repository;

import com.urbansecurity.entity.Unit;
import com.urbansecurity.entity.enums.AgencyType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UnitRepository extends JpaRepository<Unit, Long> {
    List<Unit> findByAgencyType(AgencyType agencyType);
}
