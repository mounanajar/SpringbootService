package tn.pedago.web;

import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.pedago.model.TeachingAssignment;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.TeachingAssignmentRepository;
import tn.pedago.service.CurrentUserService;
import tn.pedago.web.ApiDtos.TeachingAssignmentCreate;
import tn.pedago.web.ApiDtos.TeachingAssignmentResponse;

@RestController
@RequestMapping("/api/account/assignments")
public class TeachingAssignmentController {
    private final CurrentUserService currentUser;
    private final TeachingAssignmentRepository assignments;

    public TeachingAssignmentController(
            CurrentUserService currentUser, TeachingAssignmentRepository assignments) {
        this.currentUser = currentUser;
        this.assignments = assignments;
    }

    @GetMapping
    public Map<String, Object> list(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        List<TeachingAssignmentResponse> items = assignments.findByUserIdOrderByCreatedAtAsc(user.id).stream()
                .map(item -> response(item, user.activeAssignmentId))
                .toList();
        return Map.of("active_assignment_id", user.activeAssignmentId == null ? "" : user.activeAssignmentId,
                "assignments", items);
    }

    @PostMapping
    @Transactional
    public TeachingAssignmentResponse create(
            @Valid @RequestBody TeachingAssignmentCreate request, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        validateRoleAndCycle(request.roleType(), request.cycle());
        TeachingAssignment item = new TeachingAssignment();
        item.id = UUID.randomUUID();
        item.userId = user.id;
        item.roleType = request.roleType();
        item.cycle = request.cycle();
        item.grade = request.grade().trim();
        item.track = request.track().trim();
        item.subject = request.subject().trim();
        item.preferredLanguage = request.preferredLanguage();
        item.createdAt = Instant.now();
        item.updatedAt = item.createdAt;
        assignments.save(item);
        if (user.activeAssignmentId == null) activate(user, item);
        return response(item, user.activeAssignmentId);
    }

    @PatchMapping("/{id}/active")
    @Transactional
    public TeachingAssignmentResponse activate(
            @PathVariable UUID id, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeachingAssignment item = assignments.findByIdAndUserId(id, user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Teaching assignment not found"));
        activate(user, item);
        return response(item, user.activeAssignmentId);
    }

    private void activate(UserAccount user, TeachingAssignment item) {
        user.activeAssignmentId = item.id;
        user.roleType = item.roleType;
        user.cycle = item.cycle;
        user.grade = item.grade;
        user.subject = item.subject;
        user.preferredLanguage = item.preferredLanguage;
    }

    private void validateRoleAndCycle(String role, String cycle) {
        if (("instituteur".equals(role) && !"primary".equals(cycle))
                || ("professeur".equals(role) && "primary".equals(cycle))) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "instituteur accounts use primary; professeur accounts use middle, secondary, or university");
        }
    }

    private TeachingAssignmentResponse response(TeachingAssignment item, UUID activeId) {
        return new TeachingAssignmentResponse(item.id, item.roleType, item.cycle, item.grade,
                item.track, item.subject, item.preferredLanguage, item.id.equals(activeId));
    }
}
