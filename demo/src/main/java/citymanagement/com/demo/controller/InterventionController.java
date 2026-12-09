package citymanagement.com.demo.controller;

import citymanagement.com.demo.exception.ResourceNotFoundException;
import citymanagement.com.demo.model.Incident;
import citymanagement.com.demo.model.Intervention;
import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.IncidentRepository;
import citymanagement.com.demo.repository.InterventionRepository;
import citymanagement.com.demo.repository.UserRepository;
import citymanagement.com.demo.service.AuthorizationService;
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
    private final AuthorizationService authorizationService;

    public InterventionController(InterventionRepository interventionRepository,
                                  IncidentRepository incidentRepository,
                                  UserRepository userRepository,
                                  IncidentService incidentService,
                                  AuthorizationService authorizationService) {
        this.interventionRepository = interventionRepository;
        this.incidentRepository = incidentRepository;
        this.userRepository = userRepository;
        this.incidentService = incidentService;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<Intervention>> getAllInterventions(@AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireStaff(jwt);
        return ResponseEntity.ok(interventionRepository.findAll());
    }

    @GetMapping("/worker/{workerId}")
    public ResponseEntity<List<Intervention>> getInterventionsForWorker(
            @PathVariable Long workerId,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireStaff(jwt);
        return ResponseEntity.ok(interventionRepository.findByWorkerId(workerId));
    }

    @PostMapping
    public ResponseEntity<Intervention> assignIntervention(
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireStaff(jwt);
        if (body == null) {
            throw new IllegalArgumentException("incidentId și workerId sunt obligatorii.");
        }
        Object incidentIdValue = body.get("incidentId");
        Object workerIdValue = body.get("workerId");
        if (incidentIdValue == null || workerIdValue == null) {
            throw new IllegalArgumentException("incidentId și workerId sunt obligatorii.");
        }
        Long incidentId;
        Long workerId;
        try {
            incidentId = Long.valueOf(incidentIdValue.toString());
            workerId = Long.valueOf(workerIdValue.toString());
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("incidentId și workerId trebuie să fie numere valide.", ex);
        }

        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResourceNotFoundException("Incidentul nu a fost găsit!"));
        User worker = userRepository.findById(workerId)
                .orElseThrow(() -> new ResourceNotFoundException("Angajatul nu a fost găsit!"));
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
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireStaff(jwt);
        Intervention intervention = interventionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Intervenția nu a fost găsită!"));

        String status = body != null ? body.get("status") : null;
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
    }

    @PatchMapping("/{id}/complete")
    public ResponseEntity<Intervention> completeIntervention(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal Jwt jwt) {
        User actor = authorizationService.requireStaff(jwt);
        Intervention intervention = interventionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Intervenția nu a fost găsită!"));

        intervention.setStatus(Intervention.InterventionStatus.FINISHED);
        intervention.setCompletedAt(LocalDateTime.now());
        String notes = body != null ? body.get("resolutionNotes") : null;
        intervention.setResolutionNotes(notes != null && !notes.isBlank() ? notes.trim() : "Intervenție finalizată.");
        Intervention saved = interventionRepository.save(intervention);

        incidentService.updateIncidentStatus(
                intervention.getIncident().getId(),
                "RESOLVED",
                "Rezolvat prin intervenția #" + saved.getId(),
                actor.getAuth0Id()
        );
        return ResponseEntity.ok(saved);
    }
}
