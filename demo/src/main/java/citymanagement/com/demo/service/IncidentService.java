package citymanagement.com.demo.service;

import citymanagement.com.demo.dto.IncidentDTO;
import citymanagement.com.demo.exception.ResourceNotFoundException;
import citymanagement.com.demo.model.*;
import citymanagement.com.demo.repository.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class IncidentService {

    private static final Set<String> ALLOWED_STATUSES =
            Set.of("OPEN", "IN_PROGRESS", "RESOLVED", "REJECTED", "CLOSED");

    private static final Pattern EMBEDDED_COORDS =
            Pattern.compile("Locație selectată:\\s*(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE);

    private final IncidentRepository incidentRepository;
    private final UserRepository userRepository;
    private final DepartmentRepository departmentRepository;
    private final IncidentVoteRepository voteRepository;
    private final CommentRepository commentRepository;
    private final InterventionRepository interventionRepository;
    private final AuditLogRepository auditLogRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public IncidentService(IncidentRepository incidentRepository,
                           UserRepository userRepository,
                           DepartmentRepository departmentRepository,
                           IncidentVoteRepository voteRepository,
                           CommentRepository commentRepository,
                           InterventionRepository interventionRepository,
                           AuditLogRepository auditLogRepository,
                           SimpMessagingTemplate messagingTemplate) {
        this.incidentRepository = incidentRepository;
        this.userRepository = userRepository;
        this.departmentRepository = departmentRepository;
        this.voteRepository = voteRepository;
        this.commentRepository = commentRepository;
        this.interventionRepository = interventionRepository;
        this.auditLogRepository = auditLogRepository;
        this.messagingTemplate = messagingTemplate;
    }

    public IncidentDTO toDTO(Incident incident) {
        return new IncidentDTO(
                incident.getId(),
                incident.getTitle(),
                incident.getDescription(),
                incident.getStatus(),
                incident.getCategory(),
                incident.getCitizen() != null ? incident.getCitizen().getId() : null,
                incident.getCitizen() != null ? incident.getCitizen().getEmail() : null,
                incident.getDepartment() != null ? incident.getDepartment().getId() : null,
                incident.getDepartment() != null ? incident.getDepartment().getName() : null,
                voteRepository.countByIncidentId(incident.getId()),
                incident.getCreatedAt(),
                incident.getLatitude(),
                incident.getLongitude()
        );
    }

    @Transactional
    public IncidentDTO reportIncidentForUser(Incident incident, String auth0Id) {
        if (incident == null || incident.getTitle() == null || incident.getTitle().isBlank()
                || incident.getDescription() == null || incident.getDescription().isBlank()) {
            throw new IllegalArgumentException("Titlul și descrierea sesizării sunt obligatorii.");
        }
        User citizen = userRepository.findByAuth0Id(auth0Id)
                .orElseThrow(() -> new ResourceNotFoundException("Utilizatorul nu a fost găsit în baza de date!"));
        incident.setId(null);
        incident.setCitizen(citizen);
        incident.setStatus("OPEN");
        populateEmbeddedCoordsIfMissing(incident);
        Incident saved = incidentRepository.save(incident);
        messagingTemplate.convertAndSend("/topic/incidents",
                "Sesizare nouă #" + saved.getId() + ": " + saved.getTitle());
        return toDTO(saved);
    }

    public List<IncidentDTO> getAllIncidentDTOs() {
        return incidentRepository.findAll().stream().map(this::toDTO).toList();
    }

    public IncidentDTO getIncidentById(Long id) {
        return incidentRepository.findById(id)
                .map(this::toDTO)
                .orElseThrow(() -> new ResourceNotFoundException("Incidentul nu a fost găsit!"));
    }

    public List<IncidentDTO> filterIncidents(String status, String category, Long departmentId, String keyword) {
        return incidentRepository.searchIncidents(status, category, departmentId, keyword)
                .stream().map(this::toDTO).toList();
    }

    public List<IncidentDTO> getIncidentsByAuth0Id(String auth0Id) {
        return incidentRepository.findByCitizenAuth0Id(auth0Id).stream().map(this::toDTO).toList();
    }

    public List<IncidentDTO> getActiveIncidentsForDepartment(Long departmentId) {
        return incidentRepository.findByDepartmentIdAndStatusNotIn(departmentId, List.of("RESOLVED", "REJECTED"))
                .stream().map(this::toDTO).toList();
    }

    @Transactional
    public IncidentDTO updateIncident(Long id, Incident updated) {
        Incident existing = incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Incidentul nu a fost găsit!"));
        if (updated.getTitle() != null) existing.setTitle(updated.getTitle());
        if (updated.getDescription() != null) existing.setDescription(updated.getDescription());
        if (updated.getCategory() != null) existing.setCategory(updated.getCategory().toUpperCase());
        if (updated.getLatitude() != null) existing.setLatitude(updated.getLatitude());
        if (updated.getLongitude() != null) existing.setLongitude(updated.getLongitude());
        if (updated.getDepartment() != null && updated.getDepartment().getId() != null) {
            Department dept = departmentRepository.findById(updated.getDepartment().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Departamentul nu există!"));
            existing.setDepartment(dept);
        }
        return toDTO(incidentRepository.save(existing));
    }

    @Transactional
    public void deleteIncident(Long id) {
        if (!incidentRepository.existsById(id)) {
            throw new ResourceNotFoundException("Incidentul nu a fost găsit!");
        }
        commentRepository.deleteByIncidentId(id);
        voteRepository.deleteByIncidentId(id);
        interventionRepository.deleteByIncidentId(id);
        auditLogRepository.deleteByIncidentId(id);
        incidentRepository.deleteById(id);
    }

    @Transactional
    public IncidentDTO updateIncidentStatus(Long incidentId, String newStatus, String reason, String auth0Id) {
        if (newStatus == null || newStatus.isBlank()) {
            throw new IllegalArgumentException("Statusul este obligatoriu.");
        }
        String normalizedStatus = newStatus.trim().toUpperCase();
        if (!ALLOWED_STATUSES.contains(normalizedStatus)) {
            throw new IllegalArgumentException(
                    "Status invalid. Valori permise: OPEN, IN_PROGRESS, RESOLVED, REJECTED, CLOSED.");
        }
        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Incidentul cu ID-ul " + incidentId + " nu a fost găsit!"));

        String oldStatus = incident.getStatus() != null ? incident.getStatus() : "OPEN";
        incident.setStatus(normalizedStatus);
        Incident savedIncident = incidentRepository.save(incident);

        User actor = (auth0Id != null)
                ? userRepository.findByAuth0Id(auth0Id).orElse(null)
                : userRepository.findAll().stream().findFirst().orElse(null);

        if (actor != null) {
            AuditLog log = AuditLog.builder()
                    .incident(savedIncident)
                    .changedBy(actor)
                    .oldStatus(oldStatus)
                    .newStatus(normalizedStatus)
                    .changeReason(reason != null && !reason.isBlank() ? reason : "Actualizare status din sistem")
                    .build();
            auditLogRepository.save(log);
        }

        messagingTemplate.convertAndSend("/topic/incidents",
                "Incidentul #" + incidentId + " are acum statusul: " + normalizedStatus);

        return toDTO(savedIncident);
    }

    @Transactional
    public IncidentDTO voteIncident(Long incidentId, String auth0Id, int impactLevel) {
        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResourceNotFoundException("Incidentul nu a fost găsit!"));
        User citizen = userRepository.findByAuth0Id(auth0Id)
                .orElseThrow(() -> new ResourceNotFoundException("Utilizatorul nu a fost găsit!"));

        int clampedImpact = Math.max(1, Math.min(5, impactLevel));
        IncidentVote vote = voteRepository.findByIncidentIdAndCitizenId(incidentId, citizen.getId())
                .orElseGet(() -> IncidentVote.builder().incident(incident).citizen(citizen).build());
        vote.setImpactLevel(clampedImpact);
        voteRepository.save(vote);

        messagingTemplate.convertAndSend("/topic/incidents",
                "Incidentul #" + incidentId + " a primit un vot de impact (" + clampedImpact + "/5).");

        return toDTO(incident);
    }

    private void populateEmbeddedCoordsIfMissing(Incident incident) {
        if ((incident.getLatitude() != null && incident.getLongitude() != null) || incident.getDescription() == null) {
            return;
        }
        Matcher matcher = EMBEDDED_COORDS.matcher(incident.getDescription());
        if (matcher.find()) {
            try {
                incident.setLatitude(Double.parseDouble(matcher.group(1)));
                incident.setLongitude(Double.parseDouble(matcher.group(2)));
            } catch (NumberFormatException ignored) {
            }
        }
    }
}
