package citymanagement.com.demo.repository;

import citymanagement.com.demo.model.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findByIncidentIdOrderByLoggedAtDesc(Long incidentId);
    void deleteByIncidentId(Long incidentId);
}