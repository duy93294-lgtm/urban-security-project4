package com.urbansecurity.service;

import com.urbansecurity.dto.UserDto;
import com.urbansecurity.entity.Role;
import com.urbansecurity.entity.Unit;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.DutyStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.entity.enums.UserStatus;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.RoleRepository;
import com.urbansecurity.repository.UnitRepository;
import com.urbansecurity.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UnitRepository unitRepository;
    private final PasswordEncoder passwordEncoder;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public List<UserDto.Response> findAll(Integer roleId, String roleCode, DutyStatus dutyStatus) {
        return userRepository.findByFilters(roleId, roleCode, dutyStatus)
                .stream()
                .map(UserDto.Response::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserDto.Response findById(Long id) {
        return UserDto.Response.from(getEntity(id));
    }

    public User getEntity(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + id));
    }

    @Transactional
    public UserDto.Response create(UserDto.CreateRequest req) {
        if (userRepository.existsByPhone(req.phone())) {
            throw new ConflictException("Số điện thoại đã được sử dụng: " + req.phone());
        }
        if (req.email() != null && !req.email().isBlank() && userRepository.existsByEmail(req.email())) {
            throw new ConflictException("Email đã được sử dụng: " + req.email());
        }
        Role role = roleRepository.findById(req.roleId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy vai trò id=" + req.roleId()));
        Unit unit = req.unitId() != null
                ? unitRepository.findById(req.unitId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn vị id=" + req.unitId()))
                : null;

        User user = User.builder()
                .role(role)
                .unit(unit)
                .fullName(req.fullName())
                .email(req.email())
                .phone(req.phone())
                .passwordHash(passwordEncoder.encode(req.password()))
                .avatarUrl(req.avatarUrl())
                .dutyStatus(req.dutyStatus() != null ? req.dutyStatus() : DutyStatus.OFFLINE)
                .currentLat(req.currentLat())
                .currentLng(req.currentLng())
                .status(req.status() != null ? req.status() : UserStatus.ACTIVE)
                .build();

        return UserDto.Response.from(userRepository.save(user));
    }

    @Transactional
    public UserDto.Response update(Long id, UserDto.UpdateRequest req) {
        User user = getEntity(id);
        if (!user.getPhone().equals(req.phone()) && userRepository.existsByPhone(req.phone())) {
            throw new ConflictException("Số điện thoại đã được sử dụng: " + req.phone());
        }
        if (req.email() != null && !req.email().isBlank()
                && !req.email().equals(user.getEmail())
                && userRepository.existsByEmail(req.email())) {
            throw new ConflictException("Email đã được sử dụng: " + req.email());
        }
        Role role = roleRepository.findById(req.roleId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy vai trò id=" + req.roleId()));
        Unit unit = req.unitId() != null
                ? unitRepository.findById(req.unitId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn vị id=" + req.unitId()))
                : null;

        user.setRole(role);
        user.setUnit(unit);
        user.setFullName(req.fullName());
        user.setEmail(req.email());
        user.setPhone(req.phone());
        if (req.password() != null && !req.password().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(req.password()));
        }
        user.setAvatarUrl(req.avatarUrl());
        if (req.dutyStatus() != null) user.setDutyStatus(req.dutyStatus());
        user.setCurrentLat(req.currentLat());
        user.setCurrentLng(req.currentLng());
        if (req.status() != null) user.setStatus(req.status());

        return UserDto.Response.from(userRepository.save(user));
    }

    @Transactional
    public UserDto.Response updateMyDuty(Long id, UserDto.DutyUpdateRequest req) {
        User user = getEntity(id);
        DutyStatus oldStatus = user.getDutyStatus();
        if (req.dutyStatus() != null) user.setDutyStatus(req.dutyStatus());
        if (req.currentLat() != null) user.setCurrentLat(req.currentLat());
        if (req.currentLng() != null) user.setCurrentLng(req.currentLng());
        User saved = userRepository.save(user);
        if (req.dutyStatus() != null && req.dutyStatus() != oldStatus
                && !"user".equalsIgnoreCase(saved.getRole().getCode())) {
            notificationService.notifyByPermission(
                    "USER_MANAGE",
                    saved,
                    null,
                    "Nhân sự cập nhật trạng thái trực: " + saved.getFullName(),
                    "Cán bộ " + saved.getFullName() + " (" + saved.getRole().getName() + ") chuyển trạng thái từ "
                            + (oldStatus != null ? oldStatus.name() : "OFFLINE") + " sang " + saved.getDutyStatus().name() + ".",
                    NotificationType.STAFF_STATUS,
                    NotificationCategory.ADMIN,
                    "STAFF",
                    Severity.LOW
            );
        }
        return UserDto.Response.from(saved);
    }

    @Transactional
    public UserDto.Response updateMyProfile(Long id, UserDto.ProfileUpdateRequest req) {
        User user = getEntity(id);
        String phone = req.phone().trim();
        String email = (req.email() != null && !req.email().isBlank()) ? req.email().trim() : null;
        if (!user.getPhone().equals(phone) && userRepository.existsByPhone(phone)) {
            throw new ConflictException("Số điện thoại đã được sử dụng: " + phone);
        }
        if (email != null && !email.equals(user.getEmail()) && userRepository.existsByEmail(email)) {
            throw new ConflictException("Email đã được sử dụng: " + email);
        }
        user.setFullName(req.fullName().trim());
        user.setPhone(phone);
        user.setEmail(email);
        user.setAvatarUrl((req.avatarUrl() != null && !req.avatarUrl().isBlank()) ? req.avatarUrl().trim() : null);
        return UserDto.Response.from(userRepository.save(user));
    }

    @Transactional
    public void changeMyPassword(Long id, UserDto.ChangePasswordRequest req) {
        User user = getEntity(id);
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Mật khẩu hiện tại không chính xác");
        }
        if (req.currentPassword().equals(req.newPassword())) {
            throw new BadRequestException("Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
    }

    @Transactional
    public void delete(Long id, Long currentUserId) {
        if (currentUserId != null && currentUserId.equals(id)) {
            throw new BadRequestException("Không thể tự xóa tài khoản đang đăng nhập");
        }
        userRepository.delete(getEntity(id));
    }

    @Transactional
    public void delete(Long id) {
        delete(id, null);
    }
}
