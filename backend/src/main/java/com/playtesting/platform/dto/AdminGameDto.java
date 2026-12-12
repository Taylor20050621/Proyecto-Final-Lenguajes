package com.playtesting.platform.dto;

import com.playtesting.platform.entity.GameStatus;
import com.playtesting.platform.entity.Platform;
import java.time.OffsetDateTime;

public record AdminGameDto(
        Long id,
        String title,
        String genre,
        String creatorUsername,
        String creatorEmail,
        Platform platform,
        String version,
        GameStatus status,
        OffsetDateTime createdAt,
        String reviewNotes) {
}
