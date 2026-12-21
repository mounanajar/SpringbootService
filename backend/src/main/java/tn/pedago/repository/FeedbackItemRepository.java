package tn.pedago.repository;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.FeedbackItem;

public interface FeedbackItemRepository extends JpaRepository<FeedbackItem, UUID> {
    List<FeedbackItem> findTop200ByVerifiedTrueOrderByCreatedAtDesc();
    List<FeedbackItem> findTop200ByVerifiedTrueAndStatusOrderByCreatedAtDesc(String status);
}
