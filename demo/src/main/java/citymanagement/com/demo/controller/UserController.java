package citymanagement.com.demo.controller;

import citymanagement.com.demo.model.User;
import citymanagement.com.demo.service.AuthorizationService;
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
    private final AuthorizationService authorizationService;

    public UserController(UserService userService, AuthorizationService authorizationService) {
        this.userService = userService;
        this.authorizationService = authorizationService;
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
        return ResponseEntity.ok(authorizationService.requireUser(jwt));
    }

    @GetMapping
    public ResponseEntity<List<User>> getAllUsers(@AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        return ResponseEntity.ok(userService.getAllUsers());
    }

    @PatchMapping("/{id}/role")
    public ResponseEntity<User> updateUserRole(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireAdmin(jwt);
        String role = body != null ? body.get("role") : null;
        return ResponseEntity.ok(userService.updateUserRole(id, role));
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
