package tn.pedago.service;

import java.time.Instant;
import java.util.UUID;
import tn.pedago.config.AppProperties;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.pedago.model.Referral;
import tn.pedago.model.Subscription;
import tn.pedago.model.UsageLedger;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.ReferralRepository;
import tn.pedago.repository.SubscriptionRepository;
import tn.pedago.repository.UsageLedgerRepository;

@Service
public class ReferralQualificationService {
    private final ReferralRepository referrals;
    private final UsageLedgerRepository ledger;
    private final SubscriptionRepository subscriptions;
    private final AppProperties properties;

    public ReferralQualificationService(
            ReferralRepository referrals, UsageLedgerRepository ledger, SubscriptionRepository subscriptions,
            AppProperties properties) {
        this.referrals = referrals;
        this.ledger = ledger;
        this.subscriptions = subscriptions;
        this.properties = properties;
    }

    @Transactional
    public void qualifyIfEligible(UserAccount user) {
        if (!user.emailVerified) return;
        Referral referral = referrals.findByReferredUserIdAndStatus(user.id, "pending").orElse(null);
        if (referral == null || ledger.countByUserIdAndCountsForReferralTrue(user.id) < 3) return;
        referral.status = "qualified";
        referral.qualifiedAt = Instant.now();
        Subscription subscription = subscriptions.lockByUserId(referral.referrerUserId).orElse(null);
        if (subscription == null) return;
        long rewardAlreadyGranted = ledger.sumReferralRewards(referral.referrerUserId);
        int reward = (int) Math.min(properties.referralRewardCredits(),
                Math.max(0, properties.referralRewardCap() - rewardAlreadyGranted));
        if (reward > 0) {
            subscription.creditsRemaining += reward;
            subscription.updatedAt = Instant.now();
            UsageLedger rewardEntry = new UsageLedger();
            rewardEntry.id = UUID.randomUUID();
            rewardEntry.userId = referral.referrerUserId;
            rewardEntry.delta = reward;
            rewardEntry.balanceAfter = subscription.creditsRemaining;
            rewardEntry.reason = "qualified referral reward";
            rewardEntry.idempotencyKey = "referral-" + referral.id + "-qualified";
            rewardEntry.createdAt = Instant.now();
            rewardEntry.countsForReferral = false;
            ledger.save(rewardEntry);
        }
    }
}
