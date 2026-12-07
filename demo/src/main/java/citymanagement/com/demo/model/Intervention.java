package citymanagement.com.demo.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "incident_interventions")
public class Intervention {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "incident_id", nullable = false)
    private Incident incident;

    @ManyToOne(optional = false)
    @JoinColumn(name = "worker_id", nullable = false)
    private User worker;

    private LocalDateTime assignedAt = LocalDateTime.now();

    private LocalDateTime completedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private InterventionStatus status = InterventionStatus.ASSIGNED;

    @Column(length = 1000)
    private String resolutionNotes;

    private String proofPhotoUrl;

    public enum InterventionStatus {
        ASSIGNED, EN_ROUTE, WORKING, FINISHED
    }

    public Intervention() {}

    public static InterventionBuilder builder() {
        return new InterventionBuilder();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Incident getIncident() { return incident; }
    public void setIncident(Incident incident) { this.incident = incident; }
    public User getWorker() { return worker; }
    public void setWorker(User worker) { this.worker = worker; }
    public LocalDateTime getAssignedAt() { return assignedAt; }
    public void setAssignedAt(LocalDateTime assignedAt) { this.assignedAt = assignedAt; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }
    public InterventionStatus getStatus() { return status; }
    public void setStatus(InterventionStatus status) { this.status = status; }
    public String getResolutionNotes() { return resolutionNotes; }
    public void setResolutionNotes(String resolutionNotes) { this.resolutionNotes = resolutionNotes; }
    public String getProofPhotoUrl() { return proofPhotoUrl; }
    public void setProofPhotoUrl(String proofPhotoUrl) { this.proofPhotoUrl = proofPhotoUrl; }

    public static class InterventionBuilder {
        private final Intervention intervention = new Intervention();

        public InterventionBuilder incident(Incident incident) { intervention.setIncident(incident); return this; }
        public InterventionBuilder worker(User worker) { intervention.setWorker(worker); return this; }
        public InterventionBuilder status(InterventionStatus status) { intervention.setStatus(status); return this; }
        public Intervention build() { return intervention; }
    }
}