package citymanagement.com.demo.config;

import citymanagement.com.demo.model.Category;
import citymanagement.com.demo.model.Department;
import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.CategoryRepository;
import citymanagement.com.demo.repository.DepartmentRepository;
import citymanagement.com.demo.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements CommandLineRunner {

    private final DepartmentRepository departmentRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;

    public DataInitializer(DepartmentRepository departmentRepository,
                           CategoryRepository categoryRepository,
                           UserRepository userRepository) {
        this.departmentRepository = departmentRepository;
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() == 0) {
            User admin = new User();
            admin.setAuth0Id("system-admin");
            admin.setEmail("admin@smartcity.ro");
            admin.setFullName("Administrator Primărie");
            admin.setRole("ADMIN");
            userRepository.save(admin);
        }

        Department infra = null;
        Department salub = null;
        Department ilum = null;
        Department verde = null;

        if (departmentRepository.count() == 0) {
            infra = departmentRepository.save(Department.builder()
                    .name("Infrastructură și Drumuri")
                    .contactEmail("drumuri@smartcity.ro")
                    .emergencyPhone("0264-111-001")
                    .isActive(true).build());

            salub = departmentRepository.save(Department.builder()
                    .name("Salubritate și Mediu")
                    .contactEmail("salubritate@smartcity.ro")
                    .emergencyPhone("0264-111-002")
                    .isActive(true).build());

            ilum = departmentRepository.save(Department.builder()
                    .name("Iluminat Public")
                    .contactEmail("iluminat@smartcity.ro")
                    .emergencyPhone("0264-111-003")
                    .isActive(true).build());

            verde = departmentRepository.save(Department.builder()
                    .name("Spații Verzi și Parcuri")
                    .contactEmail("parcuri@smartcity.ro")
                    .emergencyPhone("0264-111-004")
                    .isActive(true).build());
        }

        if (infra == null) {
            infra = departmentRepository.findAll().stream()
                    .filter(department -> "Infrastructură și Drumuri".equals(department.getName()))
                    .findFirst().orElse(null);
        }
        if (salub == null) {
            salub = departmentRepository.findAll().stream()
                    .filter(department -> "Salubritate și Mediu".equals(department.getName()))
                    .findFirst().orElse(null);
        }
        if (ilum == null) {
            ilum = departmentRepository.findAll().stream()
                    .filter(department -> "Iluminat Public".equals(department.getName()))
                    .findFirst().orElse(null);
        }
        if (verde == null) {
            verde = departmentRepository.findAll().stream()
                    .filter(department -> "Spații Verzi și Parcuri".equals(department.getName()))
                    .findFirst().orElse(null);
        }

        saveCategoryIfMissing("INFRASTRUCTURA", infra, 48, Category.Severity.HIGH);
        saveCategoryIfMissing("SALUBRITATE", salub, 24, Category.Severity.MEDIUM);
        saveCategoryIfMissing("ILUMINAT", ilum, 36, Category.Severity.MEDIUM);
        saveCategoryIfMissing("SPATII_VERZI", verde, 72, Category.Severity.LOW);
    }

    private void saveCategoryIfMissing(String name, Department department,
                                       Integer slaHours, Category.Severity severity) {
        if (department != null && !categoryRepository.existsByName(name)) {
            categoryRepository.save(Category.builder()
                    .name(name)
                    .department(department)
                    .slaHours(slaHours)
                    .defaultSeverity(severity)
                    .build());
        }
    }
}