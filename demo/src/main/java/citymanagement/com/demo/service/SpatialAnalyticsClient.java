package citymanagement.com.demo.service;

import citymanagement.com.demo.dto.IncidentDTO;
import citymanagement.com.demo.model.AuditLog;
import citymanagement.com.demo.model.Incident;
import citymanagement.com.demo.model.User;
import citymanagement.com.demo.repository.AuditLogRepository;
import citymanagement.com.demo.repository.IncidentRepository;
import citymanagement.com.demo.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class SpatialAnalyticsClient {

    private static final Logger log = LoggerFactory.getLogger(SpatialAnalyticsClient.class);

    private final RestTemplate restTemplate;
    private final String spatialAiUrl;
    private final IncidentRepository incidentRepository;
    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private final Map<Long, Map<String, Object>> analysisCache = new ConcurrentHashMap<>();

    public SpatialAnalyticsClient(@Value("${spatial.ai.url:http://localhost:8000}") String spatialAiUrl,
                                  IncidentRepository incidentRepository,
                                  UserRepository userRepository,
                                  AuditLogRepository auditLogRepository,
                                  SimpMessagingTemplate messagingTemplate) {
        this.spatialAiUrl = spatialAiUrl;
        this.incidentRepository = incidentRepository;
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.messagingTemplate = messagingTemplate;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2500);
        factory.setReadTimeout(2500);
        this.restTemplate = new RestTemplate(factory);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> analyzeIncident(IncidentDTO target, List<IncidentDTO> allIncidents, String actorAuth0Id) {
        try {
            Map<String, Object> payload = Map.of(
                    "target", toPayload(target),
                    "existingIncidents", allIncidents.stream().map(this::toPayload).toList()
            );

            Map<String, Object> result = restTemplate.postForObject(
                    spatialAiUrl + "/analyze", payload, Map.class);

            if (result != null && target.id() != null) {
                Map<String, Object> enriched = new LinkedHashMap<>(result);
                enriched.put("serviceAvailable", true);
                analysisCache.put(target.id(), enriched);

                boolean isDuplicate = Boolean.TRUE.equals(result.get("isDuplicate"));
                boolean isHotspot = Boolean.TRUE.equals(result.get("isHotspot"));
                String badge = String.valueOf(result.getOrDefault("summaryBadge", ""));

                if (!badge.isBlank()) {
                    saveSpatialAudit(target.id(), actorAuth0Id, "[Spatial AI] " + badge);
                }
                if (isDuplicate || isHotspot) {
                    messagingTemplate.convertAndSend("/topic/incidents",
                            "Alertă AI pe #INC-" + target.id() + ": " + badge);
                }
                return enriched;
            }
        } catch (Exception ex) {
            log.warn("Microserviciul spatial-ai-service este indisponibil ({}). Se aplică fallback.", ex.getMessage());
        }

        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("incidentId", target.id());
        fallback.put("serviceAvailable", false);
        fallback.put("isDuplicate", false);
        fallback.put("isHotspot", false);
        fallback.put("priorityScore", 50);
        fallback.put("recommendedSlaHours", 24);
        fallback.put("summaryBadge", "Analiză spațială în mod degradat (microserviciu offline)");
        if (target.id() != null) {
            analysisCache.put(target.id(), fallback);
        }
        return fallback;
    }

    public Map<String, Object> getCachedOrAnalyze(IncidentDTO target, List<IncidentDTO> allIncidents) {
        if (target.id() != null && analysisCache.containsKey(target.id())) {
            return analysisCache.get(target.id());
        }
        return analyzeIncident(target, allIncidents, null);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> detectHotspots(List<IncidentDTO> allIncidents) {
        try {
            List<Map<String, Object>> list =
                    allIncidents.stream().map(this::toPayload).toList();
            Map<String, Object> response = restTemplate.postForObject(
                    spatialAiUrl + "/hotspots", list, Map.class);
            if (response != null) {
                return response;
            }
        } catch (Exception ex) {
            log.warn("Nu s-au putut calcula hotspot-urile: {}", ex.getMessage());
        }
        return Map.of("hotspotCount", 0, "hotspots", List.of(), "serviceAvailable", false);
    }

    private Map<String, Object> toPayload(IncidentDTO dto) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", dto.id());
        map.put("title", dto.title() != null ? dto.title() : "");
        map.put("description", dto.description() != null ? dto.description() : "");
        map.put("category", dto.category());
        map.put("status", dto.status() != null ? dto.status() : "OPEN");
        map.put("latitude", dto.latitude());
        map.put("longitude", dto.longitude());
        map.put("voteCount", dto.voteCount());
        return map;
    }

    private void saveSpatialAudit(Long incidentId, String auth0Id, String reason) {
        Incident incident = incidentRepository.findById(incidentId).orElse(null);
        if (incident == null) return;
        User actor = (auth0Id != null)
                ? userRepository.findByAuth0Id(auth0Id).orElseGet(() -> userRepository.findAll().stream().findFirst().orElse(null))
                : userRepository.findAll().stream().findFirst().orElse(null);
        if (actor == null) return;

        String status = incident.getStatus() != null ? incident.getStatus() : "OPEN";
        auditLogRepository.save(AuditLog.builder()
                .incident(incident)
                .changedBy(actor)
                .oldStatus(status)
                .newStatus(status)
                .changeReason(reason)
                .build());
    }
}