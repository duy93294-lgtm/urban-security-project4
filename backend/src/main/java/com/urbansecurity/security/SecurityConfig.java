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

                        // Admin-only incident lifecycle & catalog/user management
                        .requestMatchers(HttpMethod.PATCH, "/api/incidents/*/verify", "/api/incidents/*/reject", "/api/incidents/*/resolve").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/feedbacks/*/reply").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/support-chat/conversations/*/status").hasRole("ADMIN")
                        .requestMatchers("/api/announcements/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/incidents/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/dispatches").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/dispatches/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/dispatches/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/units/**", "/api/users/**", "/api/incident-types/**", "/api/roles/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/units/**", "/api/users/**", "/api/incident-types/**", "/api/roles/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/units/**", "/api/users/**", "/api/incident-types/**", "/api/roles/**").hasRole("ADMIN")

                        // Responders + Admin can read users/responders and update dispatch status
                        .requestMatchers(HttpMethod.GET, "/api/users", "/api/users/*", "/api/dispatches/*")
                        .hasAnyRole("ADMIN", "FIREFIGHTER", "MEDICAL", "TRAFFIC_POLICE")
                        .requestMatchers(HttpMethod.PATCH, "/api/dispatches/*/status")
                        .hasAnyRole("ADMIN", "FIREFIGHTER", "MEDICAL", "TRAFFIC_POLICE")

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
