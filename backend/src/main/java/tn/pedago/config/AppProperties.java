package tn.pedago.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String environment,
        String jwtSecret,
        String paymentWebhookSecret,
        long jwtMinutes,
        boolean cookieSecure,
        int trialCredits,
        int referralRewardCredits,
        int referralRewardCap,
        String frontendOrigin
) {
    public AppProperties {
        if (jwtSecret == null || jwtSecret.getBytes(java.nio.charset.StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("JWT_SECRET must contain at least 32 bytes.");
        }
        if ("production".equals(environment)
                && (paymentWebhookSecret == null || paymentWebhookSecret.length() < 32
                || paymentWebhookSecret.startsWith("development-"))) {
            throw new IllegalArgumentException("Set a unique payment webhook secret of at least 32 characters in production.");
        }
        if ("production".equals(environment) && (!cookieSecure || jwtSecret.startsWith("local-"))) {
            throw new IllegalArgumentException(
                    "Production requires COOKIE_SECURE=true and a non-development JWT_SECRET.");
        }
    }
}
