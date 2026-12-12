package com.playtesting.platform.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminGameReviewRequest(
        @NotNull(message = "indica si el prototipo debe aprobarse.")
        Boolean approved,
        @Size(max = 500, message = "el motivo no puede superar los 500 caracteres.")
        String reviewNotes) {
}
