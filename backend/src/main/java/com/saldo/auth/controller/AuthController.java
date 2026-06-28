package com.saldo.auth.controller;

import com.saldo.auth.dto.AuthResponse;
import com.saldo.auth.service.AuthService;
import com.saldo.common.exception.UnauthorizedException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;

@Tag(name = "Authentication", description = "Endpoints for JWT token refresh and logout")
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final com.saldo.auth.service.OneTimeCodeService oneTimeCodeService;

    @Value("${app.refresh-token.expiration-days}")
    private int refreshTokenExpirationDays;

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

    @PostMapping("/callback-exchange")
    public ResponseEntity<AuthResponse> callbackExchange(@org.springframework.web.bind.annotation.RequestParam String code) {
        String accessToken = oneTimeCodeService.redeem(code);
        return ResponseEntity.ok(new AuthResponse(accessToken));
    }

    @Operation(summary = "Logout",
            description = "Revokes the current refresh token and clears the cookie.")
    @ApiResponse(responseCode = "204", description = "Logged out successfully")
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request,
                                       HttpServletResponse response) {
        String refreshToken = extractCookie(request, "refresh_token");
        authService.revokeRefreshToken(refreshToken);

        ResponseCookie expired = ResponseCookie.from("refresh_token", "")
                .httpOnly(true)
                .secure(true)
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
                .secure(true)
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
