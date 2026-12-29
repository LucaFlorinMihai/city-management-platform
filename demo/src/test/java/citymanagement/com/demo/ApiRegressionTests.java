package citymanagement.com.demo;

import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Teste cap-coadă pe HTTP, cu o bază SQLite temporară. Token-ul de test este chiar identificatorul utilizatorului. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:sqlite:target/regression-${random.uuid}.db",
        "spring.ai.openai.api-key=",
        "spatial.ai.url=http://localhost:1",
        "spring.jpa.show-sql=false"
})
class ApiRegressionTests {

    private static final String ADMIN = "test-admin";
    private static final String OPERATOR = "test-operator";
    private static final String CITIZEN = "test-citizen";
    private static final String OTHER = "test-other";

    @TestConfiguration
    static class TestJwtConfig {
        @Bean
        @Primary
        JwtDecoder testJwtDecoder() {
            return token -> Jwt.withTokenValue(token)
                    .header("alg", "none")
                    .subject(token)
                    .issuedAt(Instant.now())
                    .expiresAt(Instant.now().plusSeconds(600))
                    .build();
        }
    }

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private UserRepository userRepository;

    private final HttpClient http = HttpClient.newHttpClient();

    @BeforeEach
    void createUsers() {
        createUser(ADMIN, "ADMIN");
        createUser(OPERATOR, "OPERATOR");
        createUser(CITIZEN, "CITIZEN");
        createUser(OTHER, "CITIZEN");
    }

    @Test
    void incidentEmailIsVisibleOnlyToStaff() throws Exception {
        long id = reportIncident();
        String email = CITIZEN + "@example.com";

        for (String path : new String[]{"/public", "/public/" + id, "/filter", "/department/1"}) {
            HttpResponse<String> anonymous = call("GET", "/api/incidents" + path, null, null);
            assertEquals(200, anonymous.statusCode(), path);
            assertFalse(anonymous.body().contains("@example.com"), path);
            assertFalse(call("GET", "/api/incidents" + path, OTHER, null).body().contains("@example.com"), path);
            assertTrue(call("GET", "/api/incidents" + path, OPERATOR, null).body().contains(email), path);
        }
        HttpResponse<String> vote = call("POST", "/api/incidents/" + id + "/vote", OTHER, "{\"impactLevel\":3}");
        assertEquals(200, vote.statusCode());
        assertFalse(vote.body().contains("@example.com"));
    }

    @Test
    void commentsAndAuditDoNotExposeAccounts() throws Exception {
        long id = reportIncident();
        String base = "/api/incidents/" + id;
        HttpResponse<String> created = call("POST", base + "/comments", OTHER, "{\"commentText\":\"Confirm\"}");
        assertEquals(200, created.statusCode());
        assertEquals(200, call("PATCH", base + "/status", OPERATOR,
                "{\"status\":\"IN_PROGRESS\",\"reason\":\"Echipa alocata\"}").statusCode());

        String comments = call("GET", base + "/comments", null, null).body();
        String audit = call("GET", base + "/audit", null, null).body();
        assertTrue(comments.contains("Confirm") && comments.contains("Nume " + OTHER));
        assertTrue(audit.contains("Echipa alocata") && audit.contains("Nume " + OPERATOR));
        for (String body : new String[]{created.body(), comments, audit}) {
            assertFalse(body.contains("@example.com"), body);
            assertFalse(body.contains("auth0Id"), body);
        }
    }

    @Test
    void departmentHeadAccountIsNotPublic() throws Exception {
        Long headId = userRepository.findByAuth0Id(OPERATOR).orElseThrow().getId();
        HttpResponse<String> created = call("POST", "/api/departments", ADMIN,
                "{\"name\":\"Cu sef\",\"contactEmail\":\"d@primarie.test\",\"headStaff\":{\"id\":" + headId + "}}");
        assertEquals(200, created.statusCode());

        String departments = call("GET", "/api/departments", null, null).body();
        assertTrue(departments.contains("Nume " + OPERATOR));
        assertFalse(departments.contains("@example.com"));
        assertFalse(departments.contains("auth0Id"));
    }

    @Test
    void departmentInUseCannotBeDeleted() throws Exception {
        assertEquals(409, call("DELETE", "/api/departments/1", ADMIN, null).statusCode());
        assertEquals(200, call("GET", "/api/categories", null, null).statusCode());

        HttpResponse<String> unused = call("POST", "/api/departments", ADMIN,
                "{\"name\":\"Nefolosit\",\"contactEmail\":\"n@primarie.test\"}");
        assertEquals(204, call("DELETE", "/api/departments/" + idOf(unused), ADMIN, null).statusCode());
    }

    @Test
    void departmentUsedOnlyByAnIncidentCannotBeDeleted() throws Exception {
        long departmentId = idOf(call("POST", "/api/departments", ADMIN,
                "{\"name\":\"Doar sesizari\",\"contactEmail\":\"s@primarie.test\"}"));
        long incidentId = reportIncident();
        assertEquals(200, call("PUT", "/api/incidents/" + incidentId, ADMIN,
                "{\"department\":{\"id\":" + departmentId + "}}").statusCode());

        assertEquals(409, call("DELETE", "/api/departments/" + departmentId, ADMIN, null).statusCode());
    }

    @Test
    void duplicateNamesReturnConflict() throws Exception {
        String body = "{\"name\":\"Duplicat\",\"contactEmail\":\"x@primarie.test\"}";
        assertEquals(200, call("POST", "/api/departments", ADMIN, body).statusCode());
        assertEquals(409, call("POST", "/api/departments", ADMIN, body).statusCode());

        assertEquals(409, call("POST", "/api/categories", ADMIN,
                "{\"name\":\"ILUMINAT\",\"department\":{\"id\":1},\"slaHours\":24,\"defaultSeverity\":\"LOW\"}").statusCode());
    }

    private long reportIncident() throws Exception {
        HttpResponse<String> response = call("POST", "/api/incidents", CITIZEN,
                "{\"title\":\"Test\",\"description\":\"Descriere\",\"category\":\"ILUMINAT\",\"department\":{\"id\":1}}");
        assertEquals(200, response.statusCode(), response.body());
        return idOf(response);
    }

    private long idOf(HttpResponse<String> response) {
        Matcher matcher = Pattern.compile("\"id\":(\\d+)").matcher(response.body());
        assertTrue(matcher.find(), response.body());
        return Long.parseLong(matcher.group(1));
    }

    private void createUser(String auth0Id, String role) {
        if (userRepository.findByAuth0Id(auth0Id).isPresent()) {
            return;
        }
        User user = new User();
        user.setAuth0Id(auth0Id);
        user.setEmail(auth0Id + "@example.com");
        user.setFullName("Nume " + auth0Id);
        user.setRole(role);
        userRepository.save(user);
    }

    private HttpResponse<String> call(String method, String path, String token, String body) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json")
                .method(method, body == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(body));
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
