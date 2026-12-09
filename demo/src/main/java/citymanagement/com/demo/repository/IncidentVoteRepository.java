package citymanagement.com.demo.repository;

import citymanagement.com.demo.model.IncidentVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface IncidentVoteRepository extends JpaRepository<IncidentVote, Long> {
    Optional<IncidentVote> findByIncidentIdAndCitizenId(Long incidentId, Long citizenId);
    long countByIncidentId(Long incidentId);

    @Query("SELECT COALESCE(SUM(v.impactLevel), 0) FROM IncidentVote v WHERE v.incident.id = :incidentId")
    long sumImpactByIncidentId(@Param("incidentId") Long incidentId);

    void deleteByIncidentId(Long incidentId);
}
