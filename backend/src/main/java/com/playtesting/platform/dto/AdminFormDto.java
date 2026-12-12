package com.playtesting.platform.dto;

import java.time.OffsetDateTime;

public record AdminFormDto(
        Long id,
        String title,
        String description,
        Long gameId,
        String gameTitle,
        String creatorUsername,
        boolean active,
        int questionCount,
        OffsetDateTime createdAt) {
}
