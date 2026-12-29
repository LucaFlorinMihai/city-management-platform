package citymanagement.com.demo.repository;

import citymanagement.com.demo.model.Incident;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Map;

public interface IncidentRepository extends JpaRepository<Incident, Long> {

    List<Incident> findByStatusNotIn(List<String> statuses);

    List<Incident> findByDepartmentIdAndStatusNotIn(Long departmentId, List<String> statuses);

    boolean existsByDepartmentId(Long departmentId);

    List<Incident> findByCitizenId(Long citizenId);

    List<Incident> findByCitizenAuth0Id(String auth0Id);

    @Query("SELECT i.id as id, i.title as title, i.category as category, COUNT(v) as totalVotes, COALESCE(SUM(v.impactLevel), 0) as impactScore " +
           "FROM Incident i LEFT JOIN IncidentVote v ON i.id = v.incident.id " +
           "WHERE i.status != 'RESOLVED' " +
           "GROUP BY i.id, i.title, i.category ORDER BY impactScore DESC")
    List<Map<String, Object>> findTopTrendingIncidents();

    @Query("SELECT i FROM Incident i WHERE " +
           "(:status IS NULL OR :status = '' OR i.status = :status) AND " +
           "(:category IS NULL OR :category = '' OR UPPER(i.category) = UPPER(:category)) AND " +
           "(:departmentId IS NULL OR i.department.id = :departmentId) AND " +
           "(:keyword IS NULL OR :keyword = '' OR LOWER(i.title) LIKE LOWER(CONCAT('%', :keyword, '%')) OR LOWER(i.description) LIKE LOWER(CONCAT('%', :keyword, '%'))) " +
           "ORDER BY i.createdAt DESC")
    List<Incident> searchIncidents(
            @Param("status") String status,
            @Param("category") String category,
            @Param("departmentId") Long departmentId,
            @Param("keyword") String keyword
    );
}