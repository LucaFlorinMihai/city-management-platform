package citymanagement.com.demo.dto;

import java.time.LocalDateTime;

public record IncidentDTO(
        Long id,
        String title,
        String description,
        String status,
        String category,
        Long citizenId,
        String citizenEmail,
        Long departmentId,
        String departmentName,
        long voteCount,
        LocalDateTime createdAt,
        Double latitude,
        Double longitude
) {}
