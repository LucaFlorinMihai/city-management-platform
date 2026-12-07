package citymanagement.com.demo.model;

import jakarta.persistence.*;
@Entity
@Table(name = "categories")
public class Category {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(nullable = false, unique = true)
    private String name;

    @Column(nullable = false)
    private Integer slaHours; 

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Severity defaultSeverity;

    public enum Severity {
        LOW, MEDIUM, HIGH, CRITICAL
    }

    public Category() {}

    public static CategoryBuilder builder() {
        return new CategoryBuilder();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Integer getSlaHours() { return slaHours; }
    public void setSlaHours(Integer slaHours) { this.slaHours = slaHours; }
    public Severity getDefaultSeverity() { return defaultSeverity; }
    public void setDefaultSeverity(Severity defaultSeverity) { this.defaultSeverity = defaultSeverity; }

    public static class CategoryBuilder {
        private final Category category = new Category();

        public CategoryBuilder department(Department department) { category.setDepartment(department); return this; }
        public CategoryBuilder name(String name) { category.setName(name); return this; }
        public CategoryBuilder slaHours(Integer slaHours) { category.setSlaHours(slaHours); return this; }
        public CategoryBuilder defaultSeverity(Severity severity) { category.setDefaultSeverity(severity); return this; }
        public Category build() { return category; }
    }
}