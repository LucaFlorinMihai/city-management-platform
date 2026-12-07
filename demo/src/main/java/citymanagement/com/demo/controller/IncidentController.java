package citymanagement.com.demo.controller;

import citymanagement.com.demo.dto.IncidentDTO;
import citymanagement.com.demo.model.AuditLog;
import citymanagement.com.demo.model.Comment;
import citymanagement.com.demo.model.Incident;
import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.AuditLogRepository;
import citymanagement.com.demo.repository.CommentRepository;
import citymanagement.com.demo.repository.IncidentRepository;
import citymanagement.com.demo.repository.UserRepository;
import citymanagement.com.demo.service.AiTriageService;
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
    private final UserRepository userRepository;
    private final AiTriageService aiTriageService;

    public IncidentController(IncidentService incidentService,
                              IncidentRepository incidentRepository,
                              AuditLogRepository auditLogRepository,
                              CommentRepository commentRepository,
                              UserRepository userRepository,
                              AiTriageService aiTriageService,
                              SpatialAnalyticsClient spatialAnalyticsClient) {
        this.incidentService = incidentService;
        this.spatialAnalyticsClient = spatialAnalyticsClient;
        this.incidentRepository = incidentRepository;
        this.auditLogRepository = auditLogRepository;
        this.commentRepository = commentRepository;
        this.userRepository = userRepository;
        this.aiTriageService = aiTriageService;
    }

    @GetMapping("/public")
    public ResponseEntity<List<IncidentDTO>> getPublicIncidents() {
        return ResponseEntity.ok(incidentService.getAllIncidentDTOs());
    }

    @GetMapping("/public/{id}")
    public ResponseEntity<IncidentDTO> getPublicIncidentById(@PathVariable Long id) {
        return ResponseEntity.ok(incidentService.getIncidentById(id));
    }

    @GetMapping("/filter")
    public ResponseEntity<List<IncidentDTO>> filterIncidents(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(incidentService.filterIncidents(status, category, departmentId, keyword));
    }

    @PostMapping
    public ResponseEntity<IncidentDTO> reportIncident(@RequestBody Incident incident, @AuthenticationPrincipal Jwt jwt) {
        IncidentDTO created = incidentService.reportIncidentForUser(incident, jwt.getSubject());
        if (created.category() == null || created.category().isBlank() || created.departmentName() == null) {
            aiTriageService.classifyIncidentAsync(created.id());
        }
        spatialAnalyticsClient.analyzeIncident(created, incidentService.getAllIncidentDTOs(), jwt.getSubject());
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
    public ResponseEntity<IncidentDTO> updateIncident(@PathVariable Long id, @RequestBody Incident incident) {
        return ResponseEntity.ok(incidentService.updateIncident(id, incident));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteIncident(@PathVariable Long id) {
        incidentService.deleteIncident(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/trending")
    public ResponseEntity<List<Map<String, Object>>> getTrendingIncidents() {
        return ResponseEntity.ok(incidentRepository.findTopTrendingIncidents());
    }

    @GetMapping("/my-incidents")
    public ResponseEntity<List<IncidentDTO>> getMyIncidents(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(incidentService.getIncidentsByAuth0Id(jwt.getSubject()));
    }

    @GetMapping("/department/{departmentId}")
    public ResponseEntity<List<IncidentDTO>> getActiveIncidentsForDepartment(@PathVariable Long departmentId) {
        return ResponseEntity.ok(incidentService.getActiveIncidentsForDepartment(departmentId));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<IncidentDTO> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> requestBody,
            @AuthenticationPrincipal Jwt jwt) {
        String newStatus = requestBody.get("status");
        String reason = requestBody.get("reason");
        String auth0Id = jwt != null ? jwt.getSubject() : null;
        return ResponseEntity.ok(incidentService.updateIncidentStatus(id, newStatus, reason, auth0Id));
    }

    @PostMapping("/{id}/vote")
    public ResponseEntity<IncidentDTO> voteIncident(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Integer> body,
            @AuthenticationPrincipal Jwt jwt) {
        int impact = (body != null && body.get("impactLevel") != null) ? body.get("impactLevel") : 1;
        return ResponseEntity.ok(incidentService.voteIncident(id, jwt.getSubject(), impact));
    }

    @GetMapping("/{id}/audit")
    public ResponseEntity<List<AuditLog>> getIncidentAudit(@PathVariable Long id) {
        return ResponseEntity.ok(auditLogRepository.findByIncidentIdOrderByLoggedAtDesc(id));
    }

    @GetMapping("/{id}/comments")
    public ResponseEntity<List<Comment>> getIncidentComments(@PathVariable Long id) {
        return ResponseEntity.ok(commentRepository.findByIncidentIdOrderByCreatedAtAsc(id));
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<Comment> addComment(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal Jwt jwt) {
        Incident incident = incidentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Incidentul nu a fost găsit!"));
        User author = userRepository.findByAuth0Id(jwt.getSubject())
                .orElseThrow(() -> new RuntimeException("Utilizatorul nu a fost găsit!"));

        Comment comment = Comment.builder()
                .incident(incident)
                .author(author)
                .commentText(String.valueOf(body.get("commentText")))
                .isInternal(Boolean.TRUE.equals(body.get("isInternal")))
                .build();
        return ResponseEntity.ok(commentRepository.save(comment));
    }
}