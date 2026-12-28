package com.urbansecurity.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDto {
    private AuthDto() {}

    public record LoginRequest(
            @NotBlank(message = "Nhập email hoặc số điện thoại") String identifier,
            @NotBlank(message = "Nhập mật khẩu") String password
    ) {}

    public record RegisterRequest(
            @NotBlank(message = "Nhập họ và tên") @Size(max = 120) String fullName,
            @NotBlank(message = "Nhập số điện thoại") @Size(max = 20) String phone,
            @Email(message = "Email không hợp lệ") @Size(max = 150) String email,
            @NotBlank(message = "Nhập mật khẩu") @Size(min = 6, max = 255, message = "Mật khẩu tối thiểu 6 ký tự") String password
    ) {}

    public record AuthResponse(
            String token,
            UserDto.Response user
    ) {}
}
