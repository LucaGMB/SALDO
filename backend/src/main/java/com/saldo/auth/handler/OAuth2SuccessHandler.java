package com.saldo.auth.handler;

import com.saldo.auth.service.AuthService;
import com.saldo.auth.service.JwtService;
import com.saldo.auth.service.OneTimeCodeService;
import com.saldo.user.model.User;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Slf4j
@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private final AuthService authService;
    private final JwtService jwtService;
    private final OneTimeCodeService oneTimeCodeService;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Value("${app.refresh-token.expiration-days}")
    private int refreshTokenExpirationDays;

    @PostConstruct
    void validateConfig() {
        if (frontendUrl == null || frontendUrl.isBlank()) {
            log.error("FRONTEND_URL is not set — OAuth2 success redirects will fail");
        } else if (frontendUrl.contains("localhost")) {
            log.warn("FRONTEND_URL points to localhost ({}); expected a production URL", frontendUrl);
        } else {
            log.info("OAuth2SuccessHandler ready, frontendUrl={}", frontendUrl);
        }
    }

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

        String code = oneTimeCodeService.store(accessToken);
        response.sendRedirect(frontendUrl + "/auth/callback?code=" + code);
    }

    private ResponseCookie buildRefreshTokenCookie(String token) {
        return ResponseCookie.from("refresh_token", token)
                .httpOnly(true)
                .secure(true)
                .path("/api/v1/auth")
                .maxAge((long) refreshTokenExpirationDays * 24 * 60 * 60)
                .sameSite("Lax")
                .build();
    }

}
