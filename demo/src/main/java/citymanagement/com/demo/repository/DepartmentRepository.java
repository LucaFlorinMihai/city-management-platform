package citymanagement.com.demo.repository;

import citymanagement.com.demo.model.Department;
import org.springframework.data.jpa.repository.JpaRepository;
public interface DepartmentRepository extends JpaRepository<Department, Long> {
    
}