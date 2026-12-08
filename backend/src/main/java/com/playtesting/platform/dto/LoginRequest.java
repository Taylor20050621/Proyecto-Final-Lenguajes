package com.playtesting.platform.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Ingresa tu usuario o correo electrónico.")
        @Size(max = 255, message = "El usuario o correo electrónico no puede superar los 255 caracteres.")
        @JsonAlias({"email", "username"}) String identifier,
        @NotBlank(message = "Ingresa tu contraseña.")
        @Size(max = 72, message = "La contraseña no puede superar los 72 caracteres.") String password) {
}
