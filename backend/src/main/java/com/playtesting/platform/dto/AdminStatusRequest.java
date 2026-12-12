package com.playtesting.platform.dto;

import jakarta.validation.constraints.NotNull;

public record AdminStatusRequest(
        @NotNull(message = "indica si la cuenta debe estar activa.")
        Boolean isActive) {
}
