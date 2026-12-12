package com.playtesting.platform.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AccountUpdateRequest(
        @NotBlank(message = "ingresa un nombre de usuario.")
        @Size(min = 3, max = 50, message = "debe tener entre 3 y 50 caracteres.")
        String username,
        @NotBlank(message = "ingresa un correo electrónico.")
        @Size(max = 255, message = "no puede superar los 255 caracteres.")
        String email) {
}
