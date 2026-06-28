package com.saldo.auth.service;

import com.saldo.auth.model.RefreshToken;
import com.saldo.auth.repository.RefreshTokenRepository;
import com.saldo.common.exception.UnauthorizedException;
import com.saldo.user.model.User;
import com.saldo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtService jwtService;

    @Value("${app.refresh-token.expiration-days}")
    private int refreshTokenExpirationDays;

    @Transactional
    public User upsertFromOAuth2(OAuth2User oauth2User) {
        String googleId = oauth2User.getAttribute("sub");
        String email    = oauth2User.getAttribute("email");
        String name     = oauth2User.getAttribute("name");
        String picture  = oauth2User.getAttribute("picture");

        return userRepository.findByGoogleId(googleId)
                .map(existing -> {
                    existing.setDisplayName(name);
                    existing.setAvatarUrl(picture);
                    return userRepository.save(existing);
                })
                .orElseGet(() -> userRepository.save(
                        User.builder()
                                .googleId(googleId)
                                .email(email)
                                .displayName(name)
                                .avatarUrl(picture)
                                .build()
                ));
    }

    @Transactional
    public String createRefreshToken(User user) {
        String plaintext = generateSecureToken();
        String hash      = sha256(plaintext);

        refreshTokenRepository.save(
                RefreshToken.builder()
                        .user(user)
                        .tokenHash(hash)
                        .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusDays(refreshTokenExpirationDays))
                        .revoked(false)
                        .build()
        );

        return plaintext;
    }

    @Transactional
    public String rotateRefreshToken(String incomingToken) {
        String hash = sha256(incomingToken);

        RefreshToken stored = refreshTokenRepository.findByTokenHashAndRevokedFalse(hash)
                .orElseThrow(() -> new UnauthorizedException("Invalid or expired refresh token"));

        if (stored.getExpiresAt().isBefore(OffsetDateTime.now(ZoneOffset.UTC))) {
            stored.setRevoked(true);
            refreshTokenRepository.save(stored);
            throw new UnauthorizedException("Refresh token expired");
        }

        stored.setRevoked(true);
        refreshTokenRepository.save(stored);

        return createRefreshToken(stored.getUser());
    }

    @Transactional
    public String generateAccessToken(String refreshToken) {
        String hash = sha256(refreshToken);

        RefreshToken stored = refreshTokenRepository.findByTokenHashAndRevokedFalse(hash)
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));

        if (stored.getExpiresAt().isBefore(OffsetDateTime.now(ZoneOffset.UTC))) {
            stored.setRevoked(true);
            refreshTokenRepository.save(stored);
            throw new UnauthorizedException("Refresh token expired");
        }

        return jwtService.generate(stored.getUser());
    }

    @Transactional
    public void revokeRefreshToken(String plaintext) {
        String hash = sha256(plaintext);
        refreshTokenRepository.findByTokenHashAndRevokedFalse(hash)
                .ifPresent(token -> {
                    token.setRevoked(true);
                    refreshTokenRepository.save(token);
                });
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 not available", e);
        }
    }
}
