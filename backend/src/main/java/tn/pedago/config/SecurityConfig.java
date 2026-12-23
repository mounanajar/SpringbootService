package tn.pedago.config;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {
    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http, JwtCookieFilter jwtCookieFilter, AppProperties properties) throws Exception {
        var authorization = http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {})
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(requests -> {
                    if ("production".equals(properties.environment())) {
                        requests.requestMatchers("/docs", "/docs/**", "/v3/api-docs/**",
                                        "/swagger-ui/**", "/swagger-ui.html")
                                .authenticated();
                    } else {
                        requests.requestMatchers("/docs", "/docs/**", "/v3/api-docs/**",
                                        "/swagger-ui/**", "/swagger-ui.html")
                                .permitAll();
                    }
                    requests.anyRequest().permitAll();
                });
        return authorization
                .addFilterBefore(jwtCookieFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(
            AppProperties properties, @Value("${ALLOWED_ORIGINS:}") String allowedOrigins) {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = new ArrayList<>(List.of(
                "http://localhost:*", "https://*.vercel.app", properties.frontendOrigin()));
        if (allowedOrigins != null && !allowedOrigins.isBlank()) {
            origins.addAll(Arrays.stream(allowedOrigins.split(",")).map(String::trim)
                    .filter(origin -> !origin.isEmpty()).toList());
        }
        config.setAllowedOriginPatterns(origins);
        config.setAllowCredentials(true);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Content-Type", "Authorization", "Idempotency-Key", "X-Request-ID"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
