package com.urbansecurity.security;

import com.urbansecurity.entity.enums.PermissionCode;
import com.urbansecurity.entity.enums.UserStatus;
import com.urbansecurity.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            try {
                Claims claims = jwtService.parseClaims(token);
                Long userId = Long.parseLong(claims.getSubject());
                userRepository.findByIdWithRoleAndUnit(userId)
                        .filter(u -> u.getStatus() == UserStatus.ACTIVE)
                        .ifPresent(user -> {
                            String roleCode = user.getRole().getCode();
                            Set<String> rawPerms = user.getRole().getPermissions();
                            Set<String> perms;
                            if ("admin".equalsIgnoreCase(roleCode) && (rawPerms == null || rawPerms.isEmpty())) {
                                perms = PermissionCode.allCodes();
                            } else if (rawPerms != null) {
                                perms = new LinkedHashSet<>(rawPerms);
                            } else {
                                perms = PermissionCode.defaultForRole(roleCode);
                            }

                            List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                            authorities.add(new SimpleGrantedAuthority("ROLE_" + roleCode.toUpperCase(Locale.ROOT)));
                            for (String perm : perms) {
                                authorities.add(new SimpleGrantedAuthority("PERM_" + perm.toUpperCase(Locale.ROOT)));
                            }

                            var principal = new UserPrincipal(user.getId(), roleCode, user.getFullName(), Set.copyOf(perms));
                            var auth = new UsernamePasswordAuthenticationToken(principal, null, authorities);
                            SecurityContextHolder.getContext().setAuthentication(auth);
                        });
            } catch (JwtException | IllegalArgumentException ignored) {
                SecurityContextHolder.clearContext();
            }
        }
        filterChain.doFilter(request, response);
    }
}
