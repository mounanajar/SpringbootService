package tn.pedago.web;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.pedago.config.AppProperties;
import tn.pedago.model.Subscription;
import tn.pedago.model.UsageLedger;
import tn.pedago.model.WebhookEvent;
import tn.pedago.repository.SubscriptionRepository;
import tn.pedago.repository.UsageLedgerRepository;
import tn.pedago.repository.WebhookEventRepository;

@RestController
@RequestMapping("/api/webhooks")
public class WebhookController {
    private final AppProperties properties;
    private final ObjectMapper objectMapper;
    private final WebhookEventRepository events;
    private final SubscriptionRepository subscriptions;
    private final UsageLedgerRepository ledger;

    public WebhookController(
            AppProperties properties, ObjectMapper objectMapper, WebhookEventRepository events,
            SubscriptionRepository subscriptions, UsageLedgerRepository ledger) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.events = events;
        this.subscriptions = subscriptions;
        this.ledger = ledger;
    }

    @PostMapping("/{provider}")
    @Transactional
    public Map<String, String> receive(
            @PathVariable String provider,
            HttpServletRequest request,
            @RequestHeader(value = "X-Pedago-Signature", required = false) String signature) {
        provider = provider.toLowerCase(java.util.Locale.ROOT);
        if (!java.util.Set.of("flouci", "konnect").contains(provider)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Unknown payment provider");
        }
        if (request.getContentLengthLong() > 1_000_000) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "Webhook payload is too large");
        }
        byte[] body = readBody(request);
        if (!validSignature(body, signature)) throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid webhook signature");
        JsonNode payload;
        try {
            payload = objectMapper.readTree(body);
        } catch (java.io.IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Malformed payment event");
        }
        String eventId = payload.path("event_id").asText(null);
        String eventType = payload.path("event_type").asText(null);
        UUID userId;
        if (eventId == null || eventId.isBlank() || eventId.length() > 160 || eventType == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Malformed payment event");
        }
        try {
            userId = UUID.fromString(payload.path("user_id").asText());
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Malformed payment event");
        }
        String payloadHash = sha256(body);
        WebhookEvent prior = events.findByProviderAndEventId(provider, eventId).orElse(null);
        if (prior != null) {
            if (!prior.payloadHash.equals(payloadHash)) {
                throw new ApiException(HttpStatus.CONFLICT, "Event identifier reused with a different payload");
            }
            return Map.of("status", "already_processed");
        }
        Subscription subscription = subscriptions.lockByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Subscription not found"));
        WebhookEvent event = new WebhookEvent();
        event.id = UUID.randomUUID();
        event.provider = provider;
        event.eventId = eventId;
        event.payloadHash = payloadHash;
        event.processedAt = java.time.Instant.now();
        events.save(event);
        if ("payment.succeeded".equals(eventType)) {
            String targetStatus = payload.path("subscription_status").asText(null);
            int grant = payload.path("credit_grant").asInt(0);
            if (targetStatus == null || !java.util.Set.of("founder_free", "trial", "monthly_term",
                    "quarterly", "annual_school_year", "summer_freeze").contains(targetStatus)
                    || grant < 0 || grant > 100_000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid subscription update");
            }
            subscription.status = targetStatus;
            subscription.creditsRemaining += grant;
            if (grant > 0) {
                UsageLedger entry = new UsageLedger();
                entry.id = UUID.randomUUID();
                entry.userId = userId;
                entry.delta = grant;
                entry.balanceAfter = subscription.creditsRemaining;
                entry.reason = provider + " payment " + eventId;
                entry.idempotencyKey = "webhook-" + provider + "-" + eventId;
                entry.createdAt = java.time.Instant.now();
                entry.countsForReferral = false;
                ledger.save(entry);
            }
        } else if ("subscription.expired".equals(eventType)) {
            subscription.status = "expired";
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported payment event");
        }
        subscription.updatedAt = java.time.Instant.now();
        return Map.of("status", "processed");
    }

    private boolean validSignature(byte[] body, String provided) {
        if (provided == null || provided.isBlank()) return false;
        String signature = provided.startsWith("sha256=") ? provided.substring(7) : provided;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(properties.paymentWebhookSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = HexFormat.of().parseHex(HexFormat.of().formatHex(mac.doFinal(body)));
            byte[] actual = HexFormat.of().parseHex(signature);
            return MessageDigest.isEqual(expected, actual);
        } catch (IllegalArgumentException | java.security.GeneralSecurityException ex) {
            return false;
        }
    }

    private String sha256(byte[] body) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body));
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    private byte[] readBody(HttpServletRequest request) {
        try (InputStream input = request.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int total = 0;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if (total > 1_000_000) {
                    throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "Webhook payload is too large");
                }
                output.write(buffer, 0, read);
            }
            return output.toByteArray();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read payment event");
        }
    }
}
