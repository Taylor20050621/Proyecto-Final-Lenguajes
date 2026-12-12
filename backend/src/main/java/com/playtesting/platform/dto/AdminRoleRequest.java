package com.playtesting.platform.dto;

import com.playtesting.platform.entity.Role;
import jakarta.validation.constraints.NotNull;

public record AdminRoleRequest(
        @NotNull(message = "selecciona un rol válido.")
        Role role) {
}
