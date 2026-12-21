package tn.pedago.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;
import tn.pedago.config.AppProperties;

@Service
public class CodeDigestService {
    private final AppProperties properties;

    public CodeDigestService(AppProperties properties) {
        this.properties = properties;
    }

    public String digest(String code) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(properties.jwtSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return java.util.HexFormat.of().formatHex(mac.doFinal(code.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException ex) {
            throw new IllegalStateException("Could not hash verification code", ex);
        }
    }

    public boolean matches(String expected, String code) {
        return expected != null && MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.US_ASCII),
                digest(code).getBytes(StandardCharsets.US_ASCII));
    }
}
