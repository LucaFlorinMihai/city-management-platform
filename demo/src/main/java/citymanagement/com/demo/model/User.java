package citymanagement.com.demo.model;

import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "auth0_id", unique = true)
    private String auth0Id;

    @Column(unique = true)
    private String email;

    private String fullName;

    @Column(nullable = false, columnDefinition = "varchar(255) default 'CITIZEN'")
    private String role = "CITIZEN";

    public User() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getAuth0Id() { return auth0Id; }
    public void setAuth0Id(String auth0Id) { this.auth0Id = auth0Id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
}