package citymanagement.com.demo.service;

import citymanagement.com.demo.exception.ForbiddenException;
import citymanagement.com.demo.exception.ResourceNotFoundException;
import citymanagement.com.demo.exception.UnauthorizedException;
import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.UserRepository;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.Optional;
import java.util.Set;

@Service
public class AuthorizationService {

    public static final Set<String> VALID_ROLES = Set.of("CITIZEN", "OPERATOR", "ADMIN");

    private final UserRepository userRepository;

    public AuthorizationService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User requireUser(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null || jwt.getSubject().isBlank()) {
            throw new UnauthorizedException("Autentificarea este necesară pentru această acțiune.");
        }
        return userRepository.findByAuth0Id(jwt.getSubject())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Utilizatorul autentificat nu este sincronizat în sistem."));
    }

    public Optional<User> findOptionalUser(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null || jwt.getSubject().isBlank()) {
            return Optional.empty();
        }
        return userRepository.findByAuth0Id(jwt.getSubject());
    }

    public String resolveRoleForAuth0Id(String auth0Id) {
        if (auth0Id == null || auth0Id.isBlank()) {
            return "CITIZEN";
        }
        return userRepository.findByAuth0Id(auth0Id)
                .map(this::getRole)
                .orElse("CITIZEN");
    }

    public String getRole(User user) {
        if (user == null || user.getRole() == null || user.getRole().isBlank()) {
            return "CITIZEN";
        }
        return user.getRole().trim().toUpperCase();
    }

    public boolean isStaff(User user) {
        String role = getRole(user);
        return "ADMIN".equals(role) || "OPERATOR".equals(role);
    }

    public boolean isAdmin(User user) {
        return "ADMIN".equals(getRole(user));
    }

    public User requireStaff(Jwt jwt) {
        return requireAnyRole(jwt, "ADMIN", "OPERATOR");
    }

    public User requireAdmin(Jwt jwt) {
        return requireAnyRole(jwt, "ADMIN");
    }

    public User requireAnyRole(Jwt jwt, String... allowedRoles) {
        User user = requireUser(jwt);
        String role = getRole(user);
        boolean permitted = Arrays.stream(allowedRoles)
                .anyMatch(allowed -> allowed.equalsIgnoreCase(role));
        if (!permitted) {
            throw new ForbiddenException(
                    "Nu aveți permisiunile necesare pentru această acțiune (rol necesar: "
                            + String.join(" / ", allowedRoles) + ").");
        }
        return user;
    }
}
