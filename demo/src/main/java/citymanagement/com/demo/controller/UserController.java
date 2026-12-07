package citymanagement.com.demo.controller;

import citymanagement.com.demo.model.User;
import citymanagement.com.demo.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/sync")
    public ResponseEntity<User> syncUser(@AuthenticationPrincipal Jwt jwt,
                                         @RequestBody(required = false) Map<String, String> body) {
        String auth0Id = jwt.getSubject();
        String email = firstNonBlank(
                body != null ? body.get("email") : null,
                jwt.getClaimAsString("email")
        );
        String fullName = firstNonBlank(
                body != null ? body.get("fullName") : null,
                jwt.getClaimAsString("name")
        );

        User user = userService.getOrCreateUser(auth0Id, email, fullName);
        return ResponseEntity.ok(user);
    }

    @GetMapping("/me")
    public ResponseEntity<User> getCurrentUser(@AuthenticationPrincipal Jwt jwt) {
        String auth0Id = jwt.getSubject();
        return ResponseEntity.ok(userService.getUserByAuth0Id(auth0Id));
    }

    @GetMapping
    public ResponseEntity<List<User>> getAllUsers() {
        return ResponseEntity.ok(userService.getAllUsers());
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return null;
    }
}