package com.urbansecurity.controller;

import com.urbansecurity.entity.enums.UserStatus;
import com.urbansecurity.repository.UserRepository;
import com.urbansecurity.security.JwtService;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.RealtimeEventService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
@Tag(name = "Realtime Events", description = "Luồng sự kiện thời gian thực phân kênh theo tài khoản (SSE)")
public class RealtimeController {
    private final RealtimeEventService realtimeEventService;
    private final JwtService jwtService;
    private final UserRepository userRepository;

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String token
    ) {
        Long userId = null;
        String roleCode = null;

        if (principal != null) {
            userId = principal.id();
            roleCode = principal.roleCode();
        } else if (token != null && !token.isBlank()) {
            try {
                Claims claims = jwtService.parseClaims(token.trim());
                Long parsedId = Long.parseLong(claims.getSubject());
                var activeUser = userRepository.findByIdWithRoleAndUnit(parsedId)
                        .filter(u -> u.getStatus() == UserStatus.ACTIVE);
                if (activeUser.isPresent()) {
                    userId = activeUser.get().getId();
                    roleCode = activeUser.get().getRole().getCode();
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // Invalid/expired token falls back to public-only channel (ANNOUNCEMENT_CHANGED only)
            }
        }
        return realtimeEventService.subscribe(userId, roleCode);
    }
}
