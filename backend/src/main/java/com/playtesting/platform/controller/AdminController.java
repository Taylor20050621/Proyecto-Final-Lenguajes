package com.playtesting.platform.controller;

import com.playtesting.platform.dto.AdminDashboardDto;
import com.playtesting.platform.dto.AdminFormDto;
import com.playtesting.platform.dto.AdminGameDto;
import com.playtesting.platform.dto.AdminGameReviewRequest;
import com.playtesting.platform.dto.AdminResponseDto;
import com.playtesting.platform.dto.AdminRoleRequest;
import com.playtesting.platform.dto.AdminStatusRequest;
import com.playtesting.platform.dto.AdminUserDto;
import com.playtesting.platform.dto.GameStatusRequestDto;
import com.playtesting.platform.service.AdminService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/dashboard")
    public AdminDashboardDto dashboard() {
        return adminService.getDashboard();
    }

    @GetMapping("/users")
    public List<AdminUserDto> users() {
        return adminService.getUsers();
    }

    @PatchMapping("/users/{id}/role")
    public AdminUserDto changeRole(
            @PathVariable Long id, @Valid @RequestBody AdminRoleRequest request, Authentication authentication) {
        return adminService.changeUserRole(id, request.role(), authentication.getName());
    }

    @PatchMapping("/users/{id}/status")
    public AdminUserDto changeStatus(
            @PathVariable Long id, @Valid @RequestBody AdminStatusRequest request, Authentication authentication) {
        return adminService.changeUserStatus(id, request.isActive(), authentication.getName());
    }

    @GetMapping("/games")
    public List<AdminGameDto> games() {
        return adminService.getGames();
    }

    @PatchMapping("/games/{id}/status")
    public AdminGameDto changeGameStatus(
            @PathVariable Long id, @Valid @RequestBody GameStatusRequestDto request) {
        return adminService.changeGameStatus(id, request.status());
    }

    @PatchMapping("/games/{id}/review")
    public AdminGameDto reviewGame(
            @PathVariable Long id, @Valid @RequestBody AdminGameReviewRequest request) {
        return adminService.reviewGame(id, request);
    }

    @DeleteMapping("/games/{id}")
    public ResponseEntity<Void> deleteGame(@PathVariable Long id) {
        adminService.deleteGame(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/forms")
    public List<AdminFormDto> forms() {
        return adminService.getForms();
    }

    @DeleteMapping("/forms/{id}")
    public ResponseEntity<Void> deleteForm(@PathVariable Long id) {
        adminService.deleteForm(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/responses")
    public List<AdminResponseDto> responses() {
        return adminService.getResponses();
    }

    @DeleteMapping("/responses/{id}")
    public ResponseEntity<Void> deleteResponse(@PathVariable Long id) {
        adminService.deleteResponse(id);
        return ResponseEntity.noContent().build();
    }
}
