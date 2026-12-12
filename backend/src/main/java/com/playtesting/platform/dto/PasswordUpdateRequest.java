package com.playtesting.platform.dto;

import jakarta.validation.constraints.NotBlank;

public record PasswordUpdateRequest(
        @NotBlank(message = "ingresa tu contraseña actual.")
        String currentPassword,
        @NotBlank(message = "ingresa una nueva contraseña.")
        String newPassword,
        @NotBlank(message = "confirma tu nueva contraseña.")
        String confirmPassword) {
}
