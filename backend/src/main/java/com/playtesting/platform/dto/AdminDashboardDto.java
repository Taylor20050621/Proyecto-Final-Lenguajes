package com.playtesting.platform.dto;

import java.util.List;

public record AdminDashboardDto(
        long totalUsers,
        long creators,
        long testers,
        long admins,
        long totalGames,
        long gamesInReview,
        long gamesInPlaytesting,
        long pausedGames,
        long finishedGames,
        long rejectedGames,
        long totalForms,
        long totalResponses,
        List<AdminGameDto> latestGames,
        List<AdminResponseDto> latestResponses) {
}
