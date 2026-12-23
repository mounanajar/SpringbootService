package tn.pedago.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import tn.pedago.config.AppProperties;
import tn.pedago.model.ReferralCode;
import tn.pedago.model.Subscription;
import tn.pedago.model.UsageLedger;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.ReferralRepository;
import tn.pedago.repository.ReferralCodeRepository;
import tn.pedago.repository.SubscriptionRepository;
import tn.pedago.repository.UsageLedgerRepository;
import tn.pedago.service.CurrentUserService;
import tn.pedago.service.RateLimitService;
import tn.pedago.web.ApiDtos.AccountResponse;
import tn.pedago.web.ApiDtos.AccountOverviewResponse;
import tn.pedago.web.ApiDtos.AccountReferralResponse;
import tn.pedago.web.ApiDtos.AccountUsageResponse;
import tn.pedago.web.ApiDtos.ConsumeCreditsRequest;
import tn.pedago.web.ApiDtos.CreditsResponse;
import tn.pedago.web.ApiDtos.UserResponse;

@RestController
@RequestMapping("/api/account")
public class AccountController {
    private final CurrentUserService currentUser;
    private final SubscriptionRepository subscriptions;
    private final ReferralCodeRepository referralCodes;
    private final ReferralRepository referrals;
    private final UsageLedgerRepository ledger;
    private final AppProperties properties;
    private final RateLimitService rateLimits;

    public AccountController(
            CurrentUserService currentUser, SubscriptionRepository subscriptions,
            ReferralCodeRepository referralCodes, ReferralRepository referrals,
            UsageLedgerRepository ledger, AppProperties properties, RateLimitService rateLimits) {
        this.currentUser = currentUser;
        this.subscriptions = subscriptions;
        this.referralCodes = referralCodes;
        this.referrals = referrals;
        this.ledger = ledger;
        this.properties = properties;
        this.rateLimits = rateLimits;
    }

    @GetMapping
    public AccountResponse account(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        return accountSummary(user);
    }

    @GetMapping("/overview")
    public AccountOverviewResponse overview(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        java.util.List<AccountUsageResponse> usage = ledger.findTop100ByUserIdOrderByCreatedAtDesc(user.id).stream()
                .map(item -> new AccountUsageResponse(
                        item.id, item.delta, item.balanceAfter, item.reason, item.createdAt))
                .toList();
        java.util.List<AccountReferralResponse> referralHistory =
                referrals.findTop100ByReferrerUserIdOrderByCreatedAtDesc(user.id).stream()
                        .map(item -> new AccountReferralResponse(item.status, item.createdAt, item.qualifiedAt))
                        .toList();
        return new AccountOverviewResponse(accountSummary(user), usage, referralHistory);
    }

    private AccountResponse accountSummary(UserAccount user) {
        Subscription subscription = subscriptions.findByUserId(user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Subscription not found"));
        ReferralCode code = referralCodes.findByOwnerUserId(user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Referral code not found"));
        return new AccountResponse(
                UserResponse.from(user), subscription.status, subscription.creditsRemaining, subscription.trialEndsAt,
                code.code, referrals.countByReferrerUserIdAndStatus(user.id, "pending"),
                referrals.countByReferrerUserIdAndStatus(user.id, "qualified"),
                properties.referralRewardCredits(), properties.referralRewardCap());
    }

    @GetMapping("/usage")
    public java.util.List<Map<String, Object>> usage(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        return ledger.findTop100ByUserIdOrderByCreatedAtDesc(user.id).stream()
                .map(item -> Map.<String, Object>of(
                        "id", item.id, "delta", item.delta, "balance_after", item.balanceAfter,
                        "reason", item.reason, "created_at", item.createdAt))
                .toList();
    }

    @GetMapping("/referrals")
    public java.util.List<Map<String, Object>> referralHistory(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        return referrals.findTop100ByReferrerUserIdOrderByCreatedAtDesc(user.id).stream()
                .map(item -> {
                    Map<String, Object> values = new java.util.LinkedHashMap<>();
                    values.put("status", item.status);
                    values.put("created_at", item.createdAt);
                    values.put("qualified_at", item.qualifiedAt);
                    return values;
                }).toList();
    }

    @PostMapping("/credits/consume")
    @Transactional
    public CreditsResponse consume(
            @Valid @RequestBody ConsumeCreditsRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String header,
            HttpServletRequest servletRequest,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        if (!rateLimits.record("credit-consume:" + servletRequest.getRemoteAddr(), 30, 3600)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests; try again later");
        }
        if (header != null && !header.equals(request.idempotencyKey())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Idempotency key mismatch");
        }
        Subscription subscription = subscriptions.lockByUserId(user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Subscription not found"));
        UsageLedger existing = ledger.findByUserIdAndIdempotencyKey(user.id, request.idempotencyKey()).orElse(null);
        if (existing != null) return new CreditsResponse(existing.balanceAfter, existing.id);
        if (subscription.creditsRemaining < request.amount()) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED, "Insufficient credits");
        }
        subscription.creditsRemaining -= request.amount();
        subscription.updatedAt = Instant.now();
        UsageLedger entry = new UsageLedger();
        entry.id = java.util.UUID.randomUUID();
        entry.userId = user.id;
        entry.delta = -request.amount();
        entry.balanceAfter = subscription.creditsRemaining;
        entry.reason = request.reason();
        entry.idempotencyKey = request.idempotencyKey();
        entry.createdAt = Instant.now();
        entry.countsForReferral = false;
        ledger.save(entry);
        return new CreditsResponse(subscription.creditsRemaining, entry.id);
    }
}
