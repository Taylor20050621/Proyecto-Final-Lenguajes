package com.playtesting.platform.dto;

import java.time.OffsetDateTime;
import java.util.List;

public record AdminResponseDto(
        Long id,
        Long formId,
        Long gameId,
        Long testerId,
        String formTitle,
        String gameTitle,
        String creatorUsername,
        String platform,
        String category,
        String testerUsername,
        String testerEmail,
        String evaluatedVersion,
        int answerCount,
        OffsetDateTime submittedAt,
        List<AdminAnswerDto> answers) {
}
