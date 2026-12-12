package com.playtesting.platform.dto;

import com.playtesting.platform.entity.Role;
import java.time.OffsetDateTime;

public record AdminUserDto(
        Long id,
        String username,
        String email,
        Role role,
        Integer points,
        boolean isActive,
        OffsetDateTime createdAt) {
}
