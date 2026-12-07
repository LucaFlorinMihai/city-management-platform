package citymanagement.com.demo.mcp;

import citymanagement.com.demo.model.Category;
import citymanagement.com.demo.model.Department;
import citymanagement.com.demo.model.Incident;
import citymanagement.com.demo.repository.CategoryRepository;
import citymanagement.com.demo.repository.DepartmentRepository;
import citymanagement.com.demo.repository.IncidentRepository;
import citymanagement.com.demo.repository.IncidentVoteRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class IncidentMcpTools {

    private static final Pattern EMBEDDED_COORDS =
            Pattern.compile("Locație selectată:\\s*(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE);

    private final IncidentRepository incidentRepository;
    private final DepartmentRepository departmentRepository;
    private final CategoryRepository categoryRepository;
    private final IncidentVoteRepository incidentVoteRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public IncidentMcpTools(IncidentRepository incidentRepository,
                            DepartmentRepository departmentRepository,
                            CategoryRepository categoryRepository,
                            IncidentVoteRepository incidentVoteRepository,
                            SimpMessagingTemplate messagingTemplate) {
        this.incidentRepository = incidentRepository;
        this.departmentRepository = departmentRepository;
        this.categoryRepository = categoryRepository;
        this.incidentVoteRepository = incidentVoteRepository;
        this.messagingTemplate = messagingTemplate;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        this.objectMapper = new ObjectMapper();
    }

    public record DepartmentInfo(Long id, String name, String contactEmail) {}
    public record UncategorizedIncidentInfo(Long id, String title, String description, String status,
                                            Double latitude, Double longitude) {}
    public record ClassificationOption(String category, Long departmentId, String departmentName,
                                       String priority, Integer slaHours) {}
    public record IncidentReport(Long id, String title, String description, String category,
                                 String departmentName, String status, long voteCount,
                                 long impactScore, LocalDateTime createdAt,
                                 Double latitude, Double longitude) {}
    public record UrgentIncidentReport(Long id, String title, String description, String category,
                                       String departmentName, String status, long voteCount,
                                       long impactScore, String categoryPriority,
                                       long ageHours, double urgencyScore,
                                       LocalDateTime createdAt, Double latitude, Double longitude) {}
    public record DepartmentWorkload(Long id, String name, String contactEmail,
                                     long openCount, long inProgressCount, long resolvedCount) {}

    @Tool(description = "Returnează lista departamentelor active din primărie (ID și nume) disponibile pentru repartizarea incidentelor.")
    @Transactional(readOnly = true)
    public List<DepartmentInfo> getActiveDepartments() {
        return departmentRepository.findAll().stream()
                .filter(dept -> Boolean.TRUE.equals(dept.getIsActive()))
                .map(dept -> new DepartmentInfo(dept.getId(), dept.getName(), dept.getContactEmail()))
                .toList();
    }

    @Tool(description = "Returnează categoriile configurate, departamentul activ responsabil, severitatea și SLA. Folosește acest instrument înainte de clasificare ca să alegi o asociere validă.")
    @Transactional(readOnly = true)
    public List<ClassificationOption> getClassificationOptions() {
        return categoryRepository.findAll().stream()
                .filter(category -> category.getDepartment() != null
                        && Boolean.TRUE.equals(category.getDepartment().getIsActive()))
                .map(category -> new ClassificationOption(
                        category.getName(),
                        category.getDepartment().getId(),
                        category.getDepartment().getName(),
                        category.getDefaultSeverity().name(),
                        category.getSlaHours()))
                .toList();
    }

    @Tool(description = "Returnează toate incidentele raportate de cetățeni care nu au încă o categorie sau un departament alocat, împreună cu coordonatele existente dacă au fost selectate pe hartă.")
    @Transactional(readOnly = true)
    public List<UncategorizedIncidentInfo> getUncategorizedIncidents() {
        return incidentRepository.findAll().stream()
                .filter(this::isUnclassified)
                .map(inc -> new UncategorizedIncidentInfo(
                        inc.getId(), inc.getTitle(), inc.getDescription(), inc.getStatus(),
                        inc.getLatitude(), inc.getLongitude()))
                .toList();
    }

    @Tool(description = "Raport read-only structurat cu toate sesizările: ID, titlu, descriere, categorie, departament, status, voturi, scor de impact, dată și coordonate. Folosește-l pentru întrebări administrative despre străzi, cartiere, statusuri sau departamente.")
    @Transactional(readOnly = true)
    public List<IncidentReport> getAllIncidentsReport() {
        return incidentRepository.findAll().stream()
                .sorted(Comparator.comparing(Incident::getCreatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toIncidentReport)
                .toList();
    }

    @Tool(description = "Raport read-only de intervenție urgentă: doar sesizări OPEN sau IN_PROGRESS, clasate după scor de impact, voturi, prioritatea categoriei și vechime. Folosește-l pentru a identifica problemele care cer intervenție rapidă.")
    @Transactional(readOnly = true)
    public List<UrgentIncidentReport> getUrgentAndTrendingIncidents() {
        return incidentRepository.findAll().stream()
                .filter(incident -> "OPEN".equalsIgnoreCase(incident.getStatus())
                        || "IN_PROGRESS".equalsIgnoreCase(incident.getStatus()))
                .map(this::toUrgentIncidentReport)
                .sorted(Comparator.comparingDouble(UrgentIncidentReport::urgencyScore).reversed()
                        .thenComparing(Comparator.comparingLong(UrgentIncidentReport::impactScore).reversed())
                        .thenComparing(Comparator.comparingLong(UrgentIncidentReport::voteCount).reversed()))
                .toList();
    }

    @Tool(description = "Raport read-only cu încărcarea fiecărui departament activ: e-mail de contact și numărul sesizărilor OPEN, IN_PROGRESS și RESOLVED. Folosește-l pentru planificarea resurselor.")
    @Transactional(readOnly = true)
    public List<DepartmentWorkload> getDepartmentsWorkload() {
        return departmentRepository.findAll().stream()
                .filter(department -> Boolean.TRUE.equals(department.getIsActive()))
                .map(department -> {
                    List<Incident> incidents = incidentRepository.findAll().stream()
                            .filter(incident -> incident.getDepartment() != null
                                    && department.getId().equals(incident.getDepartment().getId()))
                            .toList();
                    return new DepartmentWorkload(
                            department.getId(), department.getName(), department.getContactEmail(),
                            incidents.stream().filter(incident -> "OPEN".equalsIgnoreCase(incident.getStatus())).count(),
                            incidents.stream().filter(incident -> "IN_PROGRESS".equalsIgnoreCase(incident.getStatus())).count(),
                            incidents.stream().filter(incident -> "RESOLVED".equalsIgnoreCase(incident.getStatus())).count());
                })
                .toList();
    }

    @Transactional
    @Tool(description = "Clasifică un incident cu o categorie validă, îl repartizează unui departament activ și, dacă incidentul nu are deja coordonate, îi stabilește poziția pe harta Cluj-Napoca din strada/reperul menționat.")
    public String categorizeAndAssignIncident(
            @ToolParam(description = "ID-ul incidentului din baza de date") Long incidentId,
            @ToolParam(description = "Categoria stabilită pentru incident") String category,
            @ToolParam(description = "ID-ul departamentului responsabil, obținut din getClassificationOptions sau getActiveDepartments") Long departmentId,
            @ToolParam(required = false, description = "Strada, intersecția, cartierul sau reperul din Cluj-Napoca extras din titlu/descriere (ex: 'Strada Memorandumului, Cluj-Napoca'). Omite dacă incidentul are deja coordonate.") String locationQuery,
            @ToolParam(required = false, description = "Latitudine de rezervă în Cluj-Napoca (46.72 - 46.82) dacă adresa nu este găsită") Double latitude,
            @ToolParam(required = false, description = "Longitudine de rezervă în Cluj-Napoca (23.50 - 23.72) dacă adresa nu este găsită") Double longitude) {

        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new IllegalArgumentException("Incidentul cu ID " + incidentId + " nu există."));
        Department department = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new IllegalArgumentException("Departamentul cu ID " + departmentId + " nu există."));

        if (!Boolean.TRUE.equals(department.getIsActive())) {
            throw new IllegalArgumentException("Departamentul cu ID " + departmentId + " nu este activ.");
        }
        if (category == null || category.isBlank()) {
            throw new IllegalArgumentException("Categoria este obligatorie.");
        }

        incident.setCategory(category.toUpperCase());
        incident.setDepartment(department);

        String locationStatus = "coordonate păstrate";
        if (incident.getLatitude() == null || incident.getLongitude() == null) {
            double[] embedded = extractEmbeddedCoords(incident.getDescription());
            if (embedded != null) {
                incident.setLatitude(embedded[0]);
                incident.setLongitude(embedded[1]);
                locationStatus = "coordonate preluate din selecția utilizatorului";
            } else {
                double[] geocoded = geocodeInCluj(locationQuery);
                if (geocoded != null) {
                    incident.setLatitude(geocoded[0]);
                    incident.setLongitude(geocoded[1]);
                    locationStatus = String.format("localizat la %.5f, %.5f (%s)", geocoded[0], geocoded[1], locationQuery);
                } else if (isInsideCluj(latitude, longitude)) {
                    incident.setLatitude(latitude);
                    incident.setLongitude(longitude);
                    locationStatus = String.format("localizat aproximativ la %.5f, %.5f", latitude, longitude);
                } else {
                    locationStatus = "fără reper geografic în text";
                }
            }
        }

        incidentRepository.save(incident);

        messagingTemplate.convertAndSend("/topic/incidents",
                "Incidentul #" + incident.getId() + " a fost clasificat ca [" + incident.getCategory()
                        + "] și repartizat către: " + department.getName());

        return "Succes: Incidentul #" + incidentId + " a fost încadrat la '" + incident.getCategory()
                + "', trimis la departamentul '" + department.getName() + "' (" + locationStatus + ").";
    }

    private double[] extractEmbeddedCoords(String description) {
        if (description == null) return null;
        Matcher m = EMBEDDED_COORDS.matcher(description);
        if (!m.find()) return null;
        try {
            double lat = Double.parseDouble(m.group(1));
            double lon = Double.parseDouble(m.group(2));
            return isInsideCluj(lat, lon) ? new double[]{lat, lon} : null;
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private double[] geocodeInCluj(String locationQuery) {
        if (locationQuery == null || locationQuery.isBlank()) {
            return null;
        }
        try {
            String normalized = locationQuery.trim();
            if (!normalized.toLowerCase().contains("cluj")) {
                normalized = normalized + ", Cluj-Napoca, Romania";
            }
            String encoded = URLEncoder.encode(normalized, StandardCharsets.UTF_8);
            String url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ro&q=" + encoded;

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("User-Agent", "OrasulInGrijaCluj/1.0")
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                return null;
            }

            JsonNode results = objectMapper.readTree(response.body());
            if (results.isArray() && !results.isEmpty()) {
                double lat = results.get(0).path("lat").asDouble(Double.NaN);
                double lon = results.get(0).path("lon").asDouble(Double.NaN);
                if (isInsideCluj(lat, lon)) {
                    return new double[]{lat, lon};
                }
            }
        } catch (Exception e) {
            System.err.println("Geocoding Nominatim esuat pentru '" + locationQuery + "': " + e.getMessage());
        }
        return null;
    }

    private boolean isInsideCluj(Double lat, Double lon) {
        return lat != null && lon != null
                && !lat.isNaN() && !lon.isNaN()
                && lat >= 46.70 && lat <= 46.85
                && lon >= 23.48 && lon <= 23.75;
    }

    private boolean isUnclassified(Incident incident) {
        return incident.getCategory() == null || incident.getCategory().isBlank() || incident.getDepartment() == null;
    }

    private IncidentReport toIncidentReport(Incident incident) {
        return new IncidentReport(
                incident.getId(), incident.getTitle(), incident.getDescription(), incident.getCategory(),
                incident.getDepartment() != null ? incident.getDepartment().getName() : null,
                incident.getStatus(), incidentVoteRepository.countByIncidentId(incident.getId()),
                incidentVoteRepository.sumImpactByIncidentId(incident.getId()), incident.getCreatedAt(),
                incident.getLatitude(), incident.getLongitude());
    }

    private UrgentIncidentReport toUrgentIncidentReport(Incident incident) {
        long voteCount = incidentVoteRepository.countByIncidentId(incident.getId());
        long impactScore = incidentVoteRepository.sumImpactByIncidentId(incident.getId());
        Category.Severity severity = categoryRepository.findByNameIgnoreCase(incident.getCategory() == null ? "" : incident.getCategory())
                .map(Category::getDefaultSeverity)
                .orElse(Category.Severity.LOW);
        long ageHours = incident.getCreatedAt() == null ? 0 : Math.max(0,
                ChronoUnit.HOURS.between(incident.getCreatedAt(), LocalDateTime.now()));
        double urgencyScore = impactScore * 10d + voteCount * 4d + severityWeight(severity) * 25d
                + Math.min(ageHours, 168) * .1d;
        return new UrgentIncidentReport(
                incident.getId(), incident.getTitle(), incident.getDescription(), incident.getCategory(),
                incident.getDepartment() != null ? incident.getDepartment().getName() : null,
                incident.getStatus(), voteCount, impactScore, severity.name(), ageHours, urgencyScore,
                incident.getCreatedAt(), incident.getLatitude(), incident.getLongitude());
    }

    private int severityWeight(Category.Severity severity) {
        return switch (severity) {
            case CRITICAL -> 4;
            case HIGH -> 3;
            case MEDIUM -> 2;
            case LOW -> 1;
        };
    }
}