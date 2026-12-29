package citymanagement.com.demo.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
@Entity
@Table(name = "departments")
public class Department {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @Column(nullable = false)
    private String contactEmail;

    private String emergencyPhone;

    @ManyToOne
    @JoinColumn(name = "head_staff_id")
    @JsonIgnoreProperties(value = {"email", "auth0Id", "role"}, allowSetters = true)
    private User headStaff;

    private Boolean isActive = true;

    public Department() {}

    public static DepartmentBuilder builder() {
        return new DepartmentBuilder();
    }

    public static class DepartmentBuilder {
        private final Department department = new Department();

        public DepartmentBuilder name(String name) { department.setName(name); return this; }
        public DepartmentBuilder contactEmail(String contactEmail) { department.setContactEmail(contactEmail); return this; }
        public DepartmentBuilder emergencyPhone(String emergencyPhone) { department.setEmergencyPhone(emergencyPhone); return this; }
        public DepartmentBuilder headStaff(User headStaff) { department.setHeadStaff(headStaff); return this; }
        public DepartmentBuilder isActive(Boolean isActive) { department.setIsActive(isActive); return this; }
        public Department build() { return department; }
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getContactEmail() {
        return contactEmail;
    }

    public void setContactEmail(String contactEmail) {
        this.contactEmail = contactEmail;
    }

    public String getEmergencyPhone() {
        return emergencyPhone;
    }

    public void setEmergencyPhone(String emergencyPhone) {
        this.emergencyPhone = emergencyPhone;
    }

    public User getHeadStaff() {
        return headStaff;
    }

    public void setHeadStaff(User headStaff) {
        this.headStaff = headStaff;
    }

    public Boolean getIsActive() {
        return isActive;
    }

    public void setIsActive(Boolean active) {
        isActive = active;
    }
}