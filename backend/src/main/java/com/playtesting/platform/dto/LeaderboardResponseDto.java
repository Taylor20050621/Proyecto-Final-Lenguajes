package com.playtesting.platform.dto;

import java.util.List;

public record LeaderboardResponseDto(
        long activeTesters,
        long totalEvaluations,
        long communityPoints,
        Integer currentTesterPosition,
        List<LeaderboardEntryDto> testers) {
}
