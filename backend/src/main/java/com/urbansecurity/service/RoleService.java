package com.urbansecurity.service;

import com.urbansecurity.dto.RoleDto;
import com.urbansecurity.entity.Role;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.RoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class RoleService {
    private final RoleRepository roleRepository;

    public List<Role> findAll() {
        return roleRepository.findAll();
    }

    public Role findById(Integer id) {
        return roleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy vai trò id=" + id));
    }

    @Transactional
    public Role create(RoleDto.Request req) {
        if (roleRepository.existsByCode(req.code())) {
            throw new ConflictException("Mã vai trò đã tồn tại: " + req.code());
        }
        return roleRepository.save(Role.builder().code(req.code()).name(req.name()).build());
    }

    @Transactional
    public Role update(Integer id, RoleDto.Request req) {
        Role role = findById(id);
        if (!role.getCode().equals(req.code()) && roleRepository.existsByCode(req.code())) {
            throw new ConflictException("Mã vai trò đã tồn tại: " + req.code());
        }
        role.setCode(req.code());
        role.setName(req.name());
        return roleRepository.save(role);
    }

    @Transactional
    public void delete(Integer id) {
        roleRepository.delete(findById(id));
    }
}
