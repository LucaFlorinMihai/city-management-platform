package citymanagement.com.demo.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "audit_logs")
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "incident_id", nullable = false)
    private Incident incident;

    @ManyToOne(optional = false)
    @JoinColumn(name = "changed_by_user_id", nullable = false)
    @JsonIgnoreProperties(value = {"email", "auth0Id", "role"}, allowSetters = true)
    private User changedBy;

    @Column(nullable = false)
    private String oldStatus;

    @Column(nullable = false)
    private String newStatus;

    @Column(nullable = false)
    private String changeReason;

    private LocalDateTime loggedAt = LocalDateTime.now();

    public AuditLog() {}

    public static AuditLogBuilder builder() {
        return new AuditLogBuilder();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Incident getIncident() { return incident; }
    public void setIncident(Incident incident) { this.incident = incident; }
    public User getChangedBy() { return changedBy; }
    public void setChangedBy(User changedBy) { this.changedBy = changedBy; }
    public String getOldStatus() { return oldStatus; }
    public void setOldStatus(String oldStatus) { this.oldStatus = oldStatus; }
    public String getNewStatus() { return newStatus; }
    public void setNewStatus(String newStatus) { this.newStatus = newStatus; }
    public String getChangeReason() { return changeReason; }
    public void setChangeReason(String changeReason) { this.changeReason = changeReason; }
    public LocalDateTime getLoggedAt() { return loggedAt; }
    public void setLoggedAt(LocalDateTime loggedAt) { this.loggedAt = loggedAt; }

    public static class AuditLogBuilder {
        private final AuditLog log = new AuditLog();

        public AuditLogBuilder incident(Incident incident) { log.setIncident(incident); return this; }
        public AuditLogBuilder changedBy(User changedBy) { log.setChangedBy(changedBy); return this; }
        public AuditLogBuilder oldStatus(String oldStatus) { log.setOldStatus(oldStatus); return this; }
        public AuditLogBuilder newStatus(String newStatus) { log.setNewStatus(newStatus); return this; }
        public AuditLogBuilder changeReason(String changeReason) { log.setChangeReason(changeReason); return this; }
        public AuditLog build() { return log; }
    }
}