package com.playtesting.platform.controller;

import com.playtesting.platform.dto.CreateFormRequestDto;
import com.playtesting.platform.dto.FormResponseDto;
import com.playtesting.platform.dto.UpdateFormRequestDto;
import com.playtesting.platform.service.FormService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/forms")
public class FormController {

    private final FormService formService;

    public FormController(FormService formService) {
        this.formService = formService;
    }

    @PostMapping
    public ResponseEntity<FormResponseDto> create(
            @RequestParam Long gameId,
            @Valid @RequestBody CreateFormRequestDto request,
            Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(formService.create(gameId, request, authentication.getName()));
    }

    @PutMapping("/{id}")
    public FormResponseDto update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateFormRequestDto request,
            Authentication authentication) {
        return formService.update(id, request, authentication.getName());
    }

    @GetMapping("/creator/game/{gameId}")
    public List<FormResponseDto> findCreatorForms(
            @PathVariable Long gameId, Authentication authentication) {
        return formService.findFormsForCreator(gameId, authentication.getName());
    }

    @GetMapping("/game/{gameId}")
    public FormResponseDto findActive(@PathVariable Long gameId, Authentication authentication) {
        boolean administrator = authentication != null && authentication.isAuthenticated()
                && authentication.getAuthorities().stream()
                        .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
        return formService.findActiveByGameId(gameId, administrator);
    }
}
