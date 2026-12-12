package com.playtesting.platform.controller;

import com.playtesting.platform.dto.UserProfileDto;
import com.playtesting.platform.dto.UserNotificationDto;
import com.playtesting.platform.dto.LeaderboardEntryDto;
import com.playtesting.platform.dto.AccountUpdateRequest;
import com.playtesting.platform.dto.AuthResponse;
import com.playtesting.platform.dto.LeaderboardResponseDto;
import com.playtesting.platform.dto.MessageResponseDto;
import com.playtesting.platform.dto.PasswordUpdateRequest;
import jakarta.validation.Valid;
import java.util.List;
import com.playtesting.platform.service.AuthService;
import com.playtesting.platform.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final AuthService authService;

    public UserController(UserService userService, AuthService authService) {
        this.userService = userService;
        this.authService = authService;
    }

    @GetMapping("/me")
    public UserProfileDto me(Authentication authentication) {
        return userService.getProfile(authentication.getName());
    }

    @PutMapping("/me")
    public AuthResponse updateMe(
            @Valid @RequestBody AccountUpdateRequest request, Authentication authentication) {
        return authService.updateAccount(authentication.getName(), request);
    }

    @PutMapping("/me/password")
    public MessageResponseDto updatePassword(
            @Valid @RequestBody PasswordUpdateRequest request, Authentication authentication) {
        authService.updatePassword(authentication.getName(), request);
        return new MessageResponseDto("La contraseña se actualizó correctamente.");
    }

    @GetMapping("/me/notifications")
    public List<UserNotificationDto> notifications(Authentication authentication) {
        return userService.getNotifications(authentication.getName());
    }

    @GetMapping("/leaderboard")
    public LeaderboardResponseDto leaderboard(Authentication authentication) {
        String username = authentication != null && authentication.isAuthenticated()
                && !"anonymousUser".equals(authentication.getName())
                        ? authentication.getName()
                        : null;
        return userService.getLeaderboard(username);
    }
}
