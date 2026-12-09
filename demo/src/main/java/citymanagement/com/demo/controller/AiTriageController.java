package citymanagement.com.demo.controller;

import citymanagement.com.demo.service.AiTriageService;
import citymanagement.com.demo.service.AuthorizationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiTriageController {

    private final AiTriageService aiTriageService;
    private final AuthorizationService authorizationService;

    public AiTriageController(AiTriageService aiTriageService, AuthorizationService authorizationService) {
        this.aiTriageService = aiTriageService;
        this.authorizationService = authorizationService;
    }

    @PostMapping("/classify")
    public ResponseEntity<?> classifyRemainingIncidents(@AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireStaff(jwt);
        if (!aiTriageService.isConfigured()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Cheia OPENAI_API_KEY nu este configurata."));
        }
        try {
            return ResponseEntity.ok(Map.of("result", aiTriageService.classifyAllUnclassified()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/ask")
    public ResponseEntity<?> askAdminReport(
            @RequestBody(required = false) Map<String, String> payload,
            @AuthenticationPrincipal Jwt jwt) {
        authorizationService.requireStaff(jwt);
        if (!aiTriageService.isConfigured()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Cheia OPENAI_API_KEY nu este configurata."));
        }
        String question = payload != null ? payload.get("question") : "";
        if (question == null || question.isBlank()) {
            throw new IllegalArgumentException("Intrebarea nu poate fi goala.");
        }
        try {
            String answer = aiTriageService.askAdminQuestion(question);
            return ResponseEntity.ok(Map.of("answer", answer));
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", e.getMessage()));
        }
    }
}
