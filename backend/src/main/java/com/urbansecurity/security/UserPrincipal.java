package com.urbansecurity.security;

public record UserPrincipal(Long id, String roleCode, String fullName) {
    public boolean isAdmin() {
        return "admin".equalsIgnoreCase(roleCode);
    }

    public boolean isCitizen() {
        return "user".equalsIgnoreCase(roleCode);
    }
}
