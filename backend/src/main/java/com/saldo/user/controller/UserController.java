package com.saldo.user.controller;

import com.saldo.user.dto.UpdateUserRequest;
import com.saldo.user.dto.UserDto;
import com.saldo.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Users", description = "Endpoints for user profile management and search")
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @Operation(summary = "Get current user",
            description = "Returns the profile of the currently authenticated user.")
    @ApiResponse(responseCode = "200", description = "User profile")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @GetMapping("/me")
    public ResponseEntity<UserDto> me() {
        return ResponseEntity.ok(userService.getCurrentUserDto());
    }

    @Operation(summary = "Update current user",
            description = "Updates the profile of the currently authenticated user.")
    @ApiResponse(responseCode = "200", description = "User updated")
    @ApiResponse(responseCode = "400", description = "Validation error")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @PatchMapping("/me")
    public ResponseEntity<UserDto> updateMe(@Valid @RequestBody UpdateUserRequest request) {
        return ResponseEntity.ok(userService.updateCurrentUser(request));
    }

    @Operation(summary = "Search user by email",
            description = "Looks up a user by their email address.")
    @ApiResponse(responseCode = "200", description = "User found")
    @ApiResponse(responseCode = "401", description = "Missing or expired JWT")
    @ApiResponse(responseCode = "404", description = "User not found")
    @GetMapping("/search")
    public ResponseEntity<UserDto> search(@RequestParam @Parameter(description = "Email address to search") String email) {
        return userService.findByEmail(email)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
