package com.urbansecurity.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.urbansecurity.dto.ApiResponse;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {
    private final JwtAuthFilter jwtAuthFilter;
    private final ObjectMapper objectMapper;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration cfg = new CorsConfiguration();
        cfg.setAllowedOriginPatterns(List.of("http://localhost:*", "http://127.0.0.1:*"));
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("*"));
        cfg.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(eh -> eh
                        .authenticationEntryPoint((req, res, ex) ->
                                writeJsonError(res, HttpServletResponse.SC_UNAUTHORIZED, "Vui lòng đăng nhập để tiếp tục"))
                        .accessDeniedHandler((req, res, ex) ->
                                writeJsonError(res, HttpServletResponse.SC_FORBIDDEN, "Bạn không có quyền thực hiện thao tác này"))
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/api/auth/login", "/api/auth/register").permitAll()
                        .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**", "/uploads/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/incident-types/**", "/api/units/**", "/api/announcements/active", "/api/events/stream").permitAll()

                        // Granular permission-based incident CRUD, verification & lifecycle
                        .requestMatchers(HttpMethod.GET, "/api/incidents/**").hasAuthority("PERM_DATA_VIEW")
                        .requestMatchers(HttpMethod.POST, "/api/incidents").hasAuthority("PERM_DATA_CREATE")
                        .requestMatchers(HttpMethod.PUT, "/api/incidents/*").hasAuthority("PERM_DATA_EDIT")
                        .requestMatchers(HttpMethod.PATCH,
                                "/api/incidents/*/verify",
                                "/api/incidents/*/reject",
                                "/api/incidents/*/request-info",
                                "/api/incidents/*/resolve")
                        .hasAuthority("PERM_VERIFY_APPROVE")
                        .requestMatchers(HttpMethod.DELETE, "/api/incidents/*").hasAuthority("PERM_DATA_DELETE")

                        // Dispatch management & responder status updates
                        .requestMatchers(HttpMethod.POST, "/api/dispatches").hasAuthority("PERM_DISPATCH_MANAGE")
                        .requestMatchers(HttpMethod.PUT, "/api/dispatches/*").hasAuthority("PERM_DISPATCH_MANAGE")
                        .requestMatchers(HttpMethod.DELETE, "/api/dispatches/*").hasAuthority("PERM_DISPATCH_MANAGE")
                        .requestMatchers(HttpMethod.PATCH, "/api/dispatches/*/status")
                        .hasAnyAuthority("PERM_TASK_ACCEPT", "PERM_STATUS_UPDATE", "PERM_DISPATCH_MANAGE")

                        // Analytics & reporting endpoints
                        .requestMatchers(HttpMethod.GET, "/api/reviews/stats/units").hasAuthority("PERM_REPORT_VIEW")

                        // Feedback reply, support chat status, targeted notifications & broadcast announcements
                        .requestMatchers(HttpMethod.POST, "/api/notifications/send").hasAuthority("PERM_NOTIFICATION_MANAGE")
                        .requestMatchers(HttpMethod.PATCH, "/api/feedbacks/*/reply")
                        .hasAnyAuthority("PERM_NOTIFICATION_MANAGE", "PERM_VERIFY_APPROVE")
                        .requestMatchers(HttpMethod.PATCH, "/api/support-chat/conversations/*/status")
                        .hasAnyAuthority("PERM_NOTIFICATION_MANAGE", "PERM_USER_MANAGE")
                        .requestMatchers("/api/announcements/**").hasAuthority("PERM_NOTIFICATION_MANAGE")

                        // User & System Configuration (Roles, Units, Incident Types)
                        .requestMatchers(HttpMethod.GET, "/api/roles/permissions").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/roles", "/api/roles/*")
                        .hasAnyAuthority("PERM_USER_MANAGE", "PERM_SYSTEM_CONFIG")
                        .requestMatchers(HttpMethod.POST, "/api/users/**").hasAuthority("PERM_USER_MANAGE")
                        .requestMatchers(HttpMethod.PUT, "/api/users/**").hasAuthority("PERM_USER_MANAGE")
                        .requestMatchers(HttpMethod.DELETE, "/api/users/**").hasAuthority("PERM_USER_MANAGE")
                        .requestMatchers(HttpMethod.POST, "/api/units/**", "/api/incident-types/**", "/api/roles/**").hasAuthority("PERM_SYSTEM_CONFIG")
                        .requestMatchers(HttpMethod.PUT, "/api/units/**", "/api/incident-types/**", "/api/roles/**").hasAuthority("PERM_SYSTEM_CONFIG")
                        .requestMatchers(HttpMethod.DELETE, "/api/units/**", "/api/incident-types/**", "/api/roles/**").hasAuthority("PERM_SYSTEM_CONFIG")

                        // Responders, Dispatchers & Admin can update duty status & read operational staff/dispatch details
                        .requestMatchers(HttpMethod.PATCH, "/api/users/me/duty")
                        .hasAnyRole("ADMIN", "DISPATCHER", "FIREFIGHTER", "MEDICAL", "TRAFFIC_POLICE")
                        .requestMatchers(HttpMethod.GET, "/api/users", "/api/users/*", "/api/dispatches/*")
                        .hasAnyRole("ADMIN", "DISPATCHER", "FIREFIGHTER", "MEDICAL", "TRAFFIC_POLICE")

                        // Only citizens submit rescue quality reviews
                        .requestMatchers(HttpMethod.POST, "/api/reviews").hasRole("USER")

                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll()
                )
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    private void writeJsonError(HttpServletResponse res, int status, String message) throws IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_JSON_VALUE);
        res.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(res.getWriter(), ApiResponse.error(status, message, null));
    }
}
