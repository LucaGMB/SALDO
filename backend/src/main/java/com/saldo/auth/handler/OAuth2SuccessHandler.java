package com.saldo.auth.handler;

import com.saldo.auth.service.AuthService;
import com.saldo.auth.service.JwtService;
import com.saldo.user.model.User;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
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

        Cookie cookie = buildRefreshTokenCookie(refreshToken);
        response.addCookie(cookie);

        response.sendRedirect(frontendUrl + "/auth/callback?token=" + accessToken);
    }

    private Cookie buildRefreshTokenCookie(String token) {
        Cookie cookie = new Cookie("refresh_token", token);
        cookie.setHttpOnly(true);
        cookie.setSecure(true);
        cookie.setPath("/api/auth");
        cookie.setMaxAge(refreshTokenExpirationDays * 24 * 60 * 60);
        return cookie;
    }
}
