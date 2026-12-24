package com.saldo.auth.controller;

import com.saldo.auth.dto.*;
import com.saldo.auth.service.AuthService;
import com.saldo.common.exception.UnauthorizedException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;

@Tag(name = "Authentication", description = "Endpoints for local authentication, registration, JWT refresh and logout")
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @Value("${app.refresh-token.expiration-days:30}")
    private int refreshTokenExpirationDays;

    @Value("${app.cookie-secure:false}")
    private boolean cookieSecure;

    @Operation(summary = "Check authentication status",
            description = "Returns whether the system has at least one registered user")
    @GetMapping("/status")
    public ResponseEntity<AuthStatusResponse> status() {
        return ResponseEntity.ok(new AuthStatusResponse(authService.hasUsers(), authService.isRegistrationOpen()));
    }

    @Operation(summary = "Login with email/password",
            description = "Authenticates user credentials and issues a JWT access token and refresh cookie")
    @ApiResponse(responseCode = "200", description = "Authenticated successfully")
    @ApiResponse(responseCode = "401", description = "Invalid credentials")
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request,
                                              HttpServletResponse response) {
        AuthService.AuthResult result = authService.login(request);
        response.addHeader("Set-Cookie", refreshCookie(result.refreshToken()).toString());
        return ResponseEntity.ok(result.authResponse());
    }

    @Operation(summary = "Register user account",
            description = "Creates a new user account and returns JWT access token and refresh cookie")
    @ApiResponse(responseCode = "201", description = "Account created successfully")
    @ApiResponse(responseCode = "400", description = "Validation error or email already in use")
    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request,
                                                 HttpServletResponse response) {
        AuthService.AuthResult result = authService.register(request);
        response.addHeader("Set-Cookie", refreshCookie(result.refreshToken()).toString());
        return ResponseEntity.status(HttpStatus.CREATED).body(result.authResponse());
    }

    @Operation(summary = "Refresh access token",
            description = "Exchanges a valid refresh token (from cookie) for a new access token and rotates the refresh token.")
    @ApiResponse(responseCode = "200", description = "New access token issued")
    @ApiResponse(responseCode = "401", description = "Missing or invalid refresh token")
    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(HttpServletRequest request,
                                                HttpServletResponse response) {
        String refreshToken = extractCookie(request, "refresh_token");

        String accessToken     = authService.generateAccessToken(refreshToken);
        String newRefreshToken = authService.rotateRefreshToken(refreshToken);

        response.addHeader("Set-Cookie", refreshCookie(newRefreshToken).toString());

        return ResponseEntity.ok(new AuthResponse(accessToken));
    }

    @Operation(summary = "Logout",
            description = "Revokes the current refresh token and clears the cookie.")
    @ApiResponse(responseCode = "204", description = "Logged out successfully")
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request,
                                       HttpServletResponse response) {
        try {
            String refreshToken = extractCookie(request, "refresh_token");
            authService.revokeRefreshToken(refreshToken);
        } catch (Exception ignored) {
            // If cookie is missing or invalid, still clear it
        }

        ResponseCookie expired = ResponseCookie.from("refresh_token", "")
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/api/v1/auth")
                .maxAge(0)
                .sameSite("Lax")
                .build();
        response.addHeader("Set-Cookie", expired.toString());

        return ResponseEntity.noContent().build();
    }

    private ResponseCookie refreshCookie(String token) {
        return ResponseCookie.from("refresh_token", token)
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/api/v1/auth")
                .maxAge((long) refreshTokenExpirationDays * 24 * 60 * 60)
                .sameSite("Lax")
                .build();
    }

    private String extractCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) {
            throw new UnauthorizedException("Missing cookie: " + name);
        }
        return Arrays.stream(request.getCookies())
                .filter(c -> name.equals(c.getName()))
                .map(Cookie::getValue)
                .findFirst()
                .orElseThrow(() -> new UnauthorizedException("Missing cookie: " + name));
    }
}
