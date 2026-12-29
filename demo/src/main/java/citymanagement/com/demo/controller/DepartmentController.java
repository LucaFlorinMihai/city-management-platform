package citymanagement.com.demo.controller;

import citymanagement.com.demo.exception.ResourceNotFoundException;
import citymanagement.com.demo.model.Department;
import citymanagement.com.demo.repository.CategoryRepository;
import citymanagement.com.demo.repository.DepartmentRepository;
import citymanagement.com.demo.repository.IncidentRepository;
import citymanagement.com.demo.service.AuthorizationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {

    private final DepartmentRepository departmentRepository;
    private final CategoryRepository categoryRepository;
    private final IncidentRepository incidentRepository;
    private final AuthorizationService authorizationService;

    public DepartmentController(DepartmentRepository departmentRepository,
                                CategoryRepository categoryRepository,
                                IncidentRepository incidentRepository,
                                AuthorizationService authorizationService) {
        this.departmentRepository = departmentRepository;
        this.categoryRepository = categoryRepository;
        this.incidentRepository = incidentRepository;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<Department>> getAllDepartments() {
        return ResponseEntity.ok(departmentRepository.findAll());
    }

    @PostMapping
    public ResponseEntity<Department> createDepartment(
            @RequestBody Department department,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        if (department.getName() == null || department.getName().isBlank()
                || department.getContactEmail() == null || department.getContactEmail().isBlank()) {
            throw new IllegalArgumentException("Numele și email-ul de contact sunt obligatorii.");
        }
        return ResponseEntity.ok(departmentRepository.save(department));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Department> updateDepartment(
            @PathVariable Long id,
            @RequestBody Department updatedDept,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        Department dept = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Departamentul nu a fost găsit!"));
        if (updatedDept.getName() != null && !updatedDept.getName().isBlank()) {
            dept.setName(updatedDept.getName());
        }
        if (updatedDept.getContactEmail() != null && !updatedDept.getContactEmail().isBlank()) {
            dept.setContactEmail(updatedDept.getContactEmail());
        }
        if (updatedDept.getEmergencyPhone() != null) {
            dept.setEmergencyPhone(updatedDept.getEmergencyPhone());
        }
        if (updatedDept.getIsActive() != null) {
            dept.setIsActive(updatedDept.getIsActive());
        }
        return ResponseEntity.ok(departmentRepository.save(dept));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteDepartment(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        if (!departmentRepository.existsById(id)) {
            throw new ResourceNotFoundException("Departamentul nu a fost găsit!");
        }
        // SQLite nu are constrângeri FOREIGN KEY în schema generată, deci dependențele se verifică aici.
        if (categoryRepository.existsByDepartmentId(id) || incidentRepository.existsByDepartmentId(id)) {
            throw new IllegalStateException(
                    "Departamentul are categorii sau sesizări asociate și nu poate fi șters. Îl puteți dezactiva.");
        }
        departmentRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
