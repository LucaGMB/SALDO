package com.saldo.auth.controller;

import com.saldo.auth.dto.AuthResponse;
import com.saldo.auth.service.AuthService;
import com.saldo.common.exception.UnauthorizedException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(HttpServletRequest request,
                                                HttpServletResponse response) {
        String refreshToken = extractCookie(request, "refresh_token");

        String newRefreshToken = authService.rotateRefreshToken(refreshToken);
        String accessToken     = authService.generateAccessToken(newRefreshToken);

        Cookie cookie = new Cookie("refresh_token", newRefreshToken);
        cookie.setHttpOnly(true);
        cookie.setSecure(true);
        cookie.setPath("/api/auth");
        response.addCookie(cookie);

        return ResponseEntity.ok(new AuthResponse(accessToken));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request,
                                       HttpServletResponse response) {
        String refreshToken = extractCookie(request, "refresh_token");
        authService.revokeRefreshToken(refreshToken);

        Cookie expired = new Cookie("refresh_token", "");
        expired.setHttpOnly(true);
        expired.setSecure(true);
        expired.setPath("/api/auth");
        expired.setMaxAge(0);
        response.addCookie(expired);

        return ResponseEntity.noContent().build();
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
