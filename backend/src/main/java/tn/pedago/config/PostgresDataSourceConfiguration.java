package tn.pedago.config;

import com.zaxxer.hikari.HikariDataSource;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

@Configuration
@Profile("!test")
public class PostgresDataSourceConfiguration {
    @Bean
    HikariDataSource dataSource(Environment environment) {
        String configuredUrl = environment.getProperty(
                "SPRING_DATASOURCE_URL",
                environment.getProperty("spring.datasource.url", "jdbc:postgresql://localhost:5432/pedago"));
        String username = environment.getProperty("SPRING_DATASOURCE_USERNAME",
                environment.getProperty("spring.datasource.username", "pedago"));
        String password = environment.getProperty("SPRING_DATASOURCE_PASSWORD",
                environment.getProperty("spring.datasource.password", "pedago"));
        ParsedDatabaseUrl parsed = parse(configuredUrl, username, password);
        HikariDataSource dataSource = new HikariDataSource();
        dataSource.setJdbcUrl(parsed.jdbcUrl());
        dataSource.setUsername(parsed.username());
        dataSource.setPassword(parsed.password());
        dataSource.setMaximumPoolSize(10);
        dataSource.setPoolName("pedago-postgres");
        return dataSource;
    }

    private ParsedDatabaseUrl parse(String configuredUrl, String username, String password) {
        if (configuredUrl == null || configuredUrl.isBlank()) {
            throw new IllegalArgumentException("Set DATABASE_URL or SPRING_DATASOURCE_URL.");
        }
        if (configuredUrl.startsWith("jdbc:postgresql:")) {
            return new ParsedDatabaseUrl(configuredUrl, username, password);
        }
        if (!configuredUrl.startsWith("postgres://") && !configuredUrl.startsWith("postgresql://")) {
            throw new IllegalArgumentException("DATABASE_URL must be a PostgreSQL connection URL.");
        }
        URI uri = URI.create(configuredUrl);
        if (uri.getHost() == null || uri.getPath() == null || uri.getPath().length() < 2) {
            throw new IllegalArgumentException("DATABASE_URL must include a PostgreSQL host and database name.");
        }
        String uriUsername = username;
        String uriPassword = password;
        if (uri.getRawUserInfo() != null) {
            int separator = uri.getRawUserInfo().indexOf(':');
            uriUsername = decode(separator < 0 ? uri.getRawUserInfo() : uri.getRawUserInfo().substring(0, separator));
            uriPassword = separator < 0 ? "" : decode(uri.getRawUserInfo().substring(separator + 1));
        }
        String host = uri.getHost().contains(":") ? "[" + uri.getHost() + "]" : uri.getHost();
        StringBuilder jdbcUrl = new StringBuilder("jdbc:postgresql://").append(host);
        if (uri.getPort() >= 0) jdbcUrl.append(':').append(uri.getPort());
        jdbcUrl.append(uri.getRawPath());
        String query = uri.getRawQuery();
        boolean localHost = "localhost".equalsIgnoreCase(uri.getHost())
                || "127.0.0.1".equals(uri.getHost()) || "::1".equals(uri.getHost());
        if (!localHost && (query == null || !query.matches(".*(?:^|&)sslmode=[^&]+.*"))) {
            query = query == null || query.isBlank() ? "sslmode=require" : query + "&sslmode=require";
        }
        if (query != null && !query.isBlank()) jdbcUrl.append('?').append(query);
        return new ParsedDatabaseUrl(jdbcUrl.toString(), uriUsername, uriPassword);
    }

    private String decode(String value) {
        return URLDecoder.decode(value.replace("+", "%2B"), StandardCharsets.UTF_8);
    }

    private record ParsedDatabaseUrl(String jdbcUrl, String username, String password) {}
}
