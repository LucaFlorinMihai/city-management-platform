package citymanagement.com.demo.controller;

import citymanagement.com.demo.dto.IncidentDTO;
import citymanagement.com.demo.exception.ResourceNotFoundException;
import citymanagement.com.demo.model.AuditLog;
import citymanagement.com.demo.model.Comment;
import citymanagement.com.demo.model.Incident;
import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.AuditLogRepository;
import citymanagement.com.demo.repository.CommentRepository;
import citymanagement.com.demo.repository.IncidentRepository;
import citymanagement.com.demo.service.AiTriageService;
import citymanagement.com.demo.service.AuthorizationService;
import citymanagement.com.demo.service.IncidentService;
import citymanagement.com.demo.service.SpatialAnalyticsClient;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/incidents")
public class IncidentController {

    private final IncidentService incidentService;
    private final SpatialAnalyticsClient spatialAnalyticsClient;
    private final IncidentRepository incidentRepository;
    private final AuditLogRepository auditLogRepository;
    private final CommentRepository commentRepository;
    private final AiTriageService aiTriageService;
    private final AuthorizationService authorizationService;

    public IncidentController(IncidentService incidentService,
                              IncidentRepository incidentRepository,
                              AuditLogRepository auditLogRepository,
                              CommentRepository commentRepository,
                              AiTriageService aiTriageService,
                              SpatialAnalyticsClient spatialAnalyticsClient,
                              AuthorizationService authorizationService) {
        this.incidentService = incidentService;
        this.spatialAnalyticsClient = spatialAnalyticsClient;
        this.incidentRepository = incidentRepository;
        this.auditLogRepository = auditLogRepository;
        this.commentRepository = commentRepository;
        this.aiTriageService = aiTriageService;
        this.authorizationService = authorizationService;
    }

    @GetMapping("/public")
    public ResponseEntity<List<IncidentDTO>> getPublicIncidents(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(visibleTo(jwt, incidentService.getAllIncidentDTOs()));
    }

    @GetMapping("/public/{id}")
    public ResponseEntity<IncidentDTO> getPublicIncidentById(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(visibleTo(jwt, List.of(incidentService.getIncidentById(id))).getFirst());
    }

    @GetMapping("/filter")
    public ResponseEntity<List<IncidentDTO>> filterIncidents(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String keyword,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(visibleTo(jwt, incidentService.filterIncidents(status, category, departmentId, keyword)));
    }

    @PostMapping
    public ResponseEntity<IncidentDTO> reportIncident(@RequestBody Incident incident, @AuthenticationPrincipal Jwt jwt) {
        User user = authorizationService.requireUser(jwt);
        IncidentDTO created = incidentService.reportIncidentForUser(incident, user.getAuth0Id());
        if (created.category() == null || created.category().isBlank() || created.departmentName() == null) {
            aiTriageService.classifyIncidentAsync(created.id());
        }
        spatialAnalyticsClient.analyzeIncident(created, incidentService.getAllIncidentDTOs(), user.getAuth0Id());
        return ResponseEntity.ok(created);
    }

    @GetMapping("/{id}/spatial-analysis")
    public ResponseEntity<Map<String, Object>> getSpatialAnalysis(@PathVariable Long id) {
        IncidentDTO target = incidentService.getIncidentById(id);
        return ResponseEntity.ok(spatialAnalyticsClient.getCachedOrAnalyze(target, incidentService.getAllIncidentDTOs()));
    }

