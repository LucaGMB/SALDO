package com.saldo.auth.handler;

import com.saldo.auth.service.AuthService;
import com.saldo.auth.service.JwtService;
import com.saldo.user.model.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ResponseCookie;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private final AuthService authService;
    private final JwtService jwtService;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Value("${app.refresh-token.expiration-days}")
    private int refreshTokenExpirationDays;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {
        OAuth2User oauth2User = (OAuth2User) authentication.getPrincipal();
        User user = authService.upsertFromOAuth2(oauth2User);

        String accessToken  = jwtService.generate(user);
        String refreshToken = authService.createRefreshToken(user);

        ResponseCookie cookie = buildRefreshTokenCookie(refreshToken);
        response.addHeader("Set-Cookie", cookie.toString());

        response.sendRedirect(frontendUrl + "/auth/callback?token=" + accessToken);
    }

    private ResponseCookie buildRefreshTokenCookie(String token) {
        return ResponseCookie.from("refresh_token", token)
                .httpOnly(true)
                .secure(true)
                .path("/api/auth")
                .maxAge((long) refreshTokenExpirationDays * 24 * 60 * 60)
                .sameSite("Lax")
                .build();
    }
}
