package citymanagement.com.demo.repository;

import citymanagement.com.demo.model.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface CategoryRepository extends JpaRepository<Category, Long> {
    boolean existsByName(String name);
    boolean existsByDepartmentId(Long departmentId);
    Optional<Category> findByNameIgnoreCase(String name);
}
