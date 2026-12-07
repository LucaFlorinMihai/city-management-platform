package citymanagement.com.demo.controller;

import citymanagement.com.demo.service.AiTriageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiTriageController {

    private final AiTriageService aiTriageService;

    public AiTriageController(AiTriageService aiTriageService) {
        this.aiTriageService = aiTriageService;
    }

    @PostMapping("/classify")
    public ResponseEntity<?> classifyRemainingIncidents() {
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
    public ResponseEntity<?> askAdminReport(@RequestBody Map<String, String> payload) {
        if (!aiTriageService.isConfigured()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Cheia OPENAI_API_KEY nu este configurata."));
        }
        try {
            String question = payload != null ? payload.get("question") : "";
            String answer = aiTriageService.askAdminQuestion(question);
            return ResponseEntity.ok(Map.of("answer", answer));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", e.getMessage()));
        }
    }
}