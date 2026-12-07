package citymanagement.com.demo.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "incident_votes", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"incident_id", "citizen_id"})
})
public class IncidentVote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "incident_id", nullable = false)
    private Incident incident;

    @ManyToOne(optional = false)
    @JoinColumn(name = "citizen_id", nullable = false)
    private User citizen;

    @Column(nullable = false)
    private Integer impactLevel = 1;

    private LocalDateTime votedAt = LocalDateTime.now();

    public IncidentVote() {}

    public static IncidentVoteBuilder builder() {
        return new IncidentVoteBuilder();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Incident getIncident() { return incident; }
    public void setIncident(Incident incident) { this.incident = incident; }
    public User getCitizen() { return citizen; }
    public void setCitizen(User citizen) { this.citizen = citizen; }
    public Integer getImpactLevel() { return impactLevel; }
    public void setImpactLevel(Integer impactLevel) { this.impactLevel = impactLevel; }
    public LocalDateTime getVotedAt() { return votedAt; }
    public void setVotedAt(LocalDateTime votedAt) { this.votedAt = votedAt; }

    public static class IncidentVoteBuilder {
        private final IncidentVote vote = new IncidentVote();

        public IncidentVoteBuilder incident(Incident incident) { vote.setIncident(incident); return this; }
        public IncidentVoteBuilder citizen(User citizen) { vote.setCitizen(citizen); return this; }
        public IncidentVoteBuilder impactLevel(Integer impactLevel) { vote.setImpactLevel(impactLevel); return this; }
        public IncidentVote build() { return vote; }
    }
}