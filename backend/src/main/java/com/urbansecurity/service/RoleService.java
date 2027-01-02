package com.urbansecurity.service;

import com.urbansecurity.dto.RoleDto;
import com.urbansecurity.entity.Role;
import com.urbansecurity.entity.enums.PermissionCode;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.RoleRepository;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class RoleService {
    private static final Set<String> CORE_ROLES = Set.of(
            "user", "admin", "firefighter", "medical", "traffic_police", "dispatcher"
    );

    private final RoleRepository roleRepository;

    @Transactional(readOnly = true)
    public List<RoleDto.Response> findAll() {
        return roleRepository.findAll(Sort.by(Sort.Direction.ASC, "id"))
                .stream()
                .map(RoleDto.Response::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public RoleDto.Response findById(Integer id) {
        return RoleDto.Response.from(getEntity(id));
    }

    public List<RoleDto.PermissionMeta> listPermissionCatalog() {
        return Arrays.stream(PermissionCode.values())
                .map(RoleDto.PermissionMeta::from)
                .toList();
    }

    @Transactional
    public RoleDto.Response create(RoleDto.Request req) {
        String code = req.code().trim().toLowerCase();
        if (roleRepository.existsByCode(code)) {
            throw new ConflictException("Mã vai trò đã tồn tại: " + code);
        }
        Set<String> perms = req.permissions() != null
                ? validatePermissions(req.permissions())
                : new LinkedHashSet<>(PermissionCode.defaultForRole(code));

        Role role = roleRepository.save(Role.builder()
                .code(code)
                .name(req.name().trim())
                .description(req.description())
                .scope(req.scope())
                .permissions(perms)
                .build());
        return RoleDto.Response.from(role);
    }

    @Transactional
    public RoleDto.Response update(Integer id, RoleDto.Request req, UserPrincipal principal) {
        Role role = getEntity(id);
        assertCanModifyRole(role, principal);

        String code = req.code().trim().toLowerCase();
        if (!role.getCode().equals(code) && roleRepository.existsByCode(code)) {
            throw new ConflictException("Mã vai trò đã tồn tại: " + code);
        }
        if (CORE_ROLES.contains(role.getCode()) && !role.getCode().equals(code)) {
            throw new BadRequestException("Không thể đổi mã của vai trò hệ thống cốt lõi");
        }
        role.setCode(code);
        role.setName(req.name().trim());
        if (req.description() != null) role.setDescription(req.description().trim());
        if (req.scope() != null) role.setScope(req.scope().trim());
        if (req.permissions() != null) {
            role.setPermissions(enforceAdminLockoutGuard(role.getCode(), validatePermissions(req.permissions())));
        }
        return RoleDto.Response.from(roleRepository.save(role));
    }

    @Transactional
    public RoleDto.Response updatePermissions(Integer id, Set<String> permissions, UserPrincipal principal) {
        Role role = getEntity(id);
        assertCanModifyRole(role, principal);
        Set<String> validated = enforceAdminLockoutGuard(role.getCode(), validatePermissions(permissions));
        role.setPermissions(validated);
        return RoleDto.Response.from(roleRepository.save(role));
    }

    @Transactional
    public void delete(Integer id) {
        Role role = getEntity(id);
        if (CORE_ROLES.contains(role.getCode().toLowerCase())) {
            throw new BadRequestException("Không thể xóa vai trò hệ thống cốt lõi: " + role.getName());
        }
        roleRepository.delete(role);
    }

    private Role getEntity(Integer id) {
        return roleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy vai trò id=" + id));
    }

    private void assertCanModifyRole(Role role, UserPrincipal principal) {
        if (principal != null && !principal.isAdmin() && role.getCode().equalsIgnoreCase(principal.roleCode())) {
            throw new ForbiddenException("Bạn không thể tự chỉnh sửa quyền của chính vai trò mình đang giữ");
        }
    }

    private Set<String> validatePermissions(Set<String> raw) {
        Set<String> allowed = PermissionCode.allCodes();
        Set<String> result = new LinkedHashSet<>();
        if (raw == null) return result;
        for (String code : raw) {
            if (code == null || code.isBlank()) continue;
            String normalized = code.trim().toUpperCase();
            if (!allowed.contains(normalized)) {
                throw new BadRequestException("Mã quyền không hợp lệ: " + code);
            }
            result.add(normalized);
        }
        return result;
    }

    private Set<String> enforceAdminLockoutGuard(String roleCode, Set<String> perms) {
        if ("admin".equalsIgnoreCase(roleCode)) {
            if (!perms.contains(PermissionCode.SYSTEM_CONFIG.name()) || !perms.contains(PermissionCode.USER_MANAGE.name())) {
                throw new BadRequestException("Vai trò Quản trị viên bắt buộc giữ quyền SYSTEM_CONFIG và USER_MANAGE để tránh khóa hệ thống");
            }
        }
        return perms;
    }
}