    @GetMapping("/hotspots")
    public ResponseEntity<Map<String, Object>> getSpatialHotspots() {
        return ResponseEntity.ok(spatialAnalyticsClient.detectHotspots(incidentService.getAllIncidentDTOs()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<IncidentDTO> updateIncident(
            @PathVariable Long id,
            @RequestBody Incident incident,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        return ResponseEntity.ok(incidentService.updateIncident(id, incident));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteIncident(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        incidentService.deleteIncident(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/trending")
    public ResponseEntity<List<Map<String, Object>>> getTrendingIncidents() {
        return ResponseEntity.ok(incidentRepository.findTopTrendingIncidents());
    }

    @GetMapping("/my-incidents")
    public ResponseEntity<List<IncidentDTO>> getMyIncidents(@AuthenticationPrincipal Jwt jwt) {
        User user = authorizationService.requireUser(jwt);
        return ResponseEntity.ok(incidentService.getIncidentsByAuth0Id(user.getAuth0Id()));
    }

    @GetMapping("/department/{departmentId}")
    public ResponseEntity<List<IncidentDTO>> getActiveIncidentsForDepartment(
            @PathVariable Long departmentId,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(visibleTo(jwt, incidentService.getActiveIncidentsForDepartment(departmentId)));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<IncidentDTO> updateStatus(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> requestBody,
            @AuthenticationPrincipal Jwt jwt) {
        User actor = authorizationService.requireStaff(jwt);
        if (requestBody == null) {
            throw new IllegalArgumentException("Corpul cererii este obligatoriu.");
        }
        String newStatus = requestBody.get("status");
        String reason = requestBody.get("reason");
        return ResponseEntity.ok(incidentService.updateIncidentStatus(id, newStatus, reason, actor.getAuth0Id()));
    }

    @PostMapping("/{id}/vote")
    public ResponseEntity<IncidentDTO> voteIncident(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Integer> body,
            @AuthenticationPrincipal Jwt jwt) {
        User user = authorizationService.requireUser(jwt);
        int impact = (body != null && body.get("impactLevel") != null) ? body.get("impactLevel") : 1;
        return ResponseEntity.ok(visibleTo(jwt, List.of(incidentService.voteIncident(id, user.getAuth0Id(), impact))).getFirst());
    }

    @GetMapping("/{id}/audit")
    public ResponseEntity<List<AuditLog>> getIncidentAudit(@PathVariable Long id) {
        return ResponseEntity.ok(auditLogRepository.findByIncidentIdOrderByLoggedAtDesc(id));
    }

    @GetMapping("/{id}/comments")
    public ResponseEntity<List<Comment>> getIncidentComments(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        boolean canSeeInternal = isStaff(jwt);

        List<Comment> all = commentRepository.findByIncidentIdOrderByCreatedAtAsc(id);
        if (canSeeInternal) {
            return ResponseEntity.ok(all);
        }
        return ResponseEntity.ok(all.stream()
                .filter(comment -> !Boolean.TRUE.equals(comment.getIsInternal()))
                .toList());
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<Comment> addComment(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal Jwt jwt) {
        User author = authorizationService.requireUser(jwt);
        Incident incident = incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Incidentul nu a fost găsit!"));

        Object rawText = body != null ? body.get("commentText") : null;
        String commentText = rawText instanceof String s ? s.trim() : "";
        if (commentText.isEmpty()) {
            throw new IllegalArgumentException("Textul comentariului este obligatoriu.");
        }
        if (commentText.length() > 1000) {
            throw new IllegalArgumentException("Comentariul nu poate depăși 1000 de caractere.");
        }

        boolean requestedInternal = body != null && Boolean.TRUE.equals(body.get("isInternal"));
        boolean isInternal = authorizationService.isStaff(author) && requestedInternal;

        Comment comment = Comment.builder()
                .incident(incident)
                .author(author)
                .commentText(commentText)
                .isInternal(isInternal)
                .build();
        return ResponseEntity.ok(commentRepository.save(comment));
    }

    private boolean isStaff(Jwt jwt) {
        return authorizationService.findOptionalUser(jwt)
                .map(authorizationService::isStaff)
                .orElse(false);
    }

    /** Doar personalul (OPERATOR, ADMIN) vede e-mailul celui care a raportat. */
    private List<IncidentDTO> visibleTo(Jwt jwt, List<IncidentDTO> incidents) {
        return isStaff(jwt) ? incidents : incidents.stream().map(IncidentDTO::withoutCitizenEmail).toList();
    }
}
