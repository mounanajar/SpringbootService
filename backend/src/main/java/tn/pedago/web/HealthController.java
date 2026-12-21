package tn.pedago.web;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.pedago.config.AppProperties;

@RestController
public class HealthController {
    private static final List<String> REQUIRED_TABLES = List.of(
            "users", "subscriptions", "usage_ledger", "referrals", "referral_codes",
            "teacher_documents", "document_suggestions", "teacher_style_profiles",
            "curriculum_sources", "feedback_items", "email_verifications", "webhook_events");
    private final JdbcTemplate jdbc;
    private final AppProperties properties;
    private final String datasourceUrl;

    public HealthController(
            JdbcTemplate jdbc, AppProperties properties,
            @Value("${spring.datasource.url}") String datasourceUrl) {
        this.jdbc = jdbc;
        this.properties = properties;
        this.datasourceUrl = datasourceUrl;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        List<String> missing = new ArrayList<>();
        boolean connected;
        try {
            jdbc.queryForObject("SELECT 1", Integer.class);
            connected = true;
            for (String table : REQUIRED_TABLES) {
                Integer exists = jdbc.queryForObject(
                        "SELECT COUNT(*) FROM information_schema.tables WHERE table_name = ?",
                        Integer.class, table);
                if (exists == null || exists == 0) missing.add(table);
            }
        } catch (org.springframework.dao.DataAccessException ex) {
            connected = false;
            missing.addAll(REQUIRED_TABLES);
        }
        boolean hosted = List.of("staging", "production").contains(properties.environment());
        boolean databaseConfigured = datasourceUrl != null && !datasourceUrl.isBlank()
                && (!hosted || datasourceUrl.startsWith("jdbc:postgresql:"));
        boolean jwtConfigured = properties.jwtSecret().length() >= 32
                && !properties.jwtSecret().startsWith("local-");
        boolean ready = connected && missing.isEmpty() && (!hosted || (databaseConfigured && jwtConfigured));
        String vector = "not_applicable";
        if (connected && datasourceUrl.startsWith("jdbc:postgresql:")) {
            Boolean installed = jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector')", Boolean.class);
            vector = Boolean.TRUE.equals(installed) ? "installed" : "missing";
            ready &= Boolean.TRUE.equals(installed);
        }
        return Map.of(
                "status", ready ? "ok" : "not_ready",
                "environment", properties.environment(),
                "checks", Map.of(
                        "database_url", Map.of("status", databaseConfigured ? "configured" : "missing_or_invalid"),
                        "jwt_secret", Map.of("status", jwtConfigured ? "configured" : "development_default"),
                        "database", Map.of(
                                "status", connected && missing.isEmpty() ? "ok" : "degraded",
                                "connected", connected,
                                "missing_tables", missing,
                                "vector_extension", vector),
                        "migrations", Map.of("status", connected && missing.isEmpty() ? "ok" : "not_ready")));
    }
}
