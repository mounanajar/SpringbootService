package tn.pedago.web;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.security.SecureRandom;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;
import tn.pedago.config.AppProperties;
import tn.pedago.model.EmailVerification;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.EmailVerificationRepository;
import tn.pedago.service.AuthService;
import tn.pedago.service.CodeDigestService;
import tn.pedago.service.CurrentUserService;
import tn.pedago.service.EmailService;
import tn.pedago.service.RateLimitService;
import tn.pedago.service.ReferralQualificationService;
import tn.pedago.web.ApiDtos.LoginRequest;
import tn.pedago.web.ApiDtos.EmailCode;
import tn.pedago.web.ApiDtos.SignupRequest;
import tn.pedago.web.ApiDtos.UserResponse;

@RestController
public class AuthController {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final AuthService auth;
    private final CurrentUserService currentUser;
    private final AppProperties properties;
    private final RateLimitService rateLimits;
    private final EmailVerificationRepository verifications;
    private final CodeDigestService codeDigest;
    private final EmailService emailService;
    private final ReferralQualificationService referralQualification;

    public AuthController(
            AuthService auth, CurrentUserService currentUser, AppProperties properties,
            RateLimitService rateLimits, EmailVerificationRepository verifications,
            CodeDigestService codeDigest, EmailService emailService,
            ReferralQualificationService referralQualification) {
        this.auth = auth;
        this.currentUser = currentUser;
        this.properties = properties;
        this.rateLimits = rateLimits;
        this.verifications = verifications;
        this.codeDigest = codeDigest;
        this.emailService = emailService;
        this.referralQualification = referralQualification;
    }

    @PostMapping({"/api/auth/signup", "/api/auth/register", "/auth/register"})
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse signup(
            @Valid @RequestBody SignupRequest request, HttpServletResponse response, HttpServletRequest servletRequest) {
        enforceLimit(servletRequest, "signup", 5, 3600);
        UserAccount user = auth.register(request);
        setSessionCookie(response, auth.issueToken(user), Duration.ofMinutes(properties.jwtMinutes()));
        return UserResponse.from(user);
    }

    @PostMapping({"/api/auth/login", "/auth/login"})
    public UserResponse login(
            @Valid @RequestBody LoginRequest request, HttpServletResponse response, HttpServletRequest servletRequest) {
        enforceLimit(servletRequest, "login", 10, 900);
        UserAccount user = auth.authenticate(request);
        setSessionCookie(response, auth.issueToken(user), Duration.ofMinutes(properties.jwtMinutes()));
        return UserResponse.from(user);
    }

    @PostMapping("/api/auth/logout")
    public void logout(HttpServletResponse response) {
        setSessionCookie(response, "", Duration.ZERO);
        response.setStatus(HttpServletResponse.SC_NO_CONTENT);
    }

    @GetMapping({"/api/auth/me", "/auth/me"})
    public UserResponse me(Authentication authentication) {
        return UserResponse.from(currentUser.require(authentication));
    }

    @PostMapping("/api/auth/email-verification/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public java.util.Map<String, String> requestVerification(
            Authentication authentication, HttpServletRequest request) {
        UserAccount user = currentUser.require(authentication);
        enforceLimit(request, "email-verification", 3, 3600);
        if (user.emailVerified) return java.util.Map.of("status", "already_verified");
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        emailService.send(user.email, "Confirm your teacher account", verificationMessage(code));
        EmailVerification verification = new EmailVerification();
        verification.id = UUID.randomUUID();
        verification.userId = user.id;
        verification.codeHash = codeDigest.digest(code);
        verification.expiresAt = Instant.now().plus(15, ChronoUnit.MINUTES);
        verification.createdAt = Instant.now();
        verifications.save(verification);
        return java.util.Map.of("status", "sent");
    }

    @PostMapping("/api/auth/email-verification/confirm")
    @Transactional
    public java.util.Map<String, String> confirmVerification(
            @Valid @RequestBody EmailCode request, Authentication authentication, HttpServletRequest servletRequest) {
        UserAccount user = currentUser.require(authentication);
        enforceLimit(servletRequest, "email-verification-confirm", 10, 900);
        Instant now = Instant.now();
        EmailVerification verification = verifications
                .findByUserIdAndConsumedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(user.id, now)
                .stream().findFirst().orElse(null);
        if (verification == null || !codeDigest.matches(verification.codeHash, request.code())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid or expired verification code");
        }
        verification.consumedAt = now;
        user.emailVerified = true;
        referralQualification.qualifyIfEligible(user);
        return java.util.Map.of("status", "verified");
    }

    private void setSessionCookie(HttpServletResponse response, String token, Duration age) {
        ResponseCookie cookie = ResponseCookie.from("pedago_session", token)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(age)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String verificationMessage(String code) {
        return "Your verification code is " + code + ". It expires in 15 minutes.";
    }

    private void enforceLimit(HttpServletRequest request, String scope, int limit, long seconds) {
        String bucket = scope + ":" + request.getRemoteAddr();
        if (!rateLimits.record(bucket, limit, seconds)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests; try again later");
        }
    }
}
