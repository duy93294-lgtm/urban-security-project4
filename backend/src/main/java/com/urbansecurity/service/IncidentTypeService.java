package com.urbansecurity.service;

import com.urbansecurity.dto.IncidentTypeDto;
import com.urbansecurity.entity.IncidentType;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.IncidentTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class IncidentTypeService {
    private final IncidentTypeRepository incidentTypeRepository;

    public List<IncidentType> findAll() {
        return incidentTypeRepository.findAll();
    }

    public IncidentType findById(Integer id) {
        return incidentTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy loại sự cố id=" + id));
    }

    @Transactional
    public IncidentType create(IncidentTypeDto.Request req) {
        if (incidentTypeRepository.existsByCode(req.code())) {
            throw new ConflictException("Mã loại sự cố đã tồn tại: " + req.code());
        }
        return incidentTypeRepository.save(IncidentType.builder()
                .code(req.code())
                .name(req.name())
                .defaultAgencies(req.defaultAgencies())
                .build());
    }

    @Transactional
    public IncidentType update(Integer id, IncidentTypeDto.Request req) {
        IncidentType type = findById(id);
        if (!type.getCode().equals(req.code()) && incidentTypeRepository.existsByCode(req.code())) {
            throw new ConflictException("Mã loại sự cố đã tồn tại: " + req.code());
        }
        type.setCode(req.code());
        type.setName(req.name());
        type.setDefaultAgencies(req.defaultAgencies());
        return incidentTypeRepository.save(type);
    }

    @Transactional
    public void delete(Integer id) {
        incidentTypeRepository.delete(findById(id));
    }
}
