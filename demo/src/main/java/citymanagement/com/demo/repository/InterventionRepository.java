package citymanagement.com.demo.repository;

import citymanagement.com.demo.model.Intervention;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import java.util.Map;

public interface InterventionRepository extends JpaRepository<Intervention, Long> {
    List<Intervention> findByWorkerId(Long workerId);
    
    @Query("SELECT i.worker.email as workerEmail, COUNT(i) as activeTasks " +
           "FROM Intervention i WHERE i.status != 'FINISHED' " +
           "GROUP BY i.worker.email ORDER BY activeTasks DESC")
    List<Map<String, Object>> getWorkerWorkloadReport();

    void deleteByIncidentId(Long incidentId);
}