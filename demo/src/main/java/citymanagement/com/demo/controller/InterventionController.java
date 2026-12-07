package citymanagement.com.demo.controller;

import citymanagement.com.demo.model.Incident;
import citymanagement.com.demo.model.Intervention;
import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.IncidentRepository;
import citymanagement.com.demo.repository.InterventionRepository;
import citymanagement.com.demo.repository.UserRepository;
import citymanagement.com.demo.service.IncidentService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/interventions")
public class InterventionController {

    private final InterventionRepository interventionRepository;
    private final IncidentRepository incidentRepository;
    private final UserRepository userRepository;
    private final IncidentService incidentService;

    public InterventionController(InterventionRepository interventionRepository,
                                  IncidentRepository incidentRepository,
                                  UserRepository userRepository,
                                  IncidentService incidentService) {
        this.interventionRepository = interventionRepository;
        this.incidentRepository = incidentRepository;
        this.userRepository = userRepository;
        this.incidentService = incidentService;
    }

    @GetMapping
    public ResponseEntity<List<Intervention>> getAllInterventions() {
        return ResponseEntity.ok(interventionRepository.findAll());
    }

    @GetMapping("/worker/{workerId}")
    public ResponseEntity<List<Intervention>> getInterventionsForWorker(@PathVariable Long workerId) {
        return ResponseEntity.ok(interventionRepository.findByWorkerId(workerId));
    }

    @PostMapping
    public ResponseEntity<Intervention> assignIntervention(@RequestBody Map<String, Object> body) {
        Object incidentIdValue = body.get("incidentId");
        Object workerIdValue = body.get("workerId");
        if (incidentIdValue == null || workerIdValue == null) {
            throw new IllegalArgumentException("incidentId și workerId sunt obligatorii.");
        }
        Long incidentId = Long.valueOf(incidentIdValue.toString());
        Long workerId = Long.valueOf(workerIdValue.toString());

        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new RuntimeException("Incidentul nu a fost găsit!"));
        User worker = userRepository.findById(workerId)
                .orElseThrow(() -> new RuntimeException("Angajatul nu a fost găsit!"));
        String workerRole = String.valueOf(worker.getRole()).toUpperCase();
        if (!"ADMIN".equals(workerRole) && !"OPERATOR".equals(workerRole)) {
            throw new IllegalArgumentException("Doar utilizatorii cu rol ADMIN sau OPERATOR pot fi alocați la intervenții.");
        }

        Intervention intervention = Intervention.builder()
                .incident(incident)
                .worker(worker)
                .status(Intervention.InterventionStatus.ASSIGNED)
                .build();
        return ResponseEntity.ok(interventionRepository.save(intervention));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Intervention> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return interventionRepository.findById(id).map(intervention -> {
            String status = body.get("status");
            if (status == null || status.isBlank()) {
                throw new IllegalArgumentException("Statusul este obligatoriu.");
            }
            try {
                intervention.setStatus(Intervention.InterventionStatus.valueOf(status.trim().toUpperCase()));
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException("Statusul intervenției nu este valid.", ex);
            }
            if (body.containsKey("proofPhotoUrl")) {
                intervention.setProofPhotoUrl(body.get("proofPhotoUrl"));
            }
            return ResponseEntity.ok(interventionRepository.save(intervention));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/complete")
    public ResponseEntity<Intervention> completeIntervention(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal Jwt jwt) {
        return interventionRepository.findById(id).map(intervention -> {
            intervention.setStatus(Intervention.InterventionStatus.FINISHED);
            intervention.setCompletedAt(LocalDateTime.now());
            intervention.setResolutionNotes(body != null
                    ? body.getOrDefault("resolutionNotes", "Intervenție finalizată.")
                    : "Intervenție finalizată.");
            Intervention saved = interventionRepository.save(intervention);

            incidentService.updateIncidentStatus(
                    intervention.getIncident().getId(),
                    "RESOLVED",
                    "Rezolvat prin intervenția #" + saved.getId(),
                    jwt != null ? jwt.getSubject() : null
            );
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }
}