package com.urbansecurity.service;

import com.urbansecurity.dto.AnnouncementDto;
import com.urbansecurity.entity.SystemAnnouncement;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.AnnouncementLevel;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.SystemAnnouncementRepository;
import com.urbansecurity.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AnnouncementService {
    private final SystemAnnouncementRepository repository;
    private final UserRepository userRepository;
    private final RealtimeEventService realtimeEventService;

    @Transactional(readOnly = true)
    public AnnouncementDto.Response getActive() {
        return repository.findCurrentActive().map(AnnouncementDto.Response::from).orElse(null);
    }

    @Transactional(readOnly = true)
    public List<AnnouncementDto.Response> findAll() {
        return repository.findAllOrderByUpdatedAtDesc().stream()
                .map(AnnouncementDto.Response::from)
                .toList();
    }

    @Transactional
    public AnnouncementDto.Response create(Long adminId, AnnouncementDto.SaveRequest req) {
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy quản trị viên id=" + adminId));
        boolean active = req.isActive() == null || req.isActive();
        if (active) {
            repository.deactivateAll();
        }
        SystemAnnouncement saved = repository.save(SystemAnnouncement.builder()
                .message(req.message().trim())
                .level(req.level() != null ? req.level() : AnnouncementLevel.CRITICAL)
                .isActive(active)
                .updatedBy(admin)
                .build());
        realtimeEventService.broadcastPublic("ANNOUNCEMENT_CHANGED", Map.of("action", "CREATED", "id", saved.getId()));
        return AnnouncementDto.Response.from(saved);
    }

    @Transactional
    public AnnouncementDto.Response toggle(Long id, boolean active, Long adminId) {
        SystemAnnouncement item = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy quản trị viên id=" + adminId));
        if (active) {
            repository.deactivateAll();
        }
        item.setIsActive(active);
        item.setUpdatedBy(admin);
        SystemAnnouncement saved = repository.save(item);
        realtimeEventService.broadcastPublic("ANNOUNCEMENT_CHANGED", Map.of("action", "TOGGLED", "id", id));
        return AnnouncementDto.Response.from(saved);
    }

    @Transactional
    public void delete(Long id) {
        SystemAnnouncement item = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        repository.delete(item);
        realtimeEventService.broadcastPublic("ANNOUNCEMENT_CHANGED", Map.of("action", "DELETED", "id", id));
    }
}
