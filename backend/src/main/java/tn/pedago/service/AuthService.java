package tn.pedago.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.UUID;
import java.security.SecureRandom;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.pedago.config.AppProperties;
import tn.pedago.config.JwtService;
import tn.pedago.model.Referral;
import tn.pedago.model.ReferralCode;
import tn.pedago.model.Subscription;
import tn.pedago.model.Tenant;
import tn.pedago.model.TeachingAssignment;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.ReferralCodeRepository;
import tn.pedago.repository.ReferralRepository;
import tn.pedago.repository.SubscriptionRepository;
import tn.pedago.repository.TenantRepository;
import tn.pedago.repository.TeachingAssignmentRepository;
import tn.pedago.repository.UserRepository;
import tn.pedago.web.ApiDtos.LoginRequest;
import tn.pedago.web.ApiDtos.SignupRequest;
import tn.pedago.web.ApiException;

@Service
public class AuthService {
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final SubscriptionRepository subscriptions;
    private final ReferralCodeRepository referralCodes;
    private final ReferralRepository referrals;
    private final TenantRepository tenants;
    private final TeachingAssignmentRepository assignments;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties properties;

    public AuthService(
            UserRepository users, SubscriptionRepository subscriptions,
            ReferralCodeRepository referralCodes, ReferralRepository referrals,
            TenantRepository tenants, TeachingAssignmentRepository assignments, PasswordEncoder passwordEncoder,
            JwtService jwtService, AppProperties properties) {
        this.users = users;
        this.subscriptions = subscriptions;
        this.referralCodes = referralCodes;
        this.referrals = referrals;
        this.tenants = tenants;
        this.assignments = assignments;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.properties = properties;
    }

    @Transactional
    public UserAccount register(SignupRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        if ("instituteur".equals(request.roleType()) && !"primary".equals(request.cycle())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "instituteur accounts must use the primary cycle");
        }
        if ("professeur".equals(request.roleType()) && "primary".equals(request.cycle())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "professeur accounts cannot use the primary cycle");
        }
        UserAccount referrer = null;
        if (request.referralCode() != null && !request.referralCode().isBlank()) {
            ReferralCode code = referralCodes.findByCodeIgnoreCase(request.referralCode().trim())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid referral code"));
            referrer = users.findById(code.ownerUserId).orElse(null);
        }

        UUID userId = UUID.randomUUID();
        UUID tenantId = UUID.randomUUID();
        Instant now = Instant.now();
        Tenant tenant = new Tenant();
        tenant.id = tenantId;
        tenant.createdAt = now;
        tenants.save(tenant);
        UserAccount user = new UserAccount();
        user.id = userId;
        user.tenantId = tenantId;
        user.email = email;
        user.passwordHash = passwordEncoder.encode(request.password());
        user.displayName = request.displayName().trim();
        user.roleType = request.roleType();
        user.cycle = request.cycle();
        user.grade = request.grade().trim();
        user.subject = request.subject().trim();
        user.preferredLanguage = request.preferredLanguage() == null ? "ar" : request.preferredLanguage();
        user.emailVerified = false;
        user.admin = false;
        user.createdAt = now;
        TeachingAssignment assignment = new TeachingAssignment();
        assignment.id = UUID.randomUUID();
        assignment.userId = userId;
        assignment.roleType = user.roleType;
        assignment.cycle = user.cycle;
        assignment.grade = user.grade;
        assignment.track = "general";
        assignment.subject = user.subject;
        assignment.preferredLanguage = user.preferredLanguage;
        assignment.createdAt = now;
        assignment.updatedAt = now;
        user.activeAssignmentId = assignment.id;
        users.save(user);
        assignments.save(assignment);

        Subscription subscription = new Subscription();
        subscription.id = UUID.randomUUID();
        subscription.userId = userId;
        subscription.status = "trial";
        subscription.creditsRemaining = properties.trialCredits();
        subscription.trialEndsAt = now.plus(14, ChronoUnit.DAYS);
        subscription.updatedAt = now;
        subscriptions.save(subscription);

        ReferralCode ownCode = new ReferralCode();
        ownCode.id = UUID.randomUUID();
        ownCode.ownerUserId = userId;
        ownCode.code = generateReferralCode();
        ownCode.createdAt = now;
        referralCodes.save(ownCode);

        if (referrer != null && !referrer.id.equals(userId)) {
            Referral referral = new Referral();
            referral.id = UUID.randomUUID();
            referral.referrerUserId = referrer.id;
            referral.referredUserId = userId;
            referral.status = "pending";
            referral.createdAt = now;
            referrals.save(referral);
        }
        return user;
    }

    public UserAccount authenticate(LoginRequest request) {
        UserAccount user = users.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                        "Email or password is incorrect. Check your details and try again."));
        if (!passwordEncoder.matches(request.password(), user.passwordHash)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED,
                    "Email or password is incorrect. Check your details and try again.");
        }
        return user;
    }

    public String issueToken(UserAccount user) {
        return jwtService.issue(user.id);
    }

    private String generateReferralCode() {
        StringBuilder code = new StringBuilder(10);
        for (int i = 0; i < 10; i++) code.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
        return code.toString();
    }
}
