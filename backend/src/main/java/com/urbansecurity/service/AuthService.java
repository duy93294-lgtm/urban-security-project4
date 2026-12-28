package com.urbansecurity.service;

import com.urbansecurity.dto.AuthDto;
import com.urbansecurity.dto.UserDto;
import com.urbansecurity.entity.Role;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.DutyStatus;
import com.urbansecurity.entity.enums.UserStatus;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.exception.UnauthorizedException;
import com.urbansecurity.repository.RoleRepository;
import com.urbansecurity.repository.UserRepository;
import com.urbansecurity.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional
    public AuthDto.AuthResponse register(AuthDto.RegisterRequest req) {
        String phone = req.phone().trim();
        String email = (req.email() != null && !req.email().isBlank()) ? req.email().trim() : null;

        if (userRepository.existsByPhone(phone)) {
            throw new ConflictException("Số điện thoại đã được sử dụng: " + phone);
        }
        if (email != null && userRepository.existsByEmail(email)) {
            throw new ConflictException("Email đã được sử dụng: " + email);
        }

        Role citizenRole = roleRepository.findByCode("user")
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy vai trò mặc định 'user'"));

        User user = userRepository.save(User.builder()
                .role(citizenRole)
                .fullName(req.fullName().trim())
                .phone(phone)
                .email(email)
                .passwordHash(passwordEncoder.encode(req.password()))
                .dutyStatus(DutyStatus.OFFLINE)
                .status(UserStatus.ACTIVE)
                .build());

        return new AuthDto.AuthResponse(jwtService.generateToken(user), UserDto.Response.from(user));
    }

    @Transactional(readOnly = true)
    public AuthDto.AuthResponse login(AuthDto.LoginRequest req) {
        String identifier = req.identifier().trim();
        User user = userRepository.findByPhoneOrEmail(identifier)
                .orElseThrow(() -> new UnauthorizedException("Sai tài khoản hoặc mật khẩu"));

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new UnauthorizedException("Tài khoản đã bị khóa");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Sai tài khoản hoặc mật khẩu");
        }

        return new AuthDto.AuthResponse(jwtService.generateToken(user), UserDto.Response.from(user));
    }

    @Transactional(readOnly = true)
    public UserDto.Response me(Long userId) {
        User user = userRepository.findByIdWithRoleAndUnit(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + userId));
        return UserDto.Response.from(user);
    }
}
