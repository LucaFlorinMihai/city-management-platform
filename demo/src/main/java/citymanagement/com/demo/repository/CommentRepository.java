package citymanagement.com.demo.repository;

import citymanagement.com.demo.model.Comment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {
    List<Comment> findByIncidentIdOrderByCreatedAtAsc(Long incidentId);
    void deleteByIncidentId(Long incidentId);
}