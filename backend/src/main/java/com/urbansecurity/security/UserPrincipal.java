package com.urbansecurity.security;

import java.util.Set;

public record UserPrincipal(Long id, String roleCode, String fullName, Set<String> permissions) {
    public boolean isAdmin() {
        return "admin".equalsIgnoreCase(roleCode);
    }

    public boolean isCitizen() {
        return "user".equalsIgnoreCase(roleCode);
    }

    public boolean isStaff() {
        return !isCitizen();
    }

    public boolean hasPermission(String code) {
        return isAdmin() || (permissions != null && permissions.contains(code));
    }
}
