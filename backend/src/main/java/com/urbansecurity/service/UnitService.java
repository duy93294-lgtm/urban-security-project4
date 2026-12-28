package com.urbansecurity.service;

import com.urbansecurity.dto.UnitDto;
import com.urbansecurity.entity.Unit;
import com.urbansecurity.entity.enums.AgencyType;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.UnitRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UnitService {
    private final UnitRepository unitRepository;

    public List<Unit> findAll(AgencyType agencyType) {
        return agencyType != null ? unitRepository.findByAgencyType(agencyType) : unitRepository.findAll();
    }

    public Unit findById(Long id) {
        return unitRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn vị id=" + id));
    }

    @Transactional
    public Unit create(UnitDto.Request req) {
        Unit unit = Unit.builder()
                .name(req.name())
                .agencyType(req.agencyType())
                .phone(req.phone())
                .address(req.address())
                .lat(req.lat())
                .lng(req.lng())
                .isActive(req.isActive() != null ? req.isActive() : true)
                .build();
        return unitRepository.save(unit);
    }

    @Transactional
    public Unit update(Long id, UnitDto.Request req) {
        Unit unit = findById(id);
        unit.setName(req.name());
        unit.setAgencyType(req.agencyType());
        unit.setPhone(req.phone());
        unit.setAddress(req.address());
        unit.setLat(req.lat());
        unit.setLng(req.lng());
        if (req.isActive() != null) unit.setIsActive(req.isActive());
        return unitRepository.save(unit);
    }

    @Transactional
    public void delete(Long id) {
        unitRepository.delete(findById(id));
    }
}
